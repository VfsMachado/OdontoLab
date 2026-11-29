import { HOJE } from './constants'

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const fmtData = (s: string) => s.split('-').reverse().join('/')
export const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

export function idade(nascimento: string) {
  const a = new Date(HOJE), b = new Date(nascimento)
  let i = a.getFullYear() - b.getFullYear()
  if (a < new Date(a.getFullYear(), b.getMonth(), b.getDate())) i--
  return i
}
export function statusParcela(p: { pago: boolean; vencimento: string }): [string, 'ok' | 'bad' | 'warn'] {
  return p.pago ? ['Pago', 'ok'] : p.vencimento < HOJE ? ['Atrasado', 'bad'] : ['Pendente', 'warn']
}
