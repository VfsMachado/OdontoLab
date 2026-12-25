![NexusDents](docs/marca/nexusdents.svg)

# NexusDents — Sistema de gestão para clínicas odontológicas escola

[![React](https://img.shields.io/badge/React-18.3-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

Sistema web para **clínica-escola de Odontologia**: o paciente é atendido por alunos, sob
supervisão de professores, e cada aluno só enxerga a fatia da sua **especialidade**.

> **Nome:** o projeto se chamava OdontoLab. Endereço, repositório, variáveis `ODONTOLAB_*`,
> schema do banco e e-mails de demonstração mantêm o nome antigo de propósito.

> **Estado do projeto:** sistema funcional com **login real** e **servidor Node.js**.
> Os dados ficam gravados no servidor (arquivo local em `data/`), cada perfil só recebe
> o que pode ver e as regras de negócio rodam no servidor como autoridade final.

---

## ✨ Regras que o sistema já implementa

### Perfis e permissões

| Perfil | O que faz | O que não faz |
|---|---|---|
| **Administrador** | Tudo: usuários, especialidades, procedimentos, auditoria | — |
| **Recepção** | Cadastra paciente, agenda, remarca, check-in, conclui (após o aluno registrar procedimento e evolução) e agenda o retorno, financeiro | Não vê odontograma, evolução, anexo nem documento |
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

- Concluir exige **procedimento + evolução** registrados (o aluno registra no painel do prontuário).
- Ao concluir, o sistema abre o **agendamento do retorno** já preenchido (mesmo paciente,
  especialidade e aluno; atalhos de 7/15/30 dias). O retorno fica vinculado ao atendimento.
- Quem conclui: aluno responsável, professor, admin e recepção. Professor/admin já validam ao
  concluir; aluno/recepção deixam pendente para o professor.
- Agendamentos podem ser **remarcados** enquanto estão "Agendado", sem choque de horário do
  aluno ou do paciente.
- Com o paciente na fila ou em cadeira, recepção/professor/admin podem **trocar o dentista
  responsável** (botão "Editar" ou "Trocar responsável" no prontuário). Atendimento encerrado
  não é editável.
- Aluno só ocupa uma cadeira por vez.
- Conclusão do aluno fica **aguardando validação** do supervisor (política configurável).
- Professor pode validar ou reabrir para correção.

### Prontuário só-acréscimo (v1.4)

- **Salvar é assinar:** evolução, odontograma e documento ficam travados. Ninguém edita nem apaga, nem o admin.
- **Correção é adendo:** o original continua visível e o adendo traz o motivo. Documento retificado ganha número novo.
- **Trilha de acesso:** o conteúdo clínico só sai do servidor quando alguém abre a ficha, e cada abertura fica registrada.
- **Três camadas:** regra de negócio, checagem antes de gravar e gatilhos no Postgres.
- **LGPD:** arquivar em vez de apagar (prontuário guardado 20 anos) e "Baixar dados" do paciente.

Detalhes em [`docs/PRONTUARIO.md`](docs/PRONTUARIO.md).

### Módulos

- **Atendimentos** — Kanban e lista, indicadores do dia, validação pendente.
- **Agenda semanal** — grade por especialidade, clique para agendar, retorno na hora.
- **Pacientes** — cadastro, anamnese, alergias, histórico escopado.
- **Odontograma** — arcadas permanente/decídua, faces, legenda, histórico por especialidade.
- **Evolução clínica** — registro assinado, adendo com motivo, co-assinatura do professor.
- **Anexos** — radiografia, tomografia, foto e documento; metadados LGPD.
- **Documentos** — prescrição, atestado e relatório com numeração sequencial e assinatura
  do professor.
- **Financeiro** — parcelas, orçamentos e baixa de pagamento (recepção/admin).
- **Equipe & Acessos** — usuários, especialidades, supervisor, ativação.
- **Especialidades** e **Procedimentos** — eixo de permissão e catálogo.
- **Auditoria** — trilha de quem fez o quê, inclusive quem abriu cada prontuário.

---

## 🔐 Login e segurança

- **E-mail + senha** com hash **bcrypt**; sessão **JWT em cookie httpOnly** (`SameSite=Strict`,
  8 h, renovada com o uso). O JavaScript da página nunca vê o token.
- **Senha provisória**: usuário criado (ou com senha redefinida) pelo admin é obrigado a
  trocar a senha no primeiro acesso — até lá o servidor não entrega nenhum dado.
- **Desativar usuário** ou **trocar senha** derruba as sessões abertas na hora.
- **Limite de tentativas**: 5 erros por conta (e 30 por IP) bloqueiam por 15 minutos.
- **Proteção CSRF** (cabeçalho obrigatório em toda escrita) e cabeçalhos de segurança.
- **Auditoria** de login, falhas de senha, logout, troca/redefinição de senha e acesso a anexos.
- **Corte por perfil no servidor**: aluno não recebe financeiro, valores, auditoria nem
  prontuário de outra especialidade — nem pelo DevTools.

## 🔑 Acessos de demonstração

Senha de todas as contas: **`odontolab`** (a tela de login lista as contas para clicar).

| Usuário | Perfil | Especialidades |
|---|---|---|
| Coordenação NexusDents | Administrador | todas |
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
- Vite 6 + Tailwind CSS v4 (visual inspirado no Pulso: canvas frio, cartões brancos, roxo da marca como única cor de ação, Manrope; tema claro por padrão e escuro opcional)
- Lucide React (ícones) e React Router 6
- Estado reativo minimalista com `useSyncExternalStore`

---

## 🚀 Como executar

Requisito: **Node.js 20 ou superior**.

```bash
npm install
npm run dev        # API (porta 3333) + tela (http://localhost:5173)
```

Sem configurar nada, os dados ficam num arquivo local (`data/`). Para usar o **Supabase**,
crie um `.env` com as variáveis de [`docs/DEPLOY.md`](docs/DEPLOY.md) e rode `npm run db:setup`
(passo a passo completo lá).

```bash
npm test             # regras de domínio + corte por perfil + motor do servidor
npm run typecheck    # tipos do front e do servidor
npm start            # compila a tela e abre tudo em http://localhost:3333
npm run db:setup     # cria tabelas/bucket e dados iniciais (não apaga nada)
npm run db:reset     # apaga e recria tudo
npm run vercel-build # gera o pacote de deploy da Vercel (.vercel/output)
```

Postgres local opcional: `docker compose up -d` (ver `docker-compose.yml`).

### Desempenho

- A tela pergunta a cada 8 s só a **versão** dos dados (resposta de ~25 bytes) e baixa tudo
  apenas quando alguém gravou algo.
- A autenticação lê só a lista de usuários; a **auditoria** fica numa tabela própria, só de
  acréscimo, e a tela de Auditoria carrega por páginas.
- Próximo passo de escala (antes de anos de dados): consultas por tela usando o modelo
  relacional de `docs/modelo-dados.sql`.

### Deploy

**Vercel + Supabase** — ver [`docs/DEPLOY.md`](docs/DEPLOY.md). A API é sem estado
(cada requisição lê o banco, aplica a regra e grava só o que mudou, com trava no Postgres),
então roda como função serverless; anexos vão direto para um bucket privado do Storage.

> ⚠️ `.env` e a pasta `data/` contêm segredos e dados de pacientes: estão no `.gitignore` e
> **não devem ir para o GitHub**.

---|---|---|
| `PORT` | `3333` | Porta do servidor |
| `HOST` | `127.0.0.1` | Use `0.0.0.0` para acessar de outros PCs da clínica |
| `ODONTOLAB_SEED` | `demo` | `vazio` = sem dados de exemplo |
| `ODONTOLAB_SENHA_DEMO` | `odontolab` | Senha das contas de demonstração |
| `ODONTOLAB_JWT_SECRET` | gerado em `data/segredo.key` | Segredo das sessões |
| `ODONTOLAB_HTTPS` | — | `1` quando estiver atrás de HTTPS (cookie `Secure`) |
| `ODONTOLAB_DADOS` | `data` | Pasta dos dados e anexos |

> ⚠️ A pasta `data/` contém dados de pacientes e hashes de senha: está no `.gitignore` e
> **não deve ir para o GitHub**. Faça backup copiando a pasta inteira.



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
│   ├── api.ts              # regras das ações: autorização + escopo + auditoria (front E servidor)
│   ├── acoes.ts            # o que as telas chamam: regra local + envio ao servidor
│   ├── servidor.ts         # cliente HTTP: login, sessão, fila de ações, sincronização
│   ├── estado.ts           # estado puro (sem React) compartilhado com o servidor
│   ├── visibilidade.ts     # o que cada perfil recebe do servidor
│   ├── store.ts            # hooks React e tema
│   ├── seed.ts             # dados de demonstração (usados só pelo servidor)
│   ├── constants.ts        # rótulos e cores
│   └── utils.ts            # formatadores
├── features/               # uma pasta por módulo (auth, atendimentos, agenda, pacientes, …)
├── components/             # FormModal, AcessoNegado, Logo
├── App.tsx                 # login → troca de senha → sistema com navegação por permissão
└── index.css               # design system
server/
├── app.ts                  # API Express: sessão, ações, anexos (sem estado)
├── index.ts                # servidor local (npm run dev / npm start)
├── vercel.ts               # entrada da função serverless
├── auth.ts                 # cookie JWT, CSRF, limite de tentativas
├── motor.ts                # executa as ações de api.ts com o ator da sessão
├── repositorio.ts          # contrato de persistência
├── banco-pg.ts             # PostgreSQL/Supabase (transação + trava)
├── banco.ts                # arquivo JSON local (desenvolvimento)
├── armazenamento.ts        # anexos: Supabase Storage ou pasta local
├── semente.ts / datas.ts   # dados iniciais (demo trazida para hoje / vazio)
├── setup.ts / reset.ts     # npm run db:setup / db:reset
└── config.ts               # variáveis de ambiente
supabase/schema.sql         # tabelas (schema odontolab, RLS ligado)
scripts/vercel-build.mjs    # monta .vercel/output (tela + função /api)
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

- [x] Backend Node.js + Express reaproveitando as regras do domínio
- [x] Autenticação real (bcrypt + JWT em cookie httpOnly), senha provisória e auditoria de acesso
- [x] Corte de dados por perfil/especialidade no servidor
- [x] Anexos gravados no servidor com acesso controlado e auditado
- [x] PostgreSQL (Supabase) + Storage privado, API sem estado pronta para Vercel
- [ ] Migrar do modelo jsonb para o relacional completo (`docs/modelo-dados.sql`)
- [ ] Edição de paciente, cancelamento com motivo e "esqueci minha senha" por e-mail
- [ ] Storage privado para anexos com URL assinada e log de acesso
- [ ] Geração de PDF no servidor (prescrição, atestado, relatório)
- [ ] Assinatura digital do professor (ICP-Brasil)
- [ ] Integração ViaCEP e lembretes por WhatsApp/SMS
- [x] Testes de regras de domínio (permissões, escopo, fluxo) — `npm test`

---

## 📄 Licença

MIT. Desenvolvido por **Victor Fernando Silva Machado Evangelista**.
