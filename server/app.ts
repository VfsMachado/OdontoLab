// ============================================================================
// API do OdontoLab (Express) — sem estado entre requisições, pronta para
// rodar como função serverless na Vercel ou como servidor comum (index.ts).
// ============================================================================

import bcrypt from 'bcryptjs'
import cookieParser from 'cookie-parser'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { randomBytes } from 'node:crypto'
import { dentroDoEscopo, pode } from '../src/domain/perfis'
import type { Acao } from '../src/domain/perfis'
import { POLITICAS } from '../src/domain/politicas'
import type { Usuario } from '../src/domain/types'
import { SENHA_MIN, anexarArquivo, auditar } from '../src/lib/api'
import type { Dados } from '../src/lib/estado'
import { dadosVisiveis, prontuarioDoPaciente } from '../src/lib/visibilidade'
import { armazenamento, chaveDoAnexo, validarTokenEnvioLocal } from './armazenamento'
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
import { CONFIG, NA_VERCEL } from './config'
import { ehAcao, rodar, rodarAcao } from './motor'
import type { NomeAcao } from './motor'
import { repo } from './repo'
import type { Contexto, Credencial } from './repositorio'
import { CUSTO_BCRYPT } from './semente'

const HASH_FALSO = bcrypt.hashSync(randomBytes(12).toString('hex'), CUSTO_BCRYPT)

const visivel = (u: Usuario, d: Dados) => dadosVisiveis(u, d)

/** Ações que exigem permissão específica além da regra de negócio (resposta 403). */
const PERMISSAO_EXIGIDA: Partial<Record<NomeAcao, Acao>> = {
  validarAtendimento: 'clinica.validar',
  validarEvolucao: 'clinica.validar',
  validarDocumento: 'documento.validar',
}
const MSG_SO_PROFESSOR = 'Somente o professor supervisor (ou o administrador) pode validar.'

/** Dados completos (menos auditoria) — só quando a tela realmente precisa. */
const dadosCompletos = () => repo().ler((ctx) => ctx.dados)

/** Grava um evento de auditoria dentro de uma transação já aberta. */
async function auditarEm(ctx: Contexto, usuarioId: number, acao: string, entidade: string, id: number, detalhe?: string) {
  const r = rodar(ctx.dados, usuarioId, () => auditar(acao, entidade, id, detalhe))
  if (r.alterou) await ctx.salvar(r.depois)
  return r.depois
}

function novaCredencial(usuarioId: number, senha: string, deveTrocar: boolean, anterior?: Credencial): Credencial {
  return {
    usuarioId,
    hash: bcrypt.hashSync(senha, CUSTO_BCRYPT),
    versao: (anterior?.versao ?? 0) + 1,
    deveTrocar,
    atualizadoEm: new Date().toISOString(),
  }
}

