# Domínio NexusDents — clínica-escola de Odontologia

Este documento fixa as regras que sustentam o sistema **antes** do backend. Tudo aqui
está implementado em `src/domain` (TypeScript puro, sem React) e é a referência que o
servidor deve replicar — de preferência com RLS no banco, porque esconder botão não é
segurança.

> **Princípio central:** o eixo de permissão não é o paciente, é a **especialidade**.
> Toda linha clínica carrega `especialidade_id`; aluno e professor só enxergam a fatia
> das suas especialidades.

---

## 1. Perfis

| Perfil | Papel | Escopo de especialidade |
|---|---|---|
| `ADMIN` | Coordenação: usuários, especialidades, procedimentos, auditoria | todas |
| `RECEPCAO` | Cadastro de paciente, agenda, check-in, financeiro | todas (sem clínico) |
| `ALUNO` | Atende pacientes da sua especialidade, preenche prontuário, anexa, emite documentos | só as suas |
| `PROFESSOR` | Supervisiona, valida evolução/documento e conclusão | só as suas |

Um usuário aluno/professor tem **N especialidades** (`usuario_especialidade`). O aluno
tem sempre um professor supervisor (`supervisor_id`), herdado pelos atendimentos que ele
abre.

### Matriz de permissões

Fonte única: `src/domain/perfis.ts` (`PERMISSOES`). Ações nomeadas evitam `string` solta
nas telas.

| Ação | Admin | Recepção | Aluno | Professor |
|---|:--:|:--:|:--:|:--:|
| `usuario.gerenciar` | ✅ | — | — | — |
| `especialidade.gerenciar` | ✅ | — | — | — |
| `procedimento.gerenciar` | ✅ | — | — | — |
| `procedimento.ver` | ✅ | ✅ | ✅ | ✅ |
| `paciente.criar` / `paciente.editar` | ✅ | ✅ | — | — |
| `paciente.ver` | ✅ | ✅ | ✅ (escopo) | ✅ (escopo) |
| `agenda.ver` | ✅ | ✅ | ✅ (escopo) | ✅ (escopo) |
| `agenda.criar` | ✅ | ✅ | ✅ (retorno, própria esp.) | ✅ |
| `agenda.checkin` | ✅ | ✅ | — | — |
| `atendimento.puxar` | ✅ | — | ✅ (escopo) | ✅ (escopo) |
| `atendimento.concluir` | ✅ | — | ✅ (escopo) | ✅ |
| `atendimento.cancelar` | ✅ | ✅ | — | ✅ |
| `clinica.ver` / `clinica.editar` | ✅ | — | ✅ (escopo) | ✅ (escopo) |
| `clinica.validar` | ✅ | — | — | ✅ |
| `anexo.ver` / `anexo.enviar` | ✅ | — | ✅ (escopo) | ✅ (escopo) |
| `documento.emitir` | ✅ | — | ✅ (escopo) | ✅ (escopo) |
| `documento.validar` | ✅ | — | — | ✅ |
| `financeiro.ver` / `financeiro.operar` | ✅ | ✅ | — | — |
| `auditoria.ver` | ✅ | — | — | — |

A recepção agenda e faz check-in, mas **não** abre odontograma, evolução, anexo ou
documento — nem por URL direta (cada página/tab chama `pode(...)` e bloqueia).

---

## 2. Escopo por especialidade

Implementação: `escopoDe(usuario)` → `{ tipo: 'todas' }` ou `{ tipo: 'especialidades', ids }`.

- **Paciente pertence ao curso**, não a uma especialidade. Por isso o paciente é global,
  mas o **vínculo** (atendimento, evolução, registro odontográfico, anexo, documento)
  carrega a especialidade.
