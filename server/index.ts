// ============================================================================
// Servidor do OdontoLab — Node.js + Express
// ----------------------------------------------------------------------------
//   npm run dev    → API (3333) + Vite (5173) com proxy
//   npm start      → API + front compilado (dist/) na mesma porta
// ============================================================================

import cookieParser from 'cookie-parser'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import multer from 'multer'
import { dentroDoEscopo, pode } from '../src/domain/perfis'
import { POLITICAS } from '../src/domain/politicas'
import { auditar, SENHA_MIN, anexarArquivo } from '../src/lib/api'
import { getState, setState } from '../src/lib/estado'
import { dadosVisiveis } from '../src/lib/visibilidade'
import type { Usuario } from '../src/domain/types'
import {
  abrirSessao,
  autenticar,
  erro,
  exigirCabecalho,
  exigirSenhaDefinitiva,
  fecharSessao,
  limparFalhas,
  loginBloqueado,
  registrarFalha,
} from './auth'
import {
  carregarBanco,
  conferirSenha,
  credencialDe,
  definirSenha,
  invalidarSessoes,
  modoBanco,
  salvarBanco,
} from './banco'
import { CONFIG, DIR_ANEXOS } from './config'
import { dadosAtuais, ehAcao, executarAcao, executarComo, iniciarEstado } from './motor'

iniciarEstado(carregarBanco().dados)

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 'loopback')

app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
  })
  next()
})
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

const api = express.Router()
api.use(exigirCabecalho)
api.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

const publico = (u: Usuario) => u
const estadoPara = (u: Usuario) => dadosVisiveis(u, dadosAtuais())

function persistirSe(alterou: boolean) {
  if (alterou) salvarBanco(dadosAtuais())
}

function registrar(usuarioId: number, acao: string, detalhe?: string) {
  const r = executarComo(usuarioId, () => auditar(acao, 'usuario', usuarioId, detalhe))
  persistirSe(r.alterou)
}

// ---------------------------------------------------------------------------
// Sessão
// ---------------------------------------------------------------------------

api.get('/saude', (_req, res) => {
  res.json({ ok: true })
})

/** A tela de login mostra as contas de teste só no modo demonstração. */
api.get('/auth/config', (_req, res) => {
  const demo = modoBanco() === 'demo'
  res.json({
    demo,
    senhaDemo: demo ? CONFIG.senhaDemo : undefined,
    contas: demo
      ? getState()
          .usuarios.filter((u) => u.ativo)
          .map((u) => ({ nome: u.nome, email: u.email, perfil: u.perfil }))
      : [],
  })
})

api.post('/auth/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const senha = String(req.body?.senha ?? '')
  const ip = req.ip ?? '?'

  if (!email || !senha) return erro(res, 422, 'VALIDACAO', 'Informe e-mail e senha.')
  if (loginBloqueado(ip, email))
    return erro(res, 429, 'MUITAS_TENTATIVAS', 'Muitas tentativas. Aguarde 15 minutos e tente novamente.')

  const usuario = getState().usuarios.find((u) => u.email.toLowerCase() === email)
  const ok = conferirSenha(usuario?.id, senha)

  if (!ok || !usuario) {
    registrarFalha(ip, email)
    if (usuario) registrar(usuario.id, 'auth.falha', `Senha incorreta (IP ${ip})`)
    return erro(res, 401, 'CREDENCIAIS', 'E-mail ou senha incorretos.')
  }
  if (!usuario.ativo) return erro(res, 403, 'USUARIO_INATIVO', 'Usuário desativado. Procure a coordenação.')

  limparFalhas(email)
  abrirSessao(res, usuario.id)
  registrar(usuario.id, 'auth.login', `IP ${ip}`)
  const provisoria = !!credencialDe(usuario.id)?.deveTrocar
  res.json({
    usuario: publico(usuario),
    senhaProvisoria: provisoria,
    estado: provisoria ? null : estadoPara(usuario),
  })
})

api.post('/auth/logout', autenticar, (req, res) => {
  registrar(req.usuario!.id, 'auth.logout')
  fecharSessao(res)
  res.json({ ok: true })
})

