import { useSyncExternalStore } from 'react'
import { pode } from '../domain/perfis'
import type { Acao } from '../domain/perfis'
import type {
  Anexo,
  Atendimento,
  Documento,
  Escopo,
  Especialidade,
  Evolucao,
  EventoAuditoria,
  Orcamento,
  Paciente,
  Parcela,
  Procedimento,
  RegistroOdonto,
  Theme,
  Usuario,
} from '../domain'
import { escopoDe } from '../domain/perfis'
import * as seed from './seed'

export interface State {
  usuarios: Usuario[]
  especialidades: Especialidade[]
  pacientes: Paciente[]
  procedimentos: Procedimento[]
  atendimentos: Atendimento[]
  evolucoes: Evolucao[]
  registros: RegistroOdonto[]
  anexos: Anexo[]
  documentos: Documento[]
  orcamentos: Orcamento[]
  parcelas: Parcela[]
  auditoria: EventoAuditoria[]
  /** Sessão mínima de demonstração: quem está logado. */
  sessao: { usuarioId: number }
  theme: Theme
  toast: string | null
}

const getInitialTheme = (): Theme => {
  const saved = localStorage.getItem('odontolab_theme')
  if (saved === 'light' || saved === 'dark') return saved
  return 'dark' // Sistema escuro por padrão
}

const initialTheme = getInitialTheme()
document.documentElement.setAttribute('data-theme', initialTheme)

/** Usuário inicial da demo: a coordenação (visão completa). */
const USUARIO_INICIAL = 1

let state: State = {
  usuarios: seed.usuarios,
  especialidades: seed.especialidades,
  pacientes: seed.pacientes,
  procedimentos: seed.procedimentos,
  atendimentos: seed.atendimentos,
  evolucoes: seed.evolucoes,
  registros: seed.registros,
  anexos: seed.anexos,
  documentos: seed.documentos,
  orcamentos: seed.orcamentos,
  parcelas: seed.parcelas,
  auditoria: seed.auditoria,
  sessao: { usuarioId: USUARIO_INICIAL },
  theme: initialTheme,
  toast: null,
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
  setTheme(state.theme === 'dark' ? 'light' : 'dark')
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

// ---------------------------------------------------------------------------
// Sessão
// ---------------------------------------------------------------------------

export function usuarioAtual(s: State = state): Usuario {
  return s.usuarios.find((u) => u.id === s.sessao.usuarioId) ?? s.usuarios[0]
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

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

let timer: ReturnType<typeof setTimeout>
export function toast(msg: string) {
  setState(() => ({ toast: msg }))
  clearTimeout(timer)
  timer = setTimeout(() => setState(() => ({ toast: null })), 3200)
}
