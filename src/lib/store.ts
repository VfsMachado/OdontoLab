import { useSyncExternalStore } from 'react'
import * as seed from './seed'
import { PERMISSOES } from './constants'
import type { Atendimento, Dentista, Evolucao, Orcamento, Paciente, Parcela, Procedimento, RegistroOdonto, Role } from './types'

// Store mínimo em memória. Quando houver backend, estas fatias viram queries (ex.: TanStack Query).
export interface State {
  pacientes: Paciente[]; dentistas: Dentista[]; procedimentos: Procedimento[]; atendimentos: Atendimento[]
  parcelas: Parcela[]; orcamentos: Orcamento[]; evolucoes: Evolucao[]; registros: RegistroOdonto[]
  odonto: Record<number, Record<number, string>>
  role: Role; toast: string | null
}

let state: State = { ...seed, role: 'ADM', toast: null }
const subs = new Set<() => void>()

export const getState = () => state
export function setState(fn: (s: State) => Partial<State>) {
  state = { ...state, ...fn(state) }
  subs.forEach((f) => f())
}
// O seletor deve devolver referências já existentes do estado (nunca objetos novos).
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => { subs.add(cb); return () => { subs.delete(cb) } },
    () => sel(state),
  )
}

let timer: ReturnType<typeof setTimeout>
export function toast(msg: string) {
  setState(() => ({ toast: msg }))
  clearTimeout(timer)
  timer = setTimeout(() => setState(() => ({ toast: null })), 3200)
}

export function useCan() {
  const role = useStore((s) => s.role)
  return (perm: string) => PERMISSOES[role].includes(perm)
}