api.get('/auth/me', autenticar, (req, res) => {
  res.json({
    usuario: publico(req.usuario!),
    senhaProvisoria: !!req.senhaProvisoria,
    estado: req.senhaProvisoria ? null : estadoPara(req.usuario!),
  })
})

api.post('/auth/senha', autenticar, (req, res) => {
  const u = req.usuario!
  const atual = String(req.body?.atual ?? '')
  const nova = String(req.body?.nova ?? '')
  const ip = req.ip ?? '?'

  if (loginBloqueado(ip, u.email))
    return erro(res, 429, 'MUITAS_TENTATIVAS', 'Muitas tentativas. Aguarde 15 minutos e tente novamente.')
  if (!conferirSenha(u.id, atual)) {
    registrarFalha(ip, u.email)
    return erro(res, 422, 'VALIDACAO', 'Senha atual incorreta.')
  }
  if (nova.length < SENHA_MIN) return erro(res, 422, 'VALIDACAO', `A nova senha precisa de ao menos ${SENHA_MIN} caracteres.`)
  if (nova === atual) return erro(res, 422, 'VALIDACAO', 'A nova senha deve ser diferente da atual.')

  definirSenha(u.id, nova, false)
  registrar(u.id, 'auth.senha', 'Senha alterada pelo próprio usuário')
  abrirSessao(res, u.id) // a versão mudou: emite um token novo só para esta sessão
  res.json({ usuario: publico(u), senhaProvisoria: false, estado: estadoPara(u) })
})

// ---------------------------------------------------------------------------
// Dados e ações (exigem login com senha definitiva)
// ---------------------------------------------------------------------------

api.get('/estado', autenticar, exigirSenhaDefinitiva, (req, res) => {
  res.json({ estado: estadoPara(req.usuario!) })
})

api.post('/acoes/:nome', autenticar, exigirSenhaDefinitiva, (req, res) => {
  const nome = req.params.nome as string
  const args = req.body?.args
  if (!ehAcao(nome)) return erro(res, 404, 'NAO_ENCONTRADO', 'Ação inexistente.')
  if (!Array.isArray(args) || args.length > 6) return erro(res, 422, 'VALIDACAO', 'Parâmetros inválidos.')

  const ator = req.usuario!
  const r = executarAcao(ator.id, nome, args)

  // Efeitos que só o servidor faz (senhas nunca entram no estado compartilhado).
  if (r.ok && nome === 'criarUsuario') {
    const email = String((args[0] as Record<string, unknown>).email).trim().toLowerCase()
    const novo = getState().usuarios.find((u) => u.email.toLowerCase() === email)
    if (novo) definirSenha(novo.id, String((args[0] as Record<string, unknown>).senha), true)
  }
  if (r.ok && nome === 'alternarAtivoUsuario') invalidarSessoes(Number(args[0]))
  if (r.ok && nome === 'redefinirSenha') {
    definirSenha(Number(args[0]), String(args[1]), true)
  }
  persistirSe(r.alterou)

  const corpo = { mensagem: r.mensagem, resultado: r.resultado, estado: estadoPara(ator) }
  if (!r.ok) return erro(res, 422, 'REGRA', r.mensagem ?? 'Ação não permitida.', corpo)
  res.json({ ok: true, ...corpo })
})

// ---------------------------------------------------------------------------
// Anexos — arquivo salvo em disco pelo id; leitura só com login + escopo
// ---------------------------------------------------------------------------

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: POLITICAS.anexos.limiteMb * 1024 * 1024, files: 1 },
})

const arquivoDoAnexo = (id: number) => resolve(DIR_ANEXOS, `${id}.bin`)

