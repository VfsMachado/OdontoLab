// ============================================================================
// Ponte React ↔ estado. O estado em si vive em `estado.ts` (puro, usado também
// pelo servidor); aqui ficam só os hooks e o tema, que dependem do navegador.
// ============================================================================

import { useSyncExternalStore } from 'react'
import { escopoDe, pode } from '../domain/perfis'
import type { Acao } from '../domain/perfis'
import type { Escopo, Theme, Usuario } from '../domain'
import { assinar, getState, setState, usuarioAtual } from './estado'
import type { State } from './estado'

export { getState, setState, toast, usuarioAtual } from './estado'
export type { State } from './estado'

// ---------------------------------------------------------------------------
// Tema
// ---------------------------------------------------------------------------

const getInitialTheme = (): Theme => {
  const saved = localStorage.getItem('odontolab_theme')
  if (saved === 'light' || saved === 'dark') return saved
  return 'light' // Claro por padrão (consultório, luz do dia)
}

export function setTheme(theme: Theme) {
  localStorage.setItem('odontolab_theme', theme)
  document.documentElement.setAttribute('data-theme', theme)
  setState(() => ({ theme }))
}

export function toggleTheme() {
  setTheme(getState().theme === 'dark' ? 'light' : 'dark')
}

setTheme(getInitialTheme())

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(assinar, () => sel(getState()))
}

export function useUsuario(): Usuario {
  return useStore(usuarioAtual)
}

/** `pode('clinica.ver')` — hook reativo ao perfil logado. */
export function usePode(): (acao: Acao) => boolean {
  const usuario = useUsuario()
  return (acao: Acao) => pode(usuario, acao)
}

export function useEscopo(): Escopo {
  const usuario = useUsuario()
  return escopoDe(usuario)
}

export function useEspecialidades() {
  return useStore((s) => s.especialidades)
}

export function nomeEspecialidade(s: State, id: number): string {
  return s.especialidades.find((e) => e.id === id)?.nome ?? '—'
}

export function siglaEspecialidade(s: State, id: number): string {
  return s.especialidades.find((e) => e.id === id)?.sigla ?? '—'
}
