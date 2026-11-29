import type { Condicao, Face, TipoAnexo, TipoDocumento } from '../domain/types'

/**
 * Data fixa da demonstração — todos os dados de exemplo giram em torno dela.
 * Quando houver backend, trocar por `new Date()` (ou remover).
 */
export const HOJE = '2026-11-28'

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
