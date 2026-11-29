# 🦷 OdontoLab — Gestão de Clínica-Escola de Odontologia

[![React](https://img.shields.io/badge/React-18.3-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

Sistema web para **clínica-escola de Odontologia**: o paciente é atendido por alunos, sob
supervisão de professores, e cada aluno só enxerga a fatia da sua **especialidade**.

> **Estado do projeto:** a *estrutura de domínio* está concluída e validada
> (`typecheck` + `build` verdes). A persistência ainda é em memória — o próximo passo é o
> backend, cujo contrato já está desenhado em [`docs/API.md`](docs/API.md) e
> [`docs/modelo-dados.sql`](docs/modelo-dados.sql).

---

## ✨ Regras que o sistema já implementa

### Perfis e permissões

| Perfil | O que faz | O que não faz |
|---|---|---|
| **Administrador** | Tudo: usuários, especialidades, procedimentos, auditoria | — |
| **Recepção** | Cadastra paciente, agenda, check-in, financeiro | Não vê odontograma, evolução, anexo nem documento |
| **Aluno** | Atende e puxa paciente da fila, preenche prontuário, anexa exames, emite documentos, agenda retorno | Não vê financeiro nem cadastro de pacientes/usuários |
| **Professor** | Supervisiona, valida evolução/documentos e a conclusão do aluno | Não vê financeiro nem outras especialidades |

### Escopo por especialidade (regra crítica)

- Toda linha clínica carrega `especialidade_id` — atendimento, evolução, odontograma,
  anexo e documento.
- Aluno/professor só veem pacientes, agenda e prontuário das **suas** especialidades.
- O paciente é do **curso**: pode ter histórico em várias especialidades, e o aluno vê
  apenas um *indicador* de que existe atendimento em outra área (sem conteúdo clínico).
- Nenhuma tela decide isso sozinha: o filtro vive no domínio (`src/domain`) e é reaplicado
  em cada ação.

### Fluxo de atendimento

```
Agendado ──check-in (recepção)──► Fila de espera ──aluno puxa──► Em atendimento ──conclui──► Concluído
                                                                      └──► pendente de validação do professor
```

- Concluir exige **procedimento + evolução** registrados.
- Aluno só ocupa uma cadeira por vez.
- Conclusão do aluno fica **aguardando validação** do supervisor (política configurável).
- Professor pode validar ou reabrir para correção.

### Módulos

- **Atendimentos** — Kanban e lista, indicadores do dia, validação pendente.
- **Agenda semanal** — grade por especialidade, clique para agendar, retorno na hora.
- **Pacientes** — cadastro, anamnese, alergias, histórico escopado.
- **Odontograma** — arcadas permanente/decídua, faces, legenda, histórico por especialidade.
- **Evolução clínica** — registro com autor, validação e pendência.
- **Anexos** — radiografia, tomografia, foto e documento; metadados LGPD.
- **Documentos** — prescrição, atestado e relatório com numeração sequencial e assinatura
  do professor.
- **Financeiro** — parcelas, orçamentos e baixa de pagamento (recepção/admin).
- **Equipe & Acessos** — usuários, especialidades, supervisor, ativação.
- **Especialidades** e **Procedimentos** — eixo de permissão e catálogo.
- **Auditoria** — trilha de quem fez o quê.

---

## 🔑 Acessos de demonstração

Não há login ainda: use o **seletor de sessão** no rodapé da barra lateral.

| Usuário | Perfil | Especialidades |
|---|---|---|
| Coordenação OdontoLab | Administrador | todas |
| Camila Reis | Recepção | todas (sem clínico) |
| Prof. Dr. Rafael Nogueira | Professor | Ortodontia, Implantodontia |
| Profa. Dra. Helena Costa | Professor | Clínica Geral, Endodontia, Periodontia, HOF |
| Lucas Andrade | Aluno | Implantodontia |
| Beatriz Nunes | Aluno | Ortodontia |
| Tiago Melo | Aluno | Endodontia |
| Marina Alves | Aluno | Harmonização Orofacial |
| Paula Freitas | Aluno | Clínica Geral |
| Diego Rocha | Aluno (inativo) | Periodontia |

Dica para testar o escopo: entre como **Tiago Melo** (Endodontia) e abra *Maria Souza* —
ele vê o canal e o implante? **Não**: o implante é Implantodontia e aparece apenas como
aviso de "atendimento em outra especialidade".

---

## 🛠️ Tecnologias

- React 18.3 + TypeScript 5.6
- Vite 6 + Tailwind CSS v4 (design system próprio, tema claro/escuro)
- Lucide React (ícones) e React Router 6
- Estado reativo minimalista com `useSyncExternalStore`

---

## 🚀 Como executar

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # tipos
npm test           # regras de domínio (permissões, escopo, fluxo, integridade do seed)
npm run build      # build de produção
```

Deploy: o workflow `.github/workflows/deploy.yml` publica em GitHub Pages a cada push na
`main` (build estático com `base: './'`).

---

## 📂 Estrutura

```
src/
├── domain/                 # regras puras — futuro pacote compartilhado com o backend
│   ├── types.ts            # entidades e enums
│   ├── perfis.ts           # perfis, ações e matriz de permissões
│   ├── atendimento.ts      # máquina de estados e guardas
│   ├── consultas.ts        # visibilidade por especialidade
│   ├── politicas.ts        # decisões abertas do cliente
│   └── contratos.ts        # interface-alvo do repositório
├── lib/
│   ├── api.ts              # ações: autorização + regra + auditoria
│   ├── store.ts            # estado, sessão e hooks de permissão
│   ├── seed.ts             # dados de demonstração
│   ├── constants.ts        # rótulos e cores
│   └── utils.ts            # formatadores
├── features/               # uma pasta por módulo (atendimentos, agenda, pacientes, …)
├── components/             # FormModal, AcessoNegado
├── App.tsx                 # navegação por permissão + seletor de sessão
└── index.css               # design system
docs/
├── DOMINIO.md              # regras, perfis, decisões abertas, LGPD
├── modelo-dados.sql        # DDL Postgres + RLS
└── API.md                  # contrato REST
tests/
└── regras.ts               # testes de domínio (npm test)
```

---

## 🧭 Decisões pendentes com o cliente

Estão todas parametrizadas em `src/domain/politicas.ts` e detalhadas em
[`docs/DOMINIO.md`](docs/DOMINIO.md#5-decisões-abertas-pendentes-com-o-cliente):
validação do professor, múltiplas especialidades por aluno, visibilidade entre
especialidades, financeiro para o aluno, vínculo do paciente, retorno na hora e limites de
anexo (DICOM).

---

## 🗺️ Roadmap

- [ ] Backend (NestJS/Prisma ou Supabase) implementando `docs/API.md`
- [ ] Autenticação real (JWT) e RLS por especialidade no banco
- [ ] Storage privado para anexos com URL assinada e log de acesso
- [ ] Geração de PDF no servidor (prescrição, atestado, relatório)
- [ ] Assinatura digital do professor (ICP-Brasil)
- [ ] Integração ViaCEP e lembretes por WhatsApp/SMS
- [x] Testes de regras de domínio (permissões, escopo, fluxo) — `npm test`

---

## 📄 Licença

MIT. Desenvolvido por **Victor Fernando Silva Machado Evangelista**.
