import type { Condicao, Face, TipoAnexo, TipoDocumento } from '../domain/types'

const dois = (n: number) => String(n).padStart(2, '0')

/** Data local `AAAA-MM-DD` (hora da clínica). */
export function dataISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`
}

/** Timestamp local `AAAA-MM-DDTHH:mm`. */
export function agoraISO(d: Date = new Date()): string {
  return `${dataISO(d)}T${dois(d.getHours())}:${dois(d.getMinutes())}`
}

/** Soma dias a uma data `AAAA-MM-DD`. */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number)
  return dataISO(new Date(a, m - 1, d + dias))
}

/**
 * Hoje (data real). Lido uma vez no carregamento da tela; o servidor usa
 * `dataISO()`/`agoraISO()` diretamente para nunca ficar com a data velha.
 */
export const HOJE = dataISO()

/** Data em torno da qual o seed de demonstração foi escrito (o servidor desloca para hoje). */
export const DATA_BASE_SEED = '2026-11-28'

/** Condição → [rótulo, cor] (cores são preocupação da UI, não do domínio). */
export const CONDICOES: Record<Condicao, [string, string]> = {
  higido: ['Hígido', '#9aa9ab'],
  carie: ['Cárie', '#e5484d'],
  restauracao: ['Restauração', '#3b82f6'],
  ausente: ['Ausente', '#6b7280'],
  canal: ['Canal', '#f59e0b'],
  coroa: ['Coroa', '#a855f7'],
  implante: ['Implante', '#10b981'],
}

export const FACES: Face[] = [
  'Dente inteiro',
  'Oclusal',
  'Mesial',
  'Distal',
  'Vestibular',
  'Lingual/Palatina',
]

export const TIPO_ANEXO_LABEL: Record<TipoAnexo, string> = {
  TOMOGRAFIA: 'Tomografia',
  RADIOGRAFIA: 'Radiografia',
  FOTO: 'Foto clínica',
  DOCUMENTO: 'Documento',
}

export const TIPO_DOCUMENTO_LABEL: Record<TipoDocumento, string> = {
  PRESCRICAO: 'Prescrição',
  ATESTADO: 'Atestado',
  RELATORIO: 'Relatório clínico',
}

export const TIPO_DOCUMENTO_PREFIXO: Record<TipoDocumento, string> = {
  PRESCRICAO: 'PRESC',
  ATESTADO: 'ATEST',
  RELATORIO: 'RELAT',
}

/** Rótulo curto de status para a coluna do Kanban. */
export const STATUS_BORDA: Record<string, string> = {
  AG: '#0d9488',
  FI: '#d97706',
  EM: '#2563eb',
  CO: '#059669',
  CA: '#e11d48',
  FA: '#64748b',
}
