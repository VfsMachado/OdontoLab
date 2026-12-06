// ============================================================================
// Motor de ações no servidor
// ----------------------------------------------------------------------------
// Executa as MESMAS funções de `src/lib/api.ts` que o navegador usa, mas aqui
// o ator vem do token (nunca do cliente) e o resultado é o que vale.
// As ações são síncronas: uma por vez, sem risco de duas se misturarem.
// ============================================================================

import * as acoes from '../src/lib/api'
import {
  CHAVES_DADOS,
  definirToast,
  extrairDados,
  getState,
  setState,
  substituirEstado,
} from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'

/** Lista branca: só estas funções podem ser chamadas pela rota de ações. */
export const ACOES = {
  moverStatus: acoes.moverStatus,
  validarAtendimento: acoes.validarAtendimento,
  criarAtendimento: acoes.criarAtendimento,
  editarAtendimento: acoes.editarAtendimento,
  criarPaciente: acoes.criarPaciente,
  editarPaciente: acoes.editarPaciente,
  arquivarPaciente: acoes.arquivarPaciente,
  reativarPaciente: acoes.reativarPaciente,
  editarUsuario: acoes.editarUsuario,
  registrarProcedimento: acoes.registrarProcedimento,
  removerProcedimento: acoes.removerProcedimento,
  criarUsuario: acoes.criarUsuario,
  alternarAtivoUsuario: acoes.alternarAtivoUsuario,
  redefinirSenha: acoes.redefinirSenha,
  criarEspecialidade: acoes.criarEspecialidade,
  alternarEspecialidadeAtiva: acoes.alternarEspecialidadeAtiva,
  criarProcedimento: acoes.criarProcedimento,
  registrarCondicao: acoes.registrarCondicao,
  salvarEvolucao: acoes.salvarEvolucao,
  validarEvolucao: acoes.validarEvolucao,
  retificarEvolucao: acoes.retificarEvolucao,
  emitirDocumento: acoes.emitirDocumento,
  validarDocumento: acoes.validarDocumento,
  retificarDocumento: acoes.retificarDocumento,
  criarOrcamento: acoes.criarOrcamento,
  decidirOrcamento: acoes.decidirOrcamento,
  pagarParcela: acoes.pagarParcela,
} as const

export type NomeAcao = keyof typeof ACOES

export const ehAcao = (nome: string): nome is NomeAcao => Object.hasOwn(ACOES, nome)

export function iniciarEstado(dados: Dados) {
  substituirEstado({ ...dados, sessao: null, fase: 'pronto', aviso: null, theme: 'light', toast: null, prontuario: null })
}

export interface Execucao<T> {
  ok: boolean
  resultado?: T
  mensagem?: string
  /** Alguma coleção mudou? (então precisa gravar) */
  alterou: boolean
}

/**
 * Roda `fn` com `usuarioId` como usuário logado. Se a função lançar erro, o
 * estado volta exatamente ao que era antes (nada pela metade).
 */
export function executarComo<T>(usuarioId: number, fn: () => T): Execucao<T> {
  const antes = getState()
  const mensagens: string[] = []
  definirToast((m) => mensagens.push(m))
  setState(() => ({ sessao: { usuarioId } }))
  try {
    const resultado = fn()
    const depois = getState()
    const alterou = CHAVES_DADOS.some((k) => antes[k] !== depois[k])
    const ok = resultado !== false && resultado !== null
    return { ok, resultado, mensagem: mensagens.at(-1), alterou }
  } catch (e) {
    substituirEstado(antes)
    console.error('[acao] erro inesperado', e)
    return { ok: false, mensagem: 'Dados inválidos para esta ação.', alterou: false }
  } finally {
    setState(() => ({ sessao: null }))
    definirToast(null)
  }
}

export function executarAcao(usuarioId: number, nome: NomeAcao, args: unknown[]) {
  const fn = ACOES[nome] as (...a: unknown[]) => unknown
  return executarComo(usuarioId, () => fn(...args))
}

export const dadosAtuais = () => extrairDados(getState())

/**
 * Carrega `dados`, executa `fn` como `usuarioId` e devolve o resultado e os
 * dados depois da ação — tudo SÍNCRONO, então requisições simultâneas no
 * mesmo processo nunca enxergam o estado uma da outra.
 */
export function rodar<T>(dados: Dados, usuarioId: number, fn: () => T): Execucao<T> & { depois: Dados } {
  iniciarEstado(dados)
  const exec = executarComo(usuarioId, fn)
  return { ...exec, depois: dadosAtuais() }
}

export function rodarAcao(dados: Dados, usuarioId: number, nome: NomeAcao, args: unknown[]) {
  const fn = ACOES[nome] as (...a: unknown[]) => unknown
  return rodar(dados, usuarioId, () => fn(...args))
}
