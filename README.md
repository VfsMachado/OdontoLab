# 🦷 OdontoLab — Gestão de Clínica-Escola de Odontologia

[![React](https://img.shields.io/badge/React-18.3-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

Sistema web para **clínica-escola de Odontologia**: o paciente é atendido por alunos, sob
supervisão de professores, e cada aluno só enxerga a fatia da sua **especialidade**.

> **Estado do projeto:** sistema funcional com **login real** e **servidor Node.js**.
> Os dados ficam gravados no servidor (arquivo local em `data/`), cada perfil só recebe
> o que pode ver e as regras de negócio rodam no servidor como autoridade final.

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

Requisito: **Node.js 20 ou superior**.

```bash
npm install
npm run dev        # API (porta 3333) + tela (http://localhost:5173)
```

Uso no dia a dia (uma porta só, sem Vite):

```bash
npm run build      # compila a tela em dist/
npm start          # http://localhost:3333
```

Outros comandos:

```bash
npm test           # regras de domínio + corte por perfil + motor do servidor
npm run typecheck  # tipos do front e do servidor
npm run db:reset   # apaga data/ e recria o banco de demonstração
```

Na primeira execução o servidor cria `data/odontolab.json` com os dados de demonstração
**trazidos para a data de hoje**. Para começar com o sistema **limpo** (só especialidades,
procedimentos e um administrador com senha provisória exibida no terminal):

```powershell
# PowerShell
$env:ODONTOLAB_SEED="vazio"; npm run db:reset
```

### Configuração (variáveis de ambiente, todas opcionais)

| Variável | Padrão | Para quê |
|---|---|---|
| `PORT` | `3333` | Porta do servidor |
| `HOST` | `127.0.0.1` | Use `0.0.0.0` para acessar de outros PCs da clínica |
| `ODONTOLAB_SEED` | `demo` | `vazio` = sem dados de exemplo |
| `ODONTOLAB_SENHA_DEMO` | `odontolab` | Senha das contas de demonstração |
| `ODONTOLAB_JWT_SECRET` | gerado em `data/segredo.key` | Segredo das sessões |
| `ODONTOLAB_HTTPS` | — | `1` quando estiver atrás de HTTPS (cookie `Secure`) |
| `ODONTOLAB_DADOS` | `data` | Pasta dos dados e anexos |

> ⚠️ A pasta `data/` contém dados de pacientes e hashes de senha: está no `.gitignore` e
> **não deve ir para o GitHub**. Faça backup copiando a pasta inteira.

Deploy: o GitHub Pages só hospeda arquivos estáticos, então a versão publicada lá mostra a
tela de login mas não tem servidor para autenticar. Para uso real, rode `npm start` em um
computador da clínica (ou em um serviço com Node, como Render/Railway).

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
├── index.ts                # Express: rotas de sessão, ações, anexos e front compilado
├── auth.ts                 # cookie JWT, CSRF, limite de tentativas
├── motor.ts                # executa as ações de api.ts com o ator da sessão
├── banco.ts                # persistência JSON atômica + credenciais (bcrypt)
├── datas.ts                # traz o seed para a data de hoje
├── config.ts               # variáveis de ambiente
└── reset.ts                # npm run db:reset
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
- [ ] Trocar o arquivo JSON por PostgreSQL (`docs/modelo-dados.sql`) com RLS
- [ ] Edição de paciente, cancelamento com motivo e "esqueci minha senha" por e-mail
- [ ] Storage privado para anexos com URL assinada e log de acesso
- [ ] Geração de PDF no servidor (prescrição, atestado, relatório)
- [ ] Assinatura digital do professor (ICP-Brasil)
- [ ] Integração ViaCEP e lembretes por WhatsApp/SMS
- [x] Testes de regras de domínio (permissões, escopo, fluxo) — `npm test`

---

## 📄 Licença

MIT. Desenvolvido por **Victor Fernando Silva Machado Evangelista**.