api.post('/anexos', autenticar, exigirSenhaDefinitiva, upload.single('arquivo'), (req, res) => {
  const ator = req.usuario!
  const f = req.file
  if (!f) return erro(res, 422, 'VALIDACAO', 'Selecione um arquivo.')
  let dados: Record<string, unknown>
  try {
    dados = JSON.parse(String(req.body?.dados ?? '{}'))
  } catch {
    return erro(res, 422, 'VALIDACAO', 'Dados do anexo inválidos.')
  }
  // Navegadores enviam o nome em UTF-8; o multer o lê como latin1.
  const nome = Buffer.from(f.originalname, 'latin1').toString('utf8').slice(0, 200)

  const antes = new Set(getState().anexos.map((a) => a.id))
  const r = executarComo(ator.id, () =>
    anexarArquivo({
      pacienteId: Number(dados.pacienteId),
      atendimentoId: dados.atendimentoId == null ? undefined : Number(dados.atendimentoId),
      tipo: dados.tipo as never,
      descricao: typeof dados.descricao === 'string' ? dados.descricao.slice(0, 300) : undefined,
      file: { name: nome, size: f.size, type: f.mimetype },
    }),
  )
  if (!r.ok) return erro(res, 422, 'REGRA', r.mensagem ?? 'Anexo recusado.', { estado: estadoPara(ator) })

  const novo = getState().anexos.find((a) => !antes.has(a.id))!
  writeFileSync(arquivoDoAnexo(novo.id), f.buffer)
  setState((s) => ({
    anexos: s.anexos.map((a) => (a.id === novo.id ? { ...a, url: `api/v1/anexos/${novo.id}/arquivo` } : a)),
  }))
  salvarBanco(dadosAtuais())
  res.json({ ok: true, mensagem: r.mensagem, estado: estadoPara(ator) })
})

/** Evita encher a auditoria: um registro por usuário/anexo a cada 10 min. */
const ultimoAcesso = new Map<string, number>()

api.get('/anexos/:id/arquivo', autenticar, exigirSenhaDefinitiva, (req, res) => {
  const ator = req.usuario!
  const id = Number(req.params.id)
  const visivel = dadosVisiveis(ator, dadosAtuais()).anexos.find((a) => a.id === id)
  if (!visivel || !pode(ator, 'anexo.ver') || !dentroDoEscopo(ator, visivel.especialidadeId))
    return erro(res, 404, 'NAO_ENCONTRADO', 'Anexo não encontrado.')
  const arq = arquivoDoAnexo(id)
  if (!existsSync(arq)) return erro(res, 404, 'NAO_ENCONTRADO', 'Arquivo não está no servidor.')

  const chave = `${ator.id}:${id}`
  if (Date.now() - (ultimoAcesso.get(chave) ?? 0) > 10 * 60_000) {
    ultimoAcesso.set(chave, Date.now())
    const r = executarComo(ator.id, () => auditar('anexo.acesso', 'anexo', id, visivel.nome))
    persistirSe(r.alterou)
  }

  const mime = POLITICAS.anexos.aceitos.includes(visivel.mime) ? visivel.mime : 'application/octet-stream'
  res.set({
    'Content-Type': mime,
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(visivel.nome)}`,
    'Cache-Control': 'private, max-age=300',
  })
  res.send(readFileSync(arq))
})

app.use('/api/v1', api)
app.use('/api', (_req, res) => erro(res, 404, 'NAO_ENCONTRADO', 'Rota inexistente.'))

// ---------------------------------------------------------------------------
// Front compilado (npm run build) — mesma origem, sem CORS
// ---------------------------------------------------------------------------

if (existsSync(resolve(CONFIG.dirFront, 'index.html'))) {
  app.use(express.static(CONFIG.dirFront, { index: 'index.html' }))
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next()
    res.sendFile(resolve(CONFIG.dirFront, 'index.html'))
  })
}

app.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (e instanceof multer.MulterError && e.code === 'LIMIT_FILE_SIZE')
    return erro(res, 413, 'VALIDACAO', `Arquivo acima de ${POLITICAS.anexos.limiteMb} MB.`)
  if (e instanceof SyntaxError) return erro(res, 400, 'VALIDACAO', 'JSON inválido.')
  console.error(e)
  erro(res, 500, 'ERRO_INTERNO', 'Erro inesperado no servidor.')
})

app.listen(CONFIG.porta, CONFIG.host, () => {
  const front = existsSync(resolve(CONFIG.dirFront, 'index.html'))
  console.log(`OdontoLab API em http://${CONFIG.host === '0.0.0.0' ? 'localhost' : CONFIG.host}:${CONFIG.porta}/api/v1`)
  if (front) console.log(`Sistema em      http://localhost:${CONFIG.porta}`)
  console.log(`Dados em        ${CONFIG.dirDados}`)
})
