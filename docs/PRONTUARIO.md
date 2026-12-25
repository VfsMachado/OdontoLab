# Prontuário: regras que não dependem de programação

Este documento responde a uma crítica feita por um projetista sobre sistemas de
clínica: prontuário não pode funcionar como um editor de texto. Quem acessa
precisa ficar registrado, o que foi assinado não pode ser editado e uma correção
nunca sobrescreve o original. O NexusDents segue estas regras desde a v1.4.

## 1. Salvar é assinar

- Evolução clínica, registro de odontograma e documento (prescrição, atestado,
  relatório) ficam travados no momento em que são salvos. Não existe ação de
  editar nem de apagar para nenhum perfil, nem para o administrador.
- O registro mostra o selo "Assinado por Fulano em dd/mm/aaaa às hh:mm".
- A validação do professor é uma co-assinatura: só pode acontecer uma vez e
  nunca é trocada por outra.
- Evolução nova e registro no odontograma só entram com o paciente em
  atendimento (status "Em atendimento"). Depois que o atendimento encerra, o
  que faltou entra como adendo.

## 2. Correção = adendo, nunca sobrescrita

| O que corrigir | Como | O que acontece com o original |
|---|---|---|
| Evolução | Botão **Adendo** (texto + motivo de no mínimo 10 caracteres) | Continua intacto, com o adendo logo abaixo |
| Documento | Botão **Retificar** (novo conteúdo + motivo) | Continua guardado; sai com a marca "RETIFICADO · VER nº" e o novo documento ganha número próprio |
| Odontograma no mesmo atendimento | Novo lançamento com motivo da correção | O lançamento anterior continua no histórico |

Quem pode retificar: o autor do registro ou o professor/admin da especialidade.

## 3. Trilha de quem acessou

- O conteúdo clínico (texto das evoluções, odontograma, conteúdo dos documentos,
  descrição dos anexos) **não viaja** com o estado geral da tela. Ele só sai do
  servidor quando alguém abre a ficha de um paciente (`GET /api/v1/prontuario/:id`).
- Cada abertura grava `prontuario.acesso` na auditoria (uma linha por pessoa e
  paciente a cada 10 minutos). Abrir anexo grava `anexo.acesso`.
- A coordenação vê na aba **Trilha de acesso** da ficha quem abriu, quem
  registrou e quem corrigiu aquele prontuário.
- Recepção não recebe conteúdo clínico em nenhum momento, nem pelo DevTools.

## 4. Três camadas de proteção

1. **Regras** (`src/lib/api.ts`): as ações não oferecem edição nem exclusão;
   correção só por adendo/retificação.
2. **Servidor** (`server/repositorio.ts` → `exigirProntuarioIntacto`): antes de
   gravar, qualquer tentativa de apagar ou reescrever registro clínico desfaz a
   transação inteira.
3. **Banco** (`supabase/schema.sql`): gatilhos no Postgres recusam `UPDATE` e
   `DELETE` em registros clínicos assinados e na tabela de auditoria.

## 5. LGPD

- Paciente nunca é apagado. **Arquivar** (só coordenação, com motivo) tira o
  paciente das listas e cancela os agendamentos futuros. O prontuário fica
  guardado por 20 anos (Lei 13.787/2018), configurável em `POLITICAS`.
- **Baixar dados** gera um arquivo JSON com tudo o que o sistema guarda sobre o
  paciente (direito de acesso e portabilidade). A exportação fica na trilha.
- Editar alergias, observações ou anamnese grava o valor anterior na auditoria.

## O que ainda depende de decisão fora do código

- Assinatura com certificado digital ICP-Brasil (exigida para prontuário 100%
  eletrônico sem papel). Hoje a assinatura é a do login com senha.
- Política de retenção dos anexos no Storage do Supabase (hoje nada é apagado).
- Aviso de privacidade e termo de consentimento assinados pelo paciente na
  primeira consulta: o texto precisa ser revisado pelo jurídico da instituição.