- Aluno vê um paciente somente se **já existe atendimento dele na especialidade do aluno**.
- Um paciente pode ser atendido por várias especialidades ao longo do tempo.
- Fora do escopo, o aluno vê apenas um **indicador** ("possui atendimento em outra
  especialidade"), nunca o conteúdo clínico. Configurável em `POLITICAS.visaoOutrasEspecialidades`
  (`'indicador' | 'nada'`).
- A recepção vê a agenda inteira, mas o prontuário clínico nunca.

Consequências práticas já implementadas:

- Kanban e agenda filtram por `dentroDoEscopo`.
- Odontograma carrega somente registros da especialidade selecionada.
- Evolução, anexos e documentos listam apenas o que está no escopo.
- Histórico do paciente também é filtrado.
- `registrarCondicao`, `salvarEvolucao`, `anexarArquivo`, `emitirDocumento` rechecam o
  escopo no servidor de aplicação (não confiam na tela).

---

## 3. Fluxo do atendimento

```
AG (Agendado) --check-in(recepção)--> FI (Fila) --aluno puxa--> EM (Em atendimento) --conclui--> CO
      \                                    \                        /
       \-------- cancelar / faltou (CA/FA) -------/
```

| Passo | Quem | Regra |
|---|---|---|
| Criar agendamento | Recepção, admin (e aluno para retorno) | Especialidade obrigatória; aluno opcional até o "puxar" |
| Check-in → `FI` | Recepção/admin | Paciente entra na fila da especialidade |
| Puxar → `EM` | Aluno/professor da especialidade | Assume o atendimento: grava `aluno_id`, `supervisor_id`, `iniciado_em`; bloqueia se já houver outro paciente em cadeira |
| Preencher | Aluno | Evolução, odontograma, anexos, documentos |
| Concluir → `CO` | Aluno/professor | Exige ao menos 1 procedimento e 1 evolução; se quem conclui é aluno, fica **pendente de validação** |
| Validar | Professor/admin | Grava `validado_por_id` / `validado_em`; pode reabrir para correção |
| Retorno | Aluno (na hora) | Cria novo `AG` na mesma especialidade |

A máquina de estados e as guardas estão em `src/domain/atendimento.ts`
(`validarTransicao`). A tela usa a mesma função para habilitar/desabilitar botões, então
não existe caminho de UI que burle a regra.

**Regra de ouro da clínica-escola:** prescrição, atestado e relatório só têm validade
jurídica com a assinatura do professor responsável (CRO). O documento nasce vinculado ao
aluno e é validado pelo supervisor — ver Decisão Q1.

---

## 4. Modelo de dados

```
usuarios ──< usuario_especialidade >── especialidades
   │                                      │
   ├──(aluno) supervisor_id ──┐            │
   │                          ▼            │
   └─────────────── atendimentos >─────────┘
                      │  │  │  │
      ┌───────────────┘  │  │  └───────────────┐
      ▼                  ▼  ▼                  ▼
  evolucoes      odontograma  anexos       documentos
                 _registros
pacientes ──< atendimentos / evolucoes / registros / anexos / documentos
pacientes ──< orcamentos ──< orcamento_itens
pacientes ──< parcelas
procedimentos >── especialidades
auditoria_eventos (append-only)
```

Campos-chave (detalhe em `src/domain/types.ts`):

- `Atendimento.especialidadeId` + `alunoId?` + `supervisorId?` + `validadoPorId?`
- `Evolucao.especialidadeId` + `autorId` + `validadoPorId?`
- `RegistroOdonto.especialidadeId` + `dente` + `face` + `condicao` + `anterior?`
- `Anexo.especialidadeId` + `tipo` + `url` (MVP) → `storage_key` + signed URL (produção)
- `Documento.numero` (ex.: `PRESC-2026-0001`) + `emitidoPorId` + `validadoPorId?`
- `EventoAuditoria` — quem, quando, o quê, em qual entidade

O DDL alvo (Postgres + RLS) está em [`modelo-dados.sql`](modelo-dados.sql) e o contrato
de endpoints em [`API.md`](API.md).

---

## 5. Decisões abertas (pendentes com o cliente)

Todas centralizadas em `src/domain/politicas.ts`. Trocar o valor muda o comportamento sem
alterar regra nem tela.

| # | Pergunta | Default adotado | Onde mudar |
|---|---|---|---|
| Q1 | Existe professor/supervisor? Ele precisa validar a conclusão? | **Sim** — aluno conclui e fica "aguardando validação"; professor valida | `POLITICAS.validacaoSupervisor` (`'obrigatoria' \| 'opcional' \| 'dispensada'`) |
| Q2 | Aluno pode ter mais de uma especialidade? | **Sim** — modelo N:N já suporta 1 ou várias | cadastro de usuário (`especialidadeIds`) |
| Q3 | Aluno vê histórico de outras especialidades? | **Só indicador**, sem conteúdo | `POLITICAS.visaoOutrasEspecialidades` |
| Q4 | Aluno vê valores dos procedimentos? | **Não** | `POLITICAS.alunoPodeVerValores` |
| Q5 | Paciente é do curso? | **Sim** — global, várias especialidades | `POLITICAS.pacientePertenceAoCurso` |
| Q6 | Aluno agenda retorno na hora? | **Sim**, dentro do atendimento | `POLITICAS.alunoAgendaRetornoNoAtendimento` |
| Q7 | Limite/tipos de anexo (DICOM?) | 25 MB; imagem, PDF e DICOM | `POLITICAS.anexos` |

Pendências que **ainda não** têm default fechado e precisam do cliente:

1. **Assinatura digital** (ICP-Brasil) ou apenas assinatura impressa/carimbo?
2. **Agenda**: o horário pertence ao aluno, à especialidade ou à cadeira física?
3. **Cadeiras/salas**: existe controle de cadeira ocupada (recurso finito da clínica-escola)?
4. **Nota/avaliação do aluno** pelo professor entra no escopo?
5. **Financeiro**: o paciente paga? É convênio/SUS? Existe bolsa/isenção?
6. **Prontuário**: retenção legal (20 anos) e política de exclusão/anonimização.
7. **Integração acadêmica** (matrícula, diário de classe) ou cadastro manual?
8. **Parecer do professor**: comentário no prontuário é uma anotação vinculada à evolução
   (novo campo/tabela) ou o professor só valida? Hoje existe validação, não comentário.
9. **Supervisão**: o professor vê **toda** a sua especialidade ou apenas os alunos cujo
   `supervisor_id` aponta para ele? Hoje o escopo é por especialidade (mais amplo).

---

## 6. LGPD e segurança

Dado odontológico é **dado sensível** (art. 5º, II). O desenho já assume:

- **Anexos em storage privado** — nunca URL pública; download por URL assinada de curta
  duração. O MVP usa `blob:` em memória e já grava os metadados necessários para migrar.
- **Menor privilégio** — recepção não vê prontuário; aluno não vê outra especialidade;
  aluno não vê financeiro.
- **Trilha de auditoria** — `auditoria_eventos` registra autor e entidade em toda ação
  sensível. No banco deve ser *append-only* (sem UPDATE/DELETE pelo role da aplicação).
- **Finalidade e transparência** — o paciente deve ser informado de que o atendimento é
  realizado por aluno sob supervisão (termo de consentimento, ainda não implementado).
- **Retenção** — prontuário não pode ser apagado em cascata ao excluir usuário; usar
  `ON DELETE RESTRICT`/soft delete onde a lei exige guarda.

---

## 7. Mapa do frontend

```
src/
├── domain/                 # puro, sem React — futuro pacote compartilhado com o backend
│   ├── types.ts            # entidades e enums
│   ├── perfis.ts           # perfis, ações, matriz de permissões, escopo
│   ├── atendimento.ts      # máquina de estados + guardas
│   ├── consultas.ts        # visibilidade (pacientes/atendimentos por escopo)
│   ├── politicas.ts        # decisões abertas do cliente
│   └── contratos.ts        # interface-alvo do repositório (backend)
├── lib/
│   ├── api.ts              # ações de negócio (autorização + regra + auditoria)
│   ├── store.ts            # estado + sessão (demo) + hooks de permissão
│   ├── seed.ts             # dados de demonstração
│   └── constants.ts        # rótulos e cores (UI)
├── features/
│   ├── atendimentos/       # kanban/lista do fluxo
│   ├── agenda/             # grade semanal por especialidade
│   ├── pacientes/          # lista + prontuário em abas
│   ├── odontograma/        # odontograma escopado + evolução
│   ├── anexos/             # upload e listagem com LGPD
│   ├── documentos/         # prescrição, atestado, relatório + validação
│   ├── financeiro/         # parcelas e orçamentos
│   ├── usuarios/           # perfis, especialidades, supervisor
│   ├── especialidades/     # cadastro do eixo de permissão
│   ├── procedimentos/      # catálogo por especialidade
│   └── auditoria/          # trilha de eventos
└── components/             # FormModal (com multi-seleção), AcessoNegado
```

---

## 8. O que é demonstração e o que falta

Já é **regra real** (deve ir para o backend sem mudança): perfis, matriz de permissões,
escopo por especialidade, máquina de estados, exigência de evolução/procedimento,
pendência de validação, numeração sequencial de documento, auditoria, limites de anexo.

Ainda é **mock de frontend**:

- Persistência em memória (`src/lib/store.ts`) — recarregar a página volta ao seed.
- Sessão por seletor de usuário, sem senha/JWT.
- Upload com `object URL` (sem storage).
- PDF por `window.print()` (sem geração no servidor).
- Sem envio de e-mail/WhatsApp, sem assinatura digital, sem DICOM viewer.
