export type Status = 'AG' | 'FI' | 'EM' | 'CO' | 'CA' | 'FA'
export type Role = 'ADM' | 'REC' | 'DEN'
export type Theme = 'dark' | 'light'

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
}

export interface Dentista {
  id: number
  nome: string
  cro: string
  especialidades: string[]
  vinculo: string
  horarios: string
}

export interface Procedimento {
  nome: string
  codigo: string
  especialidade: string
  valor: number
  duracaoMin: number
}

export interface Atendimento {
  id: number
  pacienteId: number
  dentistaId: number
  hora: string
  data?: string
  duracao?: number
  status: Status
  procedimentos: string[]
}

export interface Parcela {
  id: number
  pacienteId: number
  descricao: string
  numero: number
  total: number
  valor: number
  vencimento: string
  pago: boolean
}

export type StatusOrcamento = 'Pendente' | 'Aprovado' | 'Recusado'

export interface Orcamento {
  id: number
  pacienteId: number
  itens: string[]
  valor: number
  status: StatusOrcamento
}

export interface Evolucao {
  pacienteId: number
  data: string
  dentista: string
  texto: string
}

export interface RegistroOdonto {
  pacienteId: number
  dente: number
  condicao: string
  anterior?: string
  face?: string
  dentista?: string
  data: string
}
