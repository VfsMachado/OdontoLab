// ============================================================================
// Cliente HTTP do OdontoLab
// ----------------------------------------------------------------------------
// - Sessão: cookie httpOnly definido pelo servidor (o JS nunca vê o token).
// - Ações: a tela aplica a regra localmente (resposta instantânea) e envia ao
//   servidor, que executa a MESMA regra como autoridade. A resposta traz o
//   estado oficial — se o servidor recusar, a tela volta ao que ele diz.
// - Requisições de escrita saem em fila, na ordem em que o usuário agiu.
// ============================================================================

import type { EventoAuditoria, Usuario } from '../domain/types'
import { CHAVES_DADOS, dadosVazios, getState, setState, toast } from './estado'
import type { Dados } from './estado'

const BASE = 'api/v1'

export class ErroApi extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensagem: string,
    public corpo?: Record<string, unknown>,
  ) {
    super(mensagem)
  }
}

async function req<T>(metodo: 'GET' | 'POST', rota: string, corpo?: unknown): Promise<T> {
  const ehForm = corpo instanceof FormData
  let r: Response
  try {
    r = await fetch(`${BASE}/${rota}`, {
      method: metodo,
      credentials: 'same-origin',
      headers: {
        'X-OdontoLab': '1',
        ...(corpo !== undefined && !ehForm ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo === undefined ? undefined : ehForm ? corpo : JSON.stringify(corpo),
    })
  } catch {
    throw new ErroApi(0, 'SEM_CONEXAO', 'Sem conexão com o servidor.')
  }
  const json = (await r.json().catch(() => ({}))) as Record<string, unknown>
  if (!r.ok) {
    const e = (json.erro ?? {}) as { codigo?: string; mensagem?: string }
    throw new ErroApi(r.status, e.codigo ?? 'ERRO', e.mensagem ?? `Erro ${r.status}`, json)
  }
  return json as T
}

// ---------------------------------------------------------------------------
// Estado vindo do servidor
// ---------------------------------------------------------------------------

/** Versão dos dados que a tela tem; o servidor responde "igual" se nada mudou. */
let versaoLocal: number | null = null

function aplicarDados(d: Dados | null | undefined, versao?: number) {
  if (versao !== undefined) versaoLocal = versao
  if (!d) return
  const novo: Partial<Dados> = {}
  for (const k of CHAVES_DADOS) (novo as Record<string, unknown>)[k] = d[k] ?? []
  setState(() => novo)
}

interface RespostaSessao {
  usuario: Usuario
  senhaProvisoria: boolean
  estado: Dados | null
  versao?: number
}

function aplicarSessao(r: RespostaSessao) {
  versaoLocal = r.estado ? (r.versao ?? null) : null
  setState(() => ({
    ...(r.estado ?? { ...dadosVazios(), usuarios: [r.usuario] }),
    sessao: { usuarioId: r.usuario.id },
    fase: r.senhaProvisoria ? 'trocar-senha' : 'pronto',
    aviso: null,
  }))
}

function encerrarLocal(aviso: string | null) {
  pendentes = 0
  versaoLocal = null
  setState(() => ({ ...dadosVazios(), sessao: null, fase: 'login', aviso }))
}

/** 401 em qualquer chamada = sessão caiu (expirou, senha trocada, usuário desativado). */
function tratarErro(e: unknown) {
  if (e instanceof ErroApi && e.status === 401) {
    encerrarLocal('Sua sessão expirou. Entre novamente.')
    return
  }
  if (e instanceof ErroApi && e.codigo === 'SENHA_PROVISORIA') {
    setState(() => ({ fase: 'trocar-senha' }))
    return
  }
  toast(e instanceof Error ? e.message : 'Erro inesperado.')
}

// ---------------------------------------------------------------------------
// Sessão
// ---------------------------------------------------------------------------

export interface ConfigLogin {
  demo: boolean
  senhaDemo?: string
  contas: { nome: string; email: string; perfil: Usuario['perfil'] }[]
}

export const buscarConfigLogin = () => req<ConfigLogin>('GET', 'auth/config')

export async function carregarSessao() {
  try {
    aplicarSessao(await req<RespostaSessao>('GET', 'auth/me'))
  } catch (e) {
    const semServidor = e instanceof ErroApi && e.status === 0
    encerrarLocal(semServidor ? 'Servidor indisponível. Verifique se a API está rodando (npm run dev).' : null)
  }
}

/** Devolve a mensagem de erro (ou null em caso de sucesso). */
export async function entrar(email: string, senha: string): Promise<string | null> {
  try {
    aplicarSessao(await req<RespostaSessao>('POST', 'auth/login', { email, senha }))
    return null
  } catch (e) {
    return e instanceof Error ? e.message : 'Não foi possível entrar.'
  }
}

export async function sair() {
  try {
    await req('POST', 'auth/logout', {})
  } catch {
    /* mesmo sem servidor, limpa a tela */
  }
  encerrarLocal(null)
}

export async function trocarSenha(atual: string, nova: string): Promise<string | null> {
  try {
    aplicarSessao(await req<RespostaSessao>('POST', 'auth/senha', { atual, nova }))
    toast('Senha alterada com sucesso.')
    return null
  } catch (e) {
    if (e instanceof ErroApi && e.status === 401) {
      tratarErro(e)
      return null
    }
    return e instanceof Error ? e.message : 'Não foi possível alterar a senha.'
  }
}

// ---------------------------------------------------------------------------
// Ações (fila serializada)
// ---------------------------------------------------------------------------

let fila: Promise<void> = Promise.resolve()
let pendentes = 0

interface RespostaAcao {
  mensagem?: string
  estado?: Dados
  versao?: number
}

function enfileirar(enviar: () => Promise<RespostaAcao>) {
  pendentes++
  fila = fila.then(async () => {
    try {
      const r = await enviar()
      pendentes = Math.max(0, pendentes - 1)
      // Só sobrescreve quando não há outra ação a caminho (senão "piscaria").
      if (pendentes === 0) aplicarDados(r.estado, r.versao)
      else versaoLocal = null // outra ação a caminho: força recarregar na próxima checagem
    } catch (e) {
      pendentes = Math.max(0, pendentes - 1)
      if (e instanceof ErroApi && e.corpo?.estado) {
        // Servidor recusou: mostra o motivo e volta ao estado oficial.
        aplicarDados(e.corpo.estado as Dados, e.corpo.versao as number | undefined)
        toast(e.message)
        return
      }
      tratarErro(e)
      if (e instanceof ErroApi && e.codigo === 'ENVIO') void sincronizar()
      if (e instanceof ErroApi && e.status === 0) {
        toast('Sem conexão com o servidor — a última alteração não foi salva.')
        void sincronizar()
      }
    }
  })
}

export function enviarAcao(nome: string, args: unknown[]) {
  enfileirar(() => req<RespostaAcao>('POST', `acoes/${nome}`, { args }))
}

/**
 * Anexo em 3 passos: o servidor registra e devolve uma URL de envio; o
 * navegador manda o arquivo direto para o Storage (sem passar pela função
 * serverless); o servidor confirma que o arquivo chegou.
 */
export function enviarAnexo(arquivo: File, dados: Record<string, unknown>) {
  enfileirar(async () => {
    const prep = await req<{ anexoId: number; envio: string }>('POST', 'anexos/preparar', {
      dados,
      arquivo: { name: arquivo.name, size: arquivo.size, type: arquivo.type },
    })
    const mesmoServidor = prep.envio.startsWith('api/')
    const fd = new FormData()
    fd.append('cacheControl', '3600')
    // Mesmo formato do cliente oficial do Supabase (campo sem nome); localmente, "arquivo".
    fd.append(mesmoServidor ? 'arquivo' : '', arquivo)
    let enviado = false
    try {
      const r = await fetch(prep.envio, {
        method: 'PUT',
        body: fd,
        credentials: mesmoServidor ? 'same-origin' : 'omit',
        headers: mesmoServidor ? { 'X-OdontoLab': '1' } : {},
      })
      enviado = r.ok
    } catch {
      enviado = false
    }
    if (!enviado) {
      await req('POST', `anexos/${prep.anexoId}/descartar`, {}).catch(() => undefined)
      throw new ErroApi(422, 'ENVIO', 'Não foi possível enviar o arquivo. Tente novamente.', {})
    }
    return req<RespostaAcao>('POST', `anexos/${prep.anexoId}/confirmar`, {})
  })
}

// ---------------------------------------------------------------------------
// Atualização periódica (ex.: a recepção faz check-in e o aluno vê a fila)
// ---------------------------------------------------------------------------

export async function sincronizar() {
  if (getState().fase !== 'pronto' || pendentes > 0) return
  try {
    const q = versaoLocal === null ? '' : `?versao=${versaoLocal}`
    const r = await req<{ estado?: Dados; versao: number; igual?: boolean }>('GET', `estado${q}`)
    if (r.igual) return
    if (pendentes === 0 && getState().fase === 'pronto') aplicarDados(r.estado, r.versao)
  } catch (e) {
    if (e instanceof ErroApi && (e.status === 401 || e.codigo === 'SENHA_PROVISORIA')) tratarErro(e)
  }
}

let intervalo: ReturnType<typeof setInterval> | undefined
export function iniciarSincronizacao(segundos = 8) {
  if (intervalo) return
  intervalo = setInterval(() => {
    if (document.visibilityState === 'visible') void sincronizar()
  }, segundos * 1000)
  window.addEventListener('focus', () => void sincronizar())
}

// ---------------------------------------------------------------------------
// Auditoria (paginada, fora do estado)
// ---------------------------------------------------------------------------

export async function buscarAuditoria(antesDe?: number, limite = 100): Promise<EventoAuditoria[]> {
  const q = new URLSearchParams({ limite: String(limite) })
  if (antesDe !== undefined) q.set('antesDe', String(antesDe))
  const r = await req<{ eventos: EventoAuditoria[] }>('GET', `auditoria?${q}`)
  return r.eventos
}
