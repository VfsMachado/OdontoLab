// ============================================================================
// Estado puro da aplicação (sem React, sem DOM)
// ----------------------------------------------------------------------------
// Compartilhado entre o navegador (via hooks em `store.ts`) e o servidor
// (`server/`), que executa as MESMAS ações de `api.ts` como autoridade final.
// ============================================================================

import type {
  Anexo,
  Atendimento,
  Documento,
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
} from '../domain/types'

/** Coleções de negócio — o que é persistido no servidor. */
export interface Dados {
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
}

export const CHAVES_DADOS: (keyof Dados)[] = [
  'usuarios',
  'especialidades',
  'pacientes',
  'procedimentos',
  'atendimentos',
  'evolucoes',
  'registros',
  'anexos',
  'documentos',
  'orcamentos',
  'parcelas',
  'auditoria',
]

/** Etapa da autenticação na tela (o servidor não usa). */
export type FaseSessao = 'carregando' | 'login' | 'trocar-senha' | 'pronto'

export interface State extends Dados {
  /** Usuário autenticado (null = ninguém logado). */
  sessao: { usuarioId: number } | null
  fase: FaseSessao
  /** Aviso exibido na tela de login (ex.: sessão expirada). */
  aviso: string | null
  theme: Theme
  toast: string | null
  /** Prontuário aberto na tela (o conteúdo clínico só chega sob demanda). */
  prontuario: { pacienteId: number; carregando: boolean } | null
}

export const dadosVazios = (): Dados => ({
  usuarios: [],
  especialidades: [],
  pacientes: [],
  procedimentos: [],
  atendimentos: [],
  evolucoes: [],
  registros: [],
  anexos: [],
  documentos: [],
  orcamentos: [],
  parcelas: [],
  auditoria: [],
})

let state: State = {
  ...dadosVazios(),
  sessao: null,
  fase: 'carregando',
  aviso: null,
  theme: 'light',
  toast: null,
  prontuario: null,
}

const subs = new Set<() => void>()

export const getState = () => state

export function setState(fn: (s: State) => Partial<State>) {
  state = { ...state, ...fn(state) }
  subs.forEach((f) => f())
}

/** Troca o estado inteiro (usado para desfazer uma ação que falhou no meio). */
export function substituirEstado(novo: State) {
  state = novo
  subs.forEach((f) => f())
}

export function assinar(cb: () => void) {
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}

export function extrairDados(s: State = state): Dados {
  const d = {} as Dados
  for (const k of CHAVES_DADOS) (d as unknown as Record<string, unknown>)[k] = s[k]
  return d
}

// ---------------------------------------------------------------------------
// Sessão
// ---------------------------------------------------------------------------

/**
 * Usuário "ninguém": inativo, então `pode()` nega tudo. Evita que um fallback
 * acidental conceda acesso (antes caía no primeiro usuário = admin).
 */
export const VISITANTE: Usuario = {
  id: 0,
  nome: 'Visitante',
  email: '',
  perfil: 'RECEPCAO',
  ativo: false,
  especialidadeIds: [],
  criadoEm: '',
}

export function usuarioAtual(s: State = state): Usuario {
  if (!s.sessao) return VISITANTE
  return s.usuarios.find((u) => u.id === s.sessao!.usuarioId) ?? VISITANTE
}

// ---------------------------------------------------------------------------
// Toast (no servidor vira a mensagem de resposta da ação)
// ---------------------------------------------------------------------------

type ToastSink = (msg: string) => void

let timer: ReturnType<typeof setTimeout>
const toastPadrao: ToastSink = (msg) => {
  setState(() => ({ toast: msg }))
  clearTimeout(timer)
  timer = setTimeout(() => setState(() => ({ toast: null })), 3200)
}

let sink: ToastSink = toastPadrao

export function toast(msg: string) {
  sink(msg)
}

/** Redireciona os toasts (o servidor captura a mensagem da ação). */
export function definirToast(fn: ToastSink | null) {
  sink = fn ?? toastPadrao
}
