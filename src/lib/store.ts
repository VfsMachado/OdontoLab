import { useSyncExternalStore } from 'react'
import * as seed from './seed'
import { PERMISSOES } from './constants'
import type { Atendimento, Dentista, Evolucao, Orcamento, Paciente, Parcela, Procedimento, RegistroOdonto, Role, Theme } from './types'

export interface State {
  pacientes: Paciente[]
  dentistas: Dentista[]
  procedimentos: Procedimento[]
  atendimentos: Atendimento[]
  parcelas: Parcela[]
  orcamentos: Orcamento[]
  evolucoes: Evolucao[]
  registros: RegistroOdonto[]
  odonto: Record<number, Record<number, string>>
  role: Role
  toast: string | null
  theme: Theme
}

const getInitialTheme = (): Theme => {
  const saved = localStorage.getItem('odontolab_theme')
  if (saved === 'light' || saved === 'dark') return saved
  return 'dark' // Sistema escuro por padrão
}

const initialTheme = getInitialTheme()
document.documentElement.setAttribute('data-theme', initialTheme)

let state: State = {
  ...seed,
  role: 'ADM',
  toast: null,
  theme: initialTheme,
}

const subs = new Set<() => void>()

export const getState = () => state

export function setState(fn: (s: State) => Partial<State>) {
  state = { ...state, ...fn(state) }
  subs.forEach((f) => f())
}

export function setTheme(theme: Theme) {
  localStorage.setItem('odontolab_theme', theme)
  document.documentElement.setAttribute('data-theme', theme)
  setState(() => ({ theme }))
}

export function toggleTheme() {
  const next = state.theme === 'dark' ? 'light' : 'dark'
  setTheme(next)
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => {
        subs.delete(cb)
      }
    },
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
