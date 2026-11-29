import type { Role, Status } from './types'

// Data fixa da demonstração (os dados de exemplo giram em torno dela). Troque por new Date() com a API real.
export const HOJE = '2026-11-28'

export const STATUS_LABEL: Record<Status, string> = {
  AG: 'Agendado', FI: 'Fila de espera', EM: 'Em atendimento', CO: 'Concluído', CA: 'Cancelado', FA: 'Faltou',
}
export const TRANSICOES: Record<Status, Status[]> = {
  AG: ['FI', 'FA', 'CA'], FI: ['EM', 'FA', 'CA'], EM: ['CO', 'FI'], CO: [], CA: [], FA: [],
}
export const PROXIMO: Partial<Record<Status, [Status, string]>> = {
  AG: ['FI', 'Check-in'], FI: ['EM', 'Chamar'], EM: ['CO', 'Concluir'],
}
export const COLUNAS: Status[] = ['AG', 'FI', 'EM', 'CO']

export const CONDICOES: Record<string, [string, string]> = {
  higido: ['Hígido', '#9aa9ab'], carie: ['Cárie', '#e5484d'], restauracao: ['Restauração', '#3b82f6'],
  ausente: ['Ausente', '#6b7280'], canal: ['Canal', '#f59e0b'], coroa: ['Coroa', '#a855f7'], implante: ['Implante', '#10b981'],
}
export const FACES = ['Dente inteiro', 'Oclusal', 'Mesial', 'Distal', 'Vestibular', 'Lingual/Palatina']

// clin = prontuário clínico, fin = financeiro, ed = criar/editar cadastros
export const PERMISSOES: Record<Role, string[]> = {
  ADM: ['clin', 'fin', 'ed'], REC: ['fin', 'ed'], DEN: ['clin'],
}
export const ROLE_LABEL: Record<Role, string> = { ADM: 'Administrador', REC: 'Recepção', DEN: 'Dentista' }
