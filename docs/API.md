# Contrato de API — NexusDents

Rascunho do backend alvo. Espelha `src/domain/contratos.ts` e as ações já implementadas em
`src/lib/api.ts`. Enquanto não existe servidor, o front usa o adaptador em memória com a
**mesma semântica**.

## O que já está implementado (v1.2)

O servidor (`server/`) expõe hoje um conjunto enxuto de rotas que reaproveita **as mesmas
funções de regra** do front (`src/lib/api.ts`):

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/v1/auth/config` | Modo demo e contas de teste (vazio em produção) |
| POST | `/api/v1/auth/login` | `{ email, senha }` → cookie `odontolab_sessao` + `{ usuario, senhaProvisoria, estado }` |
| POST | `/api/v1/auth/logout` | Encerra a sessão |
| GET | `/api/v1/auth/me` | Sessão atual |
| POST | `/api/v1/auth/senha` | `{ atual, nova }` — troca a própria senha |
| GET | `/api/v1/estado` | Dados já filtrados para o perfil (ver `src/lib/visibilidade.ts`) |
| POST | `/api/v1/acoes/:nome` | `{ args: [...] }` — executa uma ação da lista branca de `server/motor.ts` |
| POST | `/api/v1/anexos/preparar` | `{ dados, arquivo: {name,size,type} }` → registra e devolve URL de envio |
| PUT | *(URL devolvida)* | Navegador envia o arquivo direto ao Supabase Storage |
| POST | `/api/v1/anexos/:id/confirmar` | Confere que o arquivo chegou e libera o anexo |
| POST | `/api/v1/anexos/:id/descartar` | Remove o registro se o envio falhou |
| GET | `/api/v1/anexos/:id/arquivo` | Checa escopo, audita e redireciona para link temporário (5 min) |

Toda escrita exige o cabeçalho `X-OdontoLab: 1` (proteção CSRF). Ações recusadas pela regra
respondem `422` com `{ erro, estado }` — o front volta ao estado oficial.

O restante deste documento é o **contrato REST de destino** (rotas por recurso), para quando
a persistência migrar para PostgreSQL.

## Convenções

- Base: `/api/v1`. JSON, `snake_case` nos campos de transporte, ISO 8601.
- Autenticação: `Authorization: Bearer <jwt>`; o token carrega `usuario_id`, `perfil` e
  `especialidades[]`. O servidor **nunca** confia em escopo enviado pelo cliente.
- Autorização: toda rota valida `pode(perfil, acao)` **e** `especialidade_id ∈ escopo`.
- Erros de domínio no mesmo formato, com `422` para regra de negócio:

```json
{ "erro": { "codigo": "FORA_DO_ESCOPO", "mensagem": "Atendimento de outra especialidade." } }
```

Códigos: `NAO_AUTORIZADO` (403), `FORA_DO_ESCOPO` (403), `NAO_ENCONTRADO` (404),
`TRANSICAO_INVALIDA` (422), `REGRA_CLINICA` (422), `VALIDACAO` (422), `CONFLITO_AGENDA` (409).

## Sessão e cadastros

| Método | Rota | Ação | Permissão |
|---|---|---|---|
| POST | `/auth/login` | Login (e-mail + senha) → JWT | pública |
| POST | `/auth/logout` | Revoga sessão | autenticado |
| GET | `/me` | Usuário, perfil e especialidades | autenticado |
| GET | `/usuarios?perfil=&ativo=` | Lista equipe | `usuario.gerenciar` |
| POST | `/usuarios` | Cria usuário (perfil, especialidades, supervisor) | `usuario.gerenciar` |
| PATCH | `/usuarios/:id` | Edita dados/especialidades/supervisor | `usuario.gerenciar` |
| PATCH | `/usuarios/:id/status` | Ativa/desativa | `usuario.gerenciar` |
| GET | `/especialidades` | Lista | autenticado |
| POST | `/especialidades` | Cria | `especialidade.gerenciar` |
| PATCH | `/especialidades/:id` | Ativa/desativa/renomeia | `especialidade.gerenciar` |
| GET | `/procedimentos?especialidade_id=` | Catálogo (valores ocultos para aluno) | `procedimento.ver` |
| POST | `/procedimentos` | Cria | `procedimento.gerenciar` |

## Pacientes

| Método | Rota | Observação |
|---|---|---|
| GET | `/pacientes?q=` | Filtra pelo escopo do usuário; aluno só vê quem já atendeu na sua especialidade |
| GET | `/pacientes/:id` | 403 se fora do escopo; inclui `possui_atendimento_fora_do_escopo: bool` |
| POST | `/pacientes` | `paciente.criar`; menor de 18 exige `responsavel` |
| PATCH | `/pacientes/:id` | `paciente.editar` |

## Agenda e atendimento

| Método | Rota | Observação |
|---|---|---|
| GET | `/atendimentos?data=&especialidade_id=&status=` | Sempre filtrado por escopo |
| POST | `/atendimentos` | `agenda.criar`; valida conflito do aluno e especialidade do procedimento |
| POST | `/atendimentos/:id/checkin` | `agenda.checkin` — `AG → FI` |
| POST | `/atendimentos/:id/chamar` | `atendimento.puxar` — `FI → EM`; grava aluno/supervisor |
| POST | `/atendimentos/:id/concluir` | `atendimento.concluir` — exige evolução + procedimento |
| POST | `/atendimentos/:id/validar` | `clinica.validar` — professor |
| POST | `/atendimentos/:id/reabrir` | `clinica.validar` — volta para `EM` |
| POST | `/atendimentos/:id/cancelar` | `atendimento.cancelar` com motivo |

Corpo de criação:

```json
{ "paciente_id": 1, "especialidade_id": 5, "aluno_id": 5,
  "data": "2026-11-28", "hora": "14:00", "procedimento_id": 9 }
