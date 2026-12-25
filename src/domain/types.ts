// ============================================================================
// Modelo de domínio do NexusDents — clínica-escola de Odontologia
// ----------------------------------------------------------------------------
// Camada PURA: sem React, sem I/O, sem estado. É o contrato que o front-end e o
// futuro backend (REST/Prisma/Supabase) devem compartilhar.
// Datas: `AAAA-MM-DD`. Timestamps: `AAAA-MM-DDTHH:mm` (hora local da clínica).
// ============================================================================

export type Perfil = 'ADMIN' | 'RECEPCAO' | 'ALUNO' | 'PROFESSOR'
export type Theme = 'dark' | 'light'

/** Ciclo de vida do atendimento: Agendado → Fila → Em atendimento → Concluído. */
export type StatusAtendimento = 'AG' | 'FI' | 'EM' | 'CO' | 'CA' | 'FA'

export type Condicao =
  | 'higido'
  | 'carie'
  | 'restauracao'
  | 'ausente'
  | 'canal'
  | 'coroa'
  | 'implante'

export type Face =
  | 'Dente inteiro'
  | 'Oclusal'
  | 'Mesial'
  | 'Distal'
  | 'Vestibular'
  | 'Lingual/Palatina'

export type TipoAnexo = 'TOMOGRAFIA' | 'RADIOGRAFIA' | 'FOTO' | 'DOCUMENTO'
export type TipoDocumento = 'PRESCRICAO' | 'ATESTADO' | 'RELATORIO'
export type StatusOrcamento = 'Pendente' | 'Aprovado' | 'Recusado'

// ---------------------------------------------------------------------------
// Identidade e acesso
// ---------------------------------------------------------------------------

export interface Especialidade {
  id: number
  nome: string
  sigla: string
  ativa: boolean
}

export interface Usuario {
  id: number
  nome: string
  email: string
  perfil: Perfil
  ativo: boolean
  /** CRO do aluno/professor. Recepção e admin não possuem. */
  cro?: string
  /** Matrícula acadêmica (somente aluno). */
  matricula?: string
  /** N:N — o aluno pode ter mais de uma especialidade se o admin liberar. */
  especialidadeIds: number[]
  /** Professor supervisor responsável (somente aluno). */
  supervisorId?: number | null
  telefone?: string
  criadoEm: string
}

// ---------------------------------------------------------------------------
// Paciente (pertence ao curso, não a uma especialidade)
// ---------------------------------------------------------------------------

export interface Anamnese {
  hipertenso?: boolean
  diabetico?: boolean
  fumante?: boolean
  gestante?: boolean
  cardiopata?: boolean
  anticoagulante?: boolean
  hemorragia?: boolean
}

export interface Paciente {
  id: number
  nome: string
  cpf: string
  rg?: string
  sexo?: string
  nascimento: string
  telefone: string
  whatsapp?: string
  cep?: string
  endereco: string
  alergias: string
  observacoes: string
  responsavel?: string
  anamnese?: Anamnese
  criadoEm: string
  criadoPorId: number
  ativo: boolean
}

// ---------------------------------------------------------------------------
// Agenda e atendimento
// ---------------------------------------------------------------------------

export interface Atendimento {
  id: number
  pacienteId: number
  /** Toda linha de atendimento carrega a especialidade — base do filtro de escopo. */
  especialidadeId: number
  /** Definido quando o aluno puxa da fila (ou quando a recepção agenda um retorno). */
  alunoId?: number
  /** Professor responsável no momento da abertura do atendimento. */
  supervisorId?: number
  data: string
  hora: string
  duracaoMin: number
  status: StatusAtendimento
  procedimentos: string[]
  criadoPorId: number
  criadoEm: string
  iniciadoEm?: string
  concluidoEm?: string
  /** Validação do professor sobre a conclusão do aluno. */
  validadoPorId?: number
  validadoEm?: string
  observacoes?: string
  motivoCancelamento?: string
  /** Atendimento concluído do qual este é o retorno. */
  retornoDeId?: number
}

// ---------------------------------------------------------------------------
// Prontuário clínico
// ---------------------------------------------------------------------------

export interface Evolucao {
  id: number
  pacienteId: number
  atendimentoId?: number
  especialidadeId: number
  autorId: number
  texto: string
  /** Momento da assinatura eletrônica do autor. Depois disso o texto nunca muda. */
  criadoEm: string
  /** Co-assinatura do professor supervisor (só uma vez, nunca sobrescrita). */
  validadoPorId?: number
  validadoEm?: string
  /**
   * Adendo de retificação: aponta para a evolução ORIGINAL, que continua
   * intacta. Correção nunca sobrescreve; sempre acrescenta.
   */
  adendoDeId?: number
  /** Motivo obrigatório do adendo. */
  motivo?: string
}

export interface RegistroOdonto {
  id: number
  pacienteId: number
  atendimentoId?: number
  especialidadeId: number
  dente: number
  face: Face
  condicao: Condicao
  /** Condição anterior na mesma face/dente — auditoria clínica. */
  anterior?: Condicao
  /** Por que a condição mudou dentro do mesmo atendimento (correção de lançamento). */
  motivo?: string
  autorId: number
  criadoEm: string
}

// ---------------------------------------------------------------------------
// Anexos e documentos clínicos
// ---------------------------------------------------------------------------

export interface Anexo {
  id: number
  pacienteId: number
  atendimentoId?: number
  /** Anexo também é escopado por especialidade (LGPD + isolamento clínico). */
  especialidadeId: number
  tipo: TipoAnexo
  nome: string
  mime: string
  tamanhoBytes: number
  /**
   * MVP em memória: object URL (`blob:`).
   * Produção: bucket PRIVADO + signed URL de curta duração (nunca URL pública).
   */
  url: string
  enviadoPorId: number
  enviadoEm: string
  descricao?: string
  /** V2 — dente/região a que o anexo se refere. */
  dente?: number
}

export interface Documento {
  id: number
  /** Numeração sequencial legível: PRESC-2026-0001, ATEST-2026-0001… */
  numero: string
  pacienteId: number
  atendimentoId?: number
  especialidadeId: number
  tipo: TipoDocumento
  titulo: string
  conteudo: string
  emitidoPorId: number
  emitidoEm: string
  validadoPorId?: number
  validadoEm?: string
  /** Documento que este corrige. O original fica guardado como foi emitido. */
  retificaId?: number
  motivo?: string
}

// ---------------------------------------------------------------------------
// Catálogo e financeiro
// ---------------------------------------------------------------------------

export interface Procedimento {
  id: number
  nome: string
  codigo: string
  especialidadeId: number
  valor: number
  duracaoMin: number
  ativo: boolean
}

export interface Orcamento {
  id: number
  pacienteId: number
  especialidadeId?: number
  itens: string[]
  valor: number
  status: StatusOrcamento
  criadoPorId: number
  criadoEm: string
}

export interface Parcela {
  id: number
  pacienteId: number
  orcamentoId?: number
  descricao: string
  numero: number
  total: number
  valor: number
  vencimento: string
  pago: boolean
  pagoEm?: string
}

// ---------------------------------------------------------------------------
// Auditoria (LGPD / clínica-escola: quem viu e quem alterou o quê)
// ---------------------------------------------------------------------------

export interface EventoAuditoria {
  id: number
  em: string
  usuarioId: number
  acao: string
  entidade: string
  entidadeId: number | string
  detalhe?: string
}
