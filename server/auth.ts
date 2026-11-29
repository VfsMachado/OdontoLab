// ============================================================================
// Autenticação: sessão JWT em cookie httpOnly + proteções básicas
// ============================================================================

import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { Usuario } from '../src/domain/types'
import type { Dados } from '../src/lib/estado'
import { CONFIG, JWT_SECRET } from './config'
import { repo } from './repo'

export const COOKIE = 'odontolab_sessao'

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: Usuario
    /** Lido na autenticação: contém só `usuarios` (o resto vem vazio). */
    dados?: Dados
    /** A senha atual é provisória e precisa ser trocada antes de usar o sistema. */
    senhaProvisoria?: boolean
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

export function abrirSessao(res: Response, usuarioId: number, versao: number) {
  const token = jwt.sign({ v: versao }, JWT_SECRET, {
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
export async function autenticar(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE]
  if (!token) return erro(res, 401, 'NAO_AUTENTICADO', 'Faça login para continuar.')
  let p: Payload
  try {
    p = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as Payload
  } catch {
    fecharSessao(res)
    return erro(res, 401, 'NAO_AUTENTICADO', 'Sua sessão expirou. Entre novamente.')
  }
  const id = Number(p.sub)
  // Só os usuários: a autenticação roda em toda requisição e precisa ser leve.
  const ok = await repo().ler(async (ctx) => {
    const usuario = ctx.dados.usuarios.find((u) => u.id === id)
    const cred = await ctx.credencial(id)
    if (!usuario || !usuario.ativo || !cred || cred.versao !== p.v) return false
    req.usuario = usuario
    req.dados = ctx.dados
    req.senhaProvisoria = cred.deveTrocar
    // Sessão deslizante: renova o cookie a cada 30 min de uso.
    if (Date.now() - p.iat * 1000 > 30 * 60_000) abrirSessao(res, id, cred.versao)
    return true
  }, { colecoes: ['usuarios'] })
  if (!ok) {
    fecharSessao(res)
    return erro(res, 401, 'NAO_AUTENTICADO', 'Sua sessão expirou. Entre novamente.')
  }
  next()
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
// Limite de tentativas de login (guardado no banco: vale entre instâncias)
// ---------------------------------------------------------------------------

const JANELA_MS = 15 * 60_000
const MAX_POR_CONTA = 5
const MAX_POR_IP = 30

export async function loginBloqueado(ip: string, email: string): Promise<boolean> {
  const [c, i] = await Promise.all([repo().falhas(`c:${email}`), repo().falhas(`i:${ip}`)])
  return c >= MAX_POR_CONTA || i >= MAX_POR_IP
}

export async function registrarFalha(ip: string, email: string) {
  await repo().somarFalha(`c:${email}`, JANELA_MS)
  await repo().somarFalha(`i:${ip}`, JANELA_MS)
}

export async function limparFalhas(email: string) {
  await repo().limparFalhas(`c:${email}`)
}
