// ============================================================================
// Autenticação: sessão JWT em cookie httpOnly + proteções básicas
// ============================================================================

import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { Usuario } from '../src/domain/types'
import { getState } from '../src/lib/estado'
import { credencialDe } from './banco'
import { CONFIG, JWT_SECRET } from './config'

export const COOKIE = 'odontolab_sessao'

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: Usuario
    /** A senha atual é provisória e precisa ser trocada antes de usar o sistema. */
    senhaProvisoria?: boolean
    tokenEmitidoEm?: number
  }
}

interface Payload {
  sub: string
  /** Versão da credencial: muda quando a senha muda → sessões antigas caem. */
  v: number
  iat: number
}

export function erro(res: Response, status: number, codigo: string, mensagem: string, extra?: object) {
  res.status(status).json({ erro: { codigo, mensagem }, ...extra })
}

export function abrirSessao(res: Response, usuarioId: number) {
  const c = credencialDe(usuarioId)
  const token = jwt.sign({ v: c?.versao ?? 0 }, JWT_SECRET, {
    subject: String(usuarioId),
    expiresIn: `${CONFIG.sessaoHoras}h`,
    algorithm: 'HS256',
  })
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: CONFIG.cookieSeguro,
    maxAge: CONFIG.sessaoHoras * 3_600_000,
    path: '/',
  })
}

export function fecharSessao(res: Response) {
  res.clearCookie(COOKIE, { path: '/', httpOnly: true, sameSite: 'strict', secure: CONFIG.cookieSeguro })
}

/** Lê o cookie e confere: token válido, senha não trocada desde então, usuário ativo. */
export function autenticar(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE]
  if (!token) return erro(res, 401, 'NAO_AUTENTICADO', 'Faça login para continuar.')
  try {
    const p = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as Payload
    const id = Number(p.sub)
    const usuario = getState().usuarios.find((u) => u.id === id)
    const cred = credencialDe(id)
    if (!usuario || !usuario.ativo || !cred || cred.versao !== p.v) throw new Error('sessão inválida')
    req.usuario = usuario
    req.senhaProvisoria = cred.deveTrocar
    req.tokenEmitidoEm = p.iat * 1000
    // Sessão deslizante: renova o cookie a cada 30 min de uso.
    if (Date.now() - req.tokenEmitidoEm > 30 * 60_000) abrirSessao(res, id)
    next()
  } catch {
    fecharSessao(res)
    erro(res, 401, 'NAO_AUTENTICADO', 'Sua sessão expirou. Entre novamente.')
  }
}

/** Bloqueia o uso do sistema enquanto a senha for provisória. */
export function exigirSenhaDefinitiva(req: Request, res: Response, next: NextFunction) {
  if (req.senhaProvisoria) return erro(res, 403, 'SENHA_PROVISORIA', 'Troque sua senha provisória para continuar.')
  next()
}

/**
 * Proteção CSRF: toda escrita precisa do cabeçalho `X-OdontoLab`, que um site
 * de terceiros não consegue enviar sem CORS (e o servidor não libera CORS).
 */
export function exigirCabecalho(req: Request, res: Response, next: NextFunction) {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.get('x-odontolab') !== '1')
    return erro(res, 403, 'NAO_AUTORIZADO', 'Requisição recusada.')
  next()
}

// ---------------------------------------------------------------------------
// Limite de tentativas de login (memória do processo)
// ---------------------------------------------------------------------------

const JANELA_MS = 15 * 60_000
const MAX_POR_CONTA = 5
const MAX_POR_IP = 30
const tentativas = new Map<string, { n: number; ate: number }>()

function contar(chave: string): number {
  const agora = Date.now()
  const t = tentativas.get(chave)
  if (!t || t.ate < agora) return 0
  return t.n
}

function somar(chave: string) {
  const agora = Date.now()
  const t = tentativas.get(chave)
  if (!t || t.ate < agora) tentativas.set(chave, { n: 1, ate: agora + JANELA_MS })
  else t.n++
}

export function loginBloqueado(ip: string, email: string): boolean {
  return contar(`c:${email}`) >= MAX_POR_CONTA || contar(`i:${ip}`) >= MAX_POR_IP
}

export function registrarFalha(ip: string, email: string) {
  somar(`c:${email}`)
  somar(`i:${ip}`)
}

export function limparFalhas(email: string) {
  tentativas.delete(`c:${email}`)
}