```

Resposta de transição inclui `pendente_validacao: true` quando o aluno conclui sob política
`validacaoSupervisor = 'obrigatoria'`.

## Prontuário

| Método | Rota | Observação |
|---|---|---|
| POST | `/atendimentos/:id/evolucoes` | `clinica.editar` + escopo; autor = usuário do token |
| POST | `/evolucoes/:id/validar` | `clinica.validar` |
| POST | `/atendimentos/:id/odontograma` | `clinica.editar`; `{ dente, face, condicao }`; grava `anterior` automaticamente |
| GET | `/pacientes/:id/odontograma?especialidade_id=` | Filtrado por especialidade |
| GET | `/pacientes/:id/prontuario?especialidade_id=` | Evoluções + registros + anexos + documentos do escopo |

## Anexos (storage privado)

Fluxo em duas etapas, para o binário nunca passar pelo servidor de aplicação:

1. `POST /anexos/presign` → `{ anexo_id, upload_url, storage_key }` (valida tipo/tamanho/escopo).
2. Cliente faz `PUT upload_url` direto no bucket privado.
3. `POST /anexos/:id/confirmar` → grava metadados e libera o registro.
4. Leitura via `GET /anexos/:id/download` → `302` para URL assinada (5 min) + evento de auditoria.

Metadados: `tipo`, `nome`, `mime`, `tamanho_bytes`, `paciente_id`, `atendimento_id`,
`especialidade_id`, `enviado_por_id`, `descricao`, `dente` (V2).

## Documentos clínicos

| Método | Rota | Observação |
|---|---|---|
| POST | `/atendimentos/:id/documentos` | `documento.emitir`; servidor gera `numero` sequencial (`PRESC-2026-0001`) |
| POST | `/documentos/:id/validar` | `documento.validar`; grava professor + CRO |
| GET | `/documentos/:id/pdf` | Gera PDF com timbrado e assinaturas |
| GET | `/pacientes/:id/documentos` | Filtrado por escopo |

## Financeiro

| Método | Rota | Observação |
|---|---|---|
| GET | `/pacientes/:id/financeiro` | `financeiro.ver` |
| POST | `/orcamentos` | `financeiro.operar`; itens por procedimento |
| POST | `/orcamentos/:id/decidir` | `Aprovado` gera parcelas; `Recusado` encerra |
| POST | `/parcelas/:id/baixar` | Registra pagamento (data, valor, forma) |

## Auditoria

| Método | Rota | Observação |
|---|---|---|
| GET | `/auditoria?entidade=&usuario_id=&de=&ate=` | `auditoria.ver`; somente leitura |

## Não funcionais (para a próxima etapa)

- **Paginação** por cursor (`?cursor=&limit=`) em listas grandes.
- **Idempotência** (`Idempotency-Key`) nas rotas de escrita do fluxo.
- **Rate limit** por usuário em login e upload.
- **RLS no banco** como segunda barreira (ver `modelo-dados.sql`).
- **Webhooks/lembretes** de consulta (WhatsApp/SMS) — fase 2.
