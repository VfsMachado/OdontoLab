import type { Condicao, Face, TipoAnexo, TipoDocumento } from '../domain/types'

const dois = (n: number) => String(n).padStart(2, '0')

/** Fuso da clínica. Datas e horários do sistema são sempre registrados nele. */
export const FUSO = 'America/Bahia'

const formatador = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Partes da data/hora no fuso da clínica — independe do fuso do servidor (a Vercel roda em UTC). */
function noFuso(d: Date) {
  const p: Record<string, string> = {}
  for (const x of formatador.formatToParts(d)) p[x.type] = x.value
  return p
}

/** Data `AAAA-MM-DD` no fuso da clínica. */
export function dataISO(d: Date = new Date()): string {
  const p = noFuso(d)
  return `${p.year}-${p.month}-${p.day}`
}

/** Timestamp `AAAA-MM-DDTHH:mm` no fuso da clínica. */
export function agoraISO(d: Date = new Date()): string {
  const p = noFuso(d)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** Soma dias a uma data `AAAA-MM-DD` (aritmética de calendário, sem fuso). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, d + dias))
  return `${t.getUTCFullYear()}-${dois(t.getUTCMonth() + 1)}-${dois(t.getUTCDate())}`
}

/** Diferença em dias entre duas datas `AAAA-MM-DD`. */
export function diasEntre(de: string, ate: string): number {
  const u = (s: string) => {
    const [a, m, d] = s.split('-').map(Number)
    return Date.UTC(a, m - 1, d)
  }
  return Math.round((u(ate) - u(de)) / 86_400_000)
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
  higido: ['Hígido', '#b8c0cc'],
  carie: ['Cárie', '#e8364e'],
  restauracao: ['Restauração', '#1f56ff'],
  ausente: ['Ausente', '#5d667a'],
  canal: ['Canal', '#d9861a'],
  coroa: ['Coroa', '#7b5ce0'],
  implante: ['Implante', '#12a071'],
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
