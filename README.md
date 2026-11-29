# 🦷 OdontoLab — Sistema de Gestão Odontológica

[![React](https://img.shields.io/badge/React-18.3-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg?style=for-the-badge)](LICENSE)

O **OdontoLab** é uma aplicação web moderna, responsiva e completa para gerenciamento clínico, financeiro e operacional de clínicas e consultórios odontológicos. Construído com arquitetura modular em React 18, Vite e TypeScript, oferece uma experiência fluida com design intuitivo e foco na produtividade da equipe odontológica.

---

## ✨ Principais Funcionalidades

### 1. 📋 Painel de Atendimentos em Tempo Real
- **Kanban Interativo & Visualização em Lista:** Acompanhe o fluxo diário em quatro colunas (`Agendado`, `Fila de Espera`, `Em Atendimento`, `Concluído`).
- **Drag-and-Drop & Ações Rápidas:** Arraste os cartões ou utilize atalhos para Check-in, Chamar e Concluir consultas.
- **Métricas do Dia (KPIs):** Indicadores visuais rápidos com o total do dia, pacientes na recepção, atendimentos em curso e procedimentos finalizados.

### 2. 🗓️ Agenda Semanal Dinâmica
- **Grade Horária Interativa:** Visualização clara de segundas a sábados, das 08h às 17h.
- **Agendamento em 1 Clique:** Clique em qualquer lacuna de horário na grade para abrir o modal de marcação pré-preenchido.
- **Filtros Especializados:** Filtre por profissional ou visualize a agenda integrada de toda a clínica.

### 3. 👥 Gestão de Pacientes & Prontuário Digital
- **Cadastro Completo:** Registro de dados civis, documentos (CPF/RG), contatos, endereço com CEP e responsável legal (obrigatório para menores).
- **Alerta de Alergias:** Destaque automático para condições médicas e restrições alérgicas na listagem e na ficha do paciente.
- **Busca Rápida:** Filtro instantâneo por nome, CPF ou número de telefone.

### 4. 🦷 Odontograma Interativo Multidental
- **Arcadas Permanentes & Decíduas:** Suporte tanto para odontologia de adultos (32 dentes permanentes) quanto para odontopediatria (20 dentes de leite).
- **Mapeamento Anatômico e Faces:** Registro por face (Oclusal, Mesial, Distal, Vestibular, Lingual/Palatina ou Dente inteiro).
- **Legenda de Condições:** Hígido, Cárie, Restauração, Canal, Coroa, Implante e Ausente com cores padronizadas.
- **Histórico Cronológico:** Linha do tempo de todas as intervenções executadas em cada elemento dental.

### 5. 📝 Evolução Clínica Contínua
- Prontuário sequencial com registro detalhado de condutas, materiais utilizados e recomendações.
- Autoria carimbada com data e profissional responsável.

### 6. 💰 Financeiro & Gestão de Orçamentos
- **Emissão de Orçamentos:** Criação de propostas de tratamento por procedimento e quantidade.
- **Aprovação com Faturamento Automático:** Orçamentos aprovados geram automaticamente o cronograma de parcelas a receber.
- **Controle de Inadimplência:** Indicadores de valores em aberto, baixados e parcelas vencidas com botão de quitação direta.

### 7. 👨‍⚕️ Equipe Clínica & Tabela de Procedimentos
- **Dentistas:** Cadastro de corpo clínico com CRO, especialidades médicas, modalidade de vínculo (CLT/PJ) e escala de trabalho.
- **Procedimentos:** Catálogo com código TUSS, especialidade, valor sugerido e tempo estimado de cadeira.

### 8. 🔐 Controle de Acesso Baseado em Perfis (RBAC)
O sistema conta com seletor de perfil no rodapé da barra lateral para simulação e teste de permissões:
- **Administrador (`ADM`):** Acesso irrestrito a todas as áreas, prontuários, financeiro e cadastros.
- **Recepção (`REC`):** Acesso a atendimentos, agenda, faturamento e cadastros (sem acesso a prontuário clínico).
- **Dentista (`DEN`):** Acesso focado no atendimento, agenda, odontograma e evolução clínica (sem acesso ao financeiro).

---

## 🛠️ Tecnologias Utilizadas

- **Framework:** [React 18.3](https://react.dev/)
- **Build Tool:** [Vite 6](https://vitejs.dev/)
- **Linguagem:** [TypeScript 5.6](https://www.typescriptlang.org/)
- **Estilização:** [Tailwind CSS v4](https://tailwindcss.com/) com design system customizado e suporte a modo claro/escuro
- **Ícones:** [Lucide React](https://lucide.dev/)
- **Roteamento:** [React Router DOM v6](https://reactrouter.com/)
- **Estado Global:** Store reativo e minimalista com `useSyncExternalStore`

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
- [Node.js](https://nodejs.org/) versão 18 ou superior
- Gerenciador de pacotes `npm` (ou `pnpm`/`yarn`)

### Instalação

1. Clone o repositório:
```bash
git clone https://github.com/VfsMachado/OdontoLab.git
cd OdontoLab
```

2. Instale as dependências:
```bash
npm install
```

3. Inicie o servidor de desenvolvimento:
```bash
npm run dev
```
Acesse no seu navegador: `http://localhost:5173`

4. Para compilar a versão de produção e verificar tipos:
```bash
npm run build
```

---

## 📂 Estrutura do Projeto

```
OdontoLab/
├── src/
│   ├── components/
│   │   └── FormModal.tsx               # Modal genérico acessível com teclado (ESC)
│   ├── features/
│   │   ├── agenda/                     # Grade semanal e marcação rápida
│   │   ├── atendimentos/               # Kanban de fluxo e lista diária
│   │   ├── dentistas/                  # Gestão do corpo clínico
│   │   ├── financeiro/                 # Controle de parcelas e orçamentos
│   │   ├── odontograma/                # Arcadas dentárias e evolução clínica
│   │   ├── pacientes/                  # Cadastro de pacientes e ficha detalhada
│   │   └── procedimentos/              # Catálogo de serviços e preços
│   ├── lib/
│   │   ├── api.ts                      # Ações de negócio e manipulação de estado
│   │   ├── constants.ts                # Regras de transição, condições e permissões
│   │   ├── seed.ts                     # Dados demonstrativos iniciais
│   │   ├── store.ts                    # Store reativo em memória e disparador de toast
│   │   ├── types.ts                    # Definições de tipos TypeScript
│   │   └── utils.ts                    # Formatadores (moeda BRL, data, idade, minutos)
│   ├── App.tsx                         # Layout principal, sidebar e rotas
│   ├── index.css                       # Variáveis de tema e estilos refinados
│   └── main.tsx                        # Ponto de entrada do React
├── index.html                          # Metadados e favicons
├── package.json                        # Scripts e dependências
├── tsconfig.json                       # Configuração do TypeScript
└── vite.config.ts                      # Configuração do Vite + Tailwind
```

---

## 🗺️ Próximos Passos (Roadmap)

- [ ] Integração com backend REST/GraphQL (Node.js + Prisma / NestJS)
- [ ] Autenticação segura (JWT / OAuth2) com persistência de sessão
- [ ] Integração de CEP com API ViaCEP para autopreenchimento de endereço
- [ ] Exportação de prontuários e orçamentos em formato PDF com timbrado
- [ ] Envio automático de lembretes de consulta via WhatsApp / SMS

---

## 📄 Licença

Este projeto é distribuído sob a licença [MIT](LICENSE).
Desenvolvido por **Victor Fernando Silva Machado Evangelista**.