export function criarApp() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', NA_VERCEL ? true : 'loopback')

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

  // -------------------------------------------------------------------------
  // Sessão
  // -------------------------------------------------------------------------

  api.get('/saude', async (_req, res) => {
    res.json({ ok: true, banco: repo().nome === 'PostgreSQL' ? 'postgres' : 'arquivo' })
  })

  /** A tela de login mostra as contas de teste só no modo demonstração. */
  api.get('/auth/config', async (_req, res) => {
    const demo = (await repo().modo()) === 'demo'
    const contas = demo
      ? await repo().ler(
          (ctx) => ctx.dados.usuarios.filter((u) => u.ativo).map((u) => ({ nome: u.nome, email: u.email, perfil: u.perfil })),
          { colecoes: ['usuarios'] },
        )
      : []
    res.json({ demo, senhaDemo: demo ? CONFIG.senhaDemo : undefined, contas })
  })

  api.post('/auth/login', async (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase()
    const senha = String(req.body?.senha ?? '')
    const ip = req.ip ?? '?'

    if (!email || !senha) return erro(res, 422, 'VALIDACAO', 'Informe e-mail e senha.')
    if (await loginBloqueado(ip, email))
      return erro(res, 429, 'MUITAS_TENTATIVAS', 'Muitas tentativas. Aguarde 15 minutos e tente novamente.')

    const r = await repo().transacao(async (ctx) => {
      const usuario = ctx.dados.usuarios.find((u) => u.email.toLowerCase() === email)
      const cred = usuario ? await ctx.credencial(usuario.id) : undefined
      const confere = bcrypt.compareSync(senha, cred?.hash ?? HASH_FALSO) && !!cred
      if (!usuario || !cred || !confere) {
        if (usuario) await auditarEm(ctx, usuario.id, 'auth.falha', 'usuario', usuario.id, `Senha incorreta (IP ${ip})`)
        return { tipo: 'falha' as const }
      }
      if (!usuario.ativo) return { tipo: 'inativo' as const }
      const depois = await auditarEm(ctx, usuario.id, 'auth.login', 'usuario', usuario.id, `IP ${ip}`)
      return { tipo: 'ok' as const, usuario, cred, depois }
    })

    if (r.tipo === 'falha') {
      await registrarFalha(ip, email)
      return erro(res, 401, 'CREDENCIAIS', 'E-mail ou senha incorretos.')
    }
    if (r.tipo === 'inativo') return erro(res, 403, 'USUARIO_INATIVO', 'Usuário desativado. Procure a coordenação.')

    await limparFalhas(email)
    abrirSessao(res, r.usuario.id, r.cred.versao)
    res.json({
      usuario: r.usuario,
      senhaProvisoria: r.cred.deveTrocar,
      estado: r.cred.deveTrocar ? null : visivel(r.usuario, r.depois),
      versao: await repo().versao(),
    })
  })

  api.post('/auth/logout', autenticar, async (req, res) => {
    const u = req.usuario!
    await repo().transacao((ctx) => auditarEm(ctx, u.id, 'auth.logout', 'usuario', u.id))
    fecharSessao(res)
    res.json({ ok: true })
  })

  api.get('/auth/me', autenticar, async (req, res) => {
    const versao = await repo().versao()
    res.json({
      usuario: req.usuario,
      senhaProvisoria: !!req.senhaProvisoria,
      estado: req.senhaProvisoria ? null : visivel(req.usuario!, await dadosCompletos()),
      versao,
    })
  })

  api.post('/auth/senha', autenticar, async (req, res) => {
    const u = req.usuario!
    const atual = String(req.body?.atual ?? '')
    const nova = String(req.body?.nova ?? '')
    const ip = req.ip ?? '?'

    if (await loginBloqueado(ip, u.email))
      return erro(res, 429, 'MUITAS_TENTATIVAS', 'Muitas tentativas. Aguarde 15 minutos e tente novamente.')
    if (nova.length < SENHA_MIN)
      return erro(res, 422, 'VALIDACAO', `A nova senha precisa de ao menos ${SENHA_MIN} caracteres.`)
    if (nova === atual) return erro(res, 422, 'VALIDACAO', 'A nova senha deve ser diferente da atual.')

    const r = await repo().transacao(async (ctx) => {
      const cred = await ctx.credencial(u.id)
      if (!cred || !bcrypt.compareSync(atual, cred.hash)) return null
      const nc = novaCredencial(u.id, nova, false, cred)
      await ctx.salvarCredencial(nc)
      const depois = await auditarEm(ctx, u.id, 'auth.senha', 'usuario', u.id, 'Senha alterada pelo próprio usuário')
      return { nc, depois }
    })
    if (!r) {
      await registrarFalha(ip, u.email)
      return erro(res, 422, 'VALIDACAO', 'Senha atual incorreta.')
    }
    abrirSessao(res, u.id, r.nc.versao) // a versão mudou: token novo só para esta sessão
    res.json({ usuario: u, senhaProvisoria: false, estado: visivel(u, r.depois), versao: await repo().versao() })
  })

  // -------------------------------------------------------------------------
  // Dados e ações (exigem login com senha definitiva)
  // -------------------------------------------------------------------------

  /**
   * A tela chama a cada poucos segundos com `?versao=N`. Se nada mudou desde N,
   * a resposta é minúscula (`igual: true`) e o banco nem é lido por inteiro.
   */
  api.get('/estado', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const versao = await repo().versao()
    if (req.query.versao !== undefined && Number(req.query.versao) === versao)
      return res.json({ igual: true, versao })
    res.json({ estado: visivel(req.usuario!, await dadosCompletos()), versao })
  })

  /** Trilha de auditoria, paginada (mais recente primeiro). */
  api.get('/auditoria', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    if (!pode(req.usuario!, 'auditoria.ver')) return erro(res, 403, 'NAO_AUTORIZADO', 'Sem acesso à auditoria.')
    const antesDe = req.query.antesDe ? Number(req.query.antesDe) : undefined
    const limite = Number(req.query.limite) || 100
    res.json({ eventos: await repo().auditoria({ antesDe, limite }) })
  })

  // -------------------------------------------------------------------------
  // Prontuário sob demanda: o conteúdo clínico de um paciente só sai do
  // servidor por aqui, e cada abertura entra na trilha de auditoria.
  // -------------------------------------------------------------------------

  /** Uma linha por usuário/paciente a cada 10 min (por instância), sem perder o rastro. */
  const ultimaAbertura = new Map<string, number>()

  api.get('/prontuario/:pacienteId', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const ator = req.usuario!
    const pacienteId = Number(req.params.pacienteId)
    if (!Number.isInteger(pacienteId)) return erro(res, 422, 'VALIDACAO', 'Paciente inválido.')
    const pront = prontuarioDoPaciente(ator, await dadosCompletos(), pacienteId)
    if (!pront) return erro(res, 404, 'NAO_ENCONTRADO', 'Prontuário não encontrado.')

    const chave = `${ator.id}:${pacienteId}`
    if (Date.now() - (ultimaAbertura.get(chave) ?? 0) > 10 * 60_000) {
      ultimaAbertura.set(chave, Date.now())
      const motivo = String(req.query.motivo ?? '').slice(0, 80)
      await repo().transacao((ctx) =>
        auditarEm(ctx, ator.id, 'prontuario.acesso', 'paciente', pacienteId, motivo || undefined),
      )
    }
    res.json({ prontuario: pront })
  })

  /** Quem abriu e quem alterou este prontuário (gestão). */
  api.get('/prontuario/:pacienteId/trilha', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const ator = req.usuario!
    if (!pode(ator, 'auditoria.ver')) return erro(res, 403, 'NAO_AUTORIZADO', 'Sem acesso à trilha.')
    const pacienteId = Number(req.params.pacienteId)
    const eventos = await repo().auditoria({ entidade: 'paciente', entidadeId: pacienteId, limite: 200 })
    res.json({ eventos })
  })

  /**
   * LGPD — direito de acesso/portabilidade: tudo o que o sistema guarda sobre
   * o paciente, num arquivo. Só a coordenação exporta, e fica na trilha.
   */
  api.get('/pacientes/:id/exportar', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const ator = req.usuario!
    if (!pode(ator, 'paciente.exportar')) return erro(res, 403, 'NAO_AUTORIZADO', 'Somente a coordenação exporta dados.')
    const id = Number(req.params.id)
    const d = await dadosCompletos()
    const paciente = d.pacientes.find((p) => p.id === id)
    if (!paciente) return erro(res, 404, 'NAO_ENCONTRADO', 'Paciente não encontrado.')
    const doPaciente = <T extends { pacienteId: number }>(x: T) => x.pacienteId === id
    const nome = (uid?: number) => d.usuarios.find((u) => u.id === uid)?.nome
    await repo().transacao((ctx) => auditarEm(ctx, ator.id, 'paciente.exportar', 'paciente', id))
    const arquivo = {
      geradoEm: new Date().toISOString(),
      geradoPor: ator.nome,
      aviso: `Prontuário guardado por no mínimo ${POLITICAS.retencaoProntuarioAnos} anos (Lei 13.787/2018). Registros assinados não são alterados: correções aparecem como adendos.`,
      paciente,
      atendimentos: d.atendimentos.filter(doPaciente).map((a) => ({ ...a, aluno: nome(a.alunoId), supervisor: nome(a.supervisorId) })),
      evolucoes: d.evolucoes.filter(doPaciente).map((e) => ({ ...e, autor: nome(e.autorId), validadoPor: nome(e.validadoPorId) })),
      odontograma: d.registros.filter(doPaciente),
      documentos: d.documentos.filter(doPaciente),
      anexos: d.anexos.filter(doPaciente).map(({ url: _u, ...a }) => a),
      orcamentos: d.orcamentos.filter(doPaciente),
      parcelas: d.parcelas.filter(doPaciente),
    }
    res.set('Content-Disposition', `attachment; filename="paciente-${id}-dados.json"`)
    res.json(arquivo)
  })

  api.post('/acoes/:nome', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const nome = req.params.nome as string
    const args = req.body?.args
    if (!ehAcao(nome)) return erro(res, 404, 'NAO_ENCONTRADO', 'Ação inexistente.')
    if (!Array.isArray(args) || args.length > 6) return erro(res, 422, 'VALIDACAO', 'Parâmetros inválidos.')
    const ator = req.usuario!
    // Validação clínica: só quem tem a permissão (professor supervisor ou admin).
    // Recusa com 403 antes de rodar a regra (que também bloqueia, como 2ª barreira).
    const exigida = PERMISSAO_EXIGIDA[nome]
    const proibido = !!exigida && !pode(ator, exigida)

    const r = await repo().transacao(async (ctx) => {
      if (proibido)
        return { ok: false, alterou: false, mensagem: MSG_SO_PROFESSOR, resultado: undefined as unknown, depois: ctx.dados }
      const x = rodarAcao(ctx.dados, ator.id, nome, args)
      if (!x.ok) return x
      if (x.alterou) await ctx.salvar(x.depois)

      // Efeitos que só o servidor faz (senhas nunca entram nos dados compartilhados).
      const v = args[0] as Record<string, unknown>
      if (nome === 'criarUsuario') {
        const email = String(v.email).trim().toLowerCase()
        const novo = x.depois.usuarios.find((u) => u.email.toLowerCase() === email)
        if (novo) await ctx.salvarCredencial(novaCredencial(novo.id, String(v.senha), true, await ctx.credencial(novo.id)))
      }
      if (nome === 'redefinirSenha') {
        const id = Number(args[0])
        await ctx.salvarCredencial(novaCredencial(id, String(args[1]), true, await ctx.credencial(id)))
      }
      if (nome === 'alternarAtivoUsuario') {
        // Desativar (ou reativar) derruba as sessões abertas desse usuário.
        const c = await ctx.credencial(Number(args[0]))
        if (c) await ctx.salvarCredencial({ ...c, versao: c.versao + 1 })
      }
      return x
    })

    const corpo = {
      mensagem: r.mensagem,
      resultado: r.resultado,
      estado: visivel(ator, r.depois),
      versao: await repo().versao(),
    }
    if (proibido) return erro(res, 403, 'NAO_AUTORIZADO', MSG_SO_PROFESSOR, corpo)
    if (!r.ok) return erro(res, 422, 'REGRA', r.mensagem ?? 'Ação não permitida.', corpo)
    res.json({ ok: true, ...corpo })
  })

  // -------------------------------------------------------------------------
  // Anexos: (1) preparar → registro + URL de envio; (2) navegador envia o
  // arquivo direto ao Storage; (3) confirmar. Leitura com escopo + auditoria.
  // -------------------------------------------------------------------------

  api.post('/anexos/preparar', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const ator = req.usuario!
    const d = (req.body?.dados ?? {}) as Record<string, unknown>
    const f = (req.body?.arquivo ?? {}) as Record<string, unknown>
    const arquivo = {
      name: String(f.name ?? '').slice(0, 200),
      size: Number(f.size) || 0,
      type: String(f.type ?? ''),
    }
    if (!arquivo.name || arquivo.size <= 0) return erro(res, 422, 'VALIDACAO', 'Selecione um arquivo.')

    const r = await repo().transacao(async (ctx) => {
      const antes = new Set(ctx.dados.anexos.map((a) => a.id))
      const x = rodar(ctx.dados, ator.id, () =>
        anexarArquivo({
          pacienteId: Number(d.pacienteId),
          atendimentoId: d.atendimentoId == null ? undefined : Number(d.atendimentoId),
          tipo: d.tipo as never,
          descricao: typeof d.descricao === 'string' ? d.descricao.slice(0, 300) : undefined,
          file: arquivo,
        }),
      )
      if (!x.ok) return { x }
      await ctx.salvar(x.depois)
      return { x, id: x.depois.anexos.find((a) => !antes.has(a.id))!.id }
    })
    if (!r.id) return erro(res, 422, 'REGRA', r.x.mensagem ?? 'Anexo recusado.', { estado: visivel(ator, r.x.depois) })

    const destino = await armazenamento().urlEnvio(chaveDoAnexo(r.id))
    res.json({ ok: true, anexoId: r.id, envio: destino.url })
  })

  api.post('/anexos/:id/confirmar', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const ator = req.usuario!
    const id = Number(req.params.id)
    if (!(await armazenamento().existe(chaveDoAnexo(id))))
      return erro(res, 422, 'VALIDACAO', 'O arquivo não chegou ao servidor. Tente enviar novamente.')
    const depois = await repo().transacao(async (ctx) => {
      const a = ctx.dados.anexos.find((x) => x.id === id && x.enviadoPorId === ator.id)
      if (!a) return null
      const novos = {
        ...ctx.dados,
        anexos: ctx.dados.anexos.map((x) => (x.id === id ? { ...x, url: `api/v1/anexos/${id}/arquivo` } : x)),
      }
      await ctx.salvar(novos)
      return novos
    })
    if (!depois) return erro(res, 404, 'NAO_ENCONTRADO', 'Anexo não encontrado.')
    res.json({ ok: true, mensagem: 'Anexo enviado.', estado: visivel(ator, depois), versao: await repo().versao() })
  })

  /** Envio falhou: remove o registro que ficou sem arquivo (só quem criou). */
  api.post('/anexos/:id/descartar', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const ator = req.usuario!
    const id = Number(req.params.id)
    const depois = await repo().transacao(async (ctx) => {
      const a = ctx.dados.anexos.find((x) => x.id === id && x.enviadoPorId === ator.id && !x.url)
      if (!a) return ctx.dados
      const novos = { ...ctx.dados, anexos: ctx.dados.anexos.filter((x) => x.id !== id) }
      await ctx.salvar(novos)
      return novos
    })
    res.json({ ok: true, estado: visivel(ator, depois), versao: await repo().versao() })
  })

  /** Destino do envio quando os anexos ficam na pasta local (desenvolvimento). */
  const uploadLocal = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: POLITICAS.anexos.limiteMb * 1024 * 1024, files: 1 },
  })
  api.put('/anexos/envio-local', autenticar, uploadLocal.any(), (req, res) => {
    const st = armazenamento()
    const chave = validarTokenEnvioLocal(String(req.query.token ?? ''))
    const f = (req.files as Express.Multer.File[] | undefined)?.[0]
    if (!chave || !st.gravarLocal) return erro(res, 403, 'NAO_AUTORIZADO', 'Envio expirado.')
    if (!f) return erro(res, 422, 'VALIDACAO', 'Arquivo ausente.')
    st.gravarLocal(chave, f.buffer)
    res.json({ ok: true })
  })

  /** Evita encher a auditoria: um registro por usuário/anexo a cada 10 min (por instância). */
  const ultimoAcesso = new Map<string, number>()

  api.get('/anexos/:id/arquivo', autenticar, exigirSenhaDefinitiva, async (req, res) => {
    const ator = req.usuario!
    const id = Number(req.params.id)
    const parcial = await repo().ler((ctx) => ctx.dados, { colecoes: ['anexos', 'pacientes', 'atendimentos'] })
    const anexo = visivel(ator, parcial).anexos.find((a) => a.id === id)
    if (!anexo || !anexo.url || !pode(ator, 'anexo.ver') || !dentroDoEscopo(ator, anexo.especialidadeId))
      return erro(res, 404, 'NAO_ENCONTRADO', 'Anexo não encontrado.')

    const chaveAcesso = `${ator.id}:${id}`
    if (Date.now() - (ultimoAcesso.get(chaveAcesso) ?? 0) > 10 * 60_000) {
      ultimoAcesso.set(chaveAcesso, Date.now())
      await repo().transacao((ctx) => auditarEm(ctx, ator.id, 'anexo.acesso', 'anexo', id, anexo.nome))
    }

    const st = armazenamento()
    const url = await st.urlLeitura(chaveDoAnexo(id))
    if (url) return res.redirect(302, url)
    const bytes = st.lerLocal?.(chaveDoAnexo(id))
    if (!bytes) return erro(res, 404, 'NAO_ENCONTRADO', 'Arquivo não está no servidor.')
    const mime = POLITICAS.anexos.aceitos.includes(anexo.mime) ? anexo.mime : 'application/octet-stream'
    res.set({
      'Content-Type': mime,
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(anexo.nome)}`,
      'Cache-Control': 'private, max-age=300',
    })
    res.send(bytes)
  })

  app.use('/api/v1', api)
  app.use('/api', (_req, res) => erro(res, 404, 'NAO_ENCONTRADO', 'Rota inexistente.'))
  return app
}

export function tratarErros(app: express.Express) {
  app.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (e instanceof multer.MulterError && e.code === 'LIMIT_FILE_SIZE')
      return erro(res, 413, 'VALIDACAO', `Arquivo acima de ${POLITICAS.anexos.limiteMb} MB.`)
    if (e instanceof SyntaxError) return erro(res, 400, 'VALIDACAO', 'JSON inválido.')
    console.error(e)
    erro(res, 500, 'ERRO_INTERNO', 'Erro inesperado no servidor.')
  })
}
