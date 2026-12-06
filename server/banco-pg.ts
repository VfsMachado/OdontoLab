// ============================================================================
// Repositório PostgreSQL (Supabase)
// ----------------------------------------------------------------------------
// Tabelas no schema `odontolab` (fora da API pública do Supabase) — veja
// `supabase/schema.sql`. Cada registro é uma linha (coleção, id, dados jsonb).
// Escritas: transação + pg_advisory_xact_lock → uma de cada vez, mesmo com
// várias instâncias serverless rodando ao mesmo tempo.
// ============================================================================

import pg from 'pg'
import { CHAVES_DADOS, dadosVazios } from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'
import { CONFIG } from './config'
import { COLECOES_DECRESCENTES, COLECOES_VERSIONADAS, exigirProntuarioIntacto } from './repositorio'
import type { Contexto, Credencial, Repositorio } from './repositorio'

let pool: pg.Pool | undefined

export function obterPool(): pg.Pool {
  if (!pool) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(CONFIG.databaseUrl)
    pool = new pg.Pool({
      connectionString: CONFIG.databaseUrl,
      // Serverless: poucas conexões por instância; o pooler do Supabase multiplica.
      max: Number(process.env.ODONTOLAB_PG_MAX) || 3,
      idleTimeoutMillis: 10_000,
      ssl: local ? undefined : { rejectUnauthorized: false },
    })
  }
  return pool
}

type Cliente = pg.PoolClient

async function carregar(c: Cliente, colecoes: readonly string[] = COLECOES_VERSIONADAS): Promise<Dados> {
  const { rows } = await c.query<{ colecao: string; dados: { id: number } }>(
    'select colecao, dados from odontolab.registros where colecao = any($1::text[])',
    [colecoes],
  )
  const d = dadosVazios() as unknown as Record<string, { id: number }[]>
  for (const r of rows) if (d[r.colecao]) d[r.colecao].push(r.dados)
  for (const k of CHAVES_DADOS) {
    const desc = COLECOES_DECRESCENTES.has(k)
    d[k].sort((a, b) => (desc ? b.id - a.id : a.id - b.id))
  }
  return d as unknown as Dados
}

/**
 * Grava só as linhas novas/alteradas e apaga as que sumiram. Auditoria vai para
 * a tabela própria (só acréscimo). Devolve se algum dado "de verdade" mudou.
 */
async function gravarDiferencas(c: Cliente, antes: Dados, depois: Dados): Promise<boolean> {
  let mudou = false
  if (antes.auditoria !== depois.auditoria) {
    const ja = new Set(antes.auditoria)
    const novos = depois.auditoria.filter((e) => !ja.has(e)).reverse() // mais antigo primeiro
    if (novos.length)
      await c.query(
        `insert into odontolab.auditoria (em, usuario_id, acao, entidade, entidade_id, detalhe)
         select r->>'em', (r->>'usuarioId')::int, r->>'acao', r->>'entidade', r->>'entidadeId', r->>'detalhe'
         from jsonb_array_elements($1::jsonb) with ordinality as t(r, ord) order by ord`,
        [JSON.stringify(novos)],
      )
  }
  for (const k of COLECOES_VERSIONADAS) {
    if (antes[k] === depois[k]) continue
    const velhos = new Map((antes[k] as { id: number }[]).map((x) => [x.id, JSON.stringify(x)]))
    const ids = new Set<number>()
    const mudouLinhas: { id: number }[] = []
    for (const x of depois[k] as { id: number }[]) {
      ids.add(x.id)
      if (velhos.get(x.id) !== JSON.stringify(x)) mudouLinhas.push(x)
    }
    if (mudouLinhas.length)
      await c.query(
        `insert into odontolab.registros (colecao, id, dados)
         select $1, (r->>'id')::int, r from jsonb_array_elements($2::jsonb) r
         on conflict (colecao, id) do update set dados = excluded.dados, atualizado_em = now()`,
        [k, JSON.stringify(mudouLinhas)],
      )
    const sumiram = [...velhos.keys()].filter((id) => !ids.has(id))
    if (sumiram.length)
      await c.query('delete from odontolab.registros where colecao = $1 and id = any($2::int[])', [k, sumiram])
    if (mudouLinhas.length || sumiram.length) mudou = true
  }
  if (mudou) await c.query(SQL_SOBE_VERSAO)
  return mudou
}

const SQL_SOBE_VERSAO = `insert into odontolab.meta (chave, valor) values ('versao', '1')
  on conflict (chave) do update set valor = (odontolab.meta.valor::bigint + 1)::text`

interface LinhaCred {
  usuario_id: number
  hash: string
  versao: number
  deve_trocar: boolean
  atualizado_em: Date
}

const paraCredencial = (r: LinhaCred): Credencial => ({
  usuarioId: r.usuario_id,
  hash: r.hash,
  versao: r.versao,
  deveTrocar: r.deve_trocar,
  atualizadoEm: new Date(r.atualizado_em).toISOString(),
})

export async function gravarCredencial(c: pg.PoolClient | pg.Pool, x: Credencial) {
  await c.query(
    `insert into odontolab.credenciais (usuario_id, hash, versao, deve_trocar, atualizado_em)
     values ($1, $2, $3, $4, $5)
     on conflict (usuario_id) do update set hash = excluded.hash, versao = excluded.versao,
       deve_trocar = excluded.deve_trocar, atualizado_em = excluded.atualizado_em`,
    [x.usuarioId, x.hash, x.versao, x.deveTrocar, x.atualizadoEm],
  )
}

function contexto(c: Cliente, dados: Dados): Contexto {
  let atual = dados
  return {
    dados,
    async salvar(novos) {
      exigirProntuarioIntacto(atual, novos)
      await gravarDiferencas(c, atual, novos)
      atual = novos
    },
    async credencial(id) {
      const { rows } = await c.query<LinhaCred>('select * from odontolab.credenciais where usuario_id = $1', [id])
      return rows[0] ? paraCredencial(rows[0]) : undefined
    },
    salvarCredencial: (x) => gravarCredencial(c, x),
  }
}

/** Gravação do banco inicial (usada pelo `npm run db:setup`). */
export async function popular(c: pg.PoolClient, dados: Dados) {
  await gravarDiferencas(c, dadosVazios(), dados)
}

export function repositorioPg(): Repositorio {
  return {
    nome: 'PostgreSQL',
    async ler(fn, opts) {
      const c = await obterPool().connect()
      try {
        return await fn(contexto(c, await carregar(c, opts?.colecoes)))
      } finally {
        c.release()
      }
    },
    async transacao(fn) {
      const c = await obterPool().connect()
      try {
        await c.query('begin')
        await c.query("select pg_advisory_xact_lock(hashtext('odontolab.escrita'))")
        const r = await fn(contexto(c, await carregar(c)))
        await c.query('commit')
        return r
      } catch (e) {
        await c.query('rollback').catch(() => undefined)
        throw e
      } finally {
        c.release()
      }
    },
    async versao() {
      const { rows } = await obterPool().query<{ valor: string }>(
        "select valor from odontolab.meta where chave = 'versao'",
      )
      return Number(rows[0]?.valor ?? 0)
    },
    async auditoria({ antesDe, limite, entidade, entidadeId, acoes }) {
      const { rows } = await obterPool().query<{
        id: string
        em: string
        usuario_id: number
        acao: string
        entidade: string
        entidade_id: string | null
        detalhe: string | null
      }>(
        `select id, em, usuario_id, acao, entidade, entidade_id, detalhe from odontolab.auditoria
         where ($1::bigint is null or id < $1)
           and ($3::text is null or entidade = $3)
           and ($4::text is null or entidade_id = $4)
           and ($5::text[] is null or acao = any($5))
         order by id desc limit $2`,
        [
          antesDe ?? null,
          Math.min(Math.max(limite, 1), 500),
          entidade ?? null,
          entidadeId === undefined ? null : String(entidadeId),
          acoes ?? null,
        ],
      )
      return rows.map((r) => ({
        id: Number(r.id),
        em: r.em,
        usuarioId: r.usuario_id,
        acao: r.acao,
        entidade: r.entidade,
        entidadeId: r.entidade_id ?? '',
        detalhe: r.detalhe ?? undefined,
      }))
    },
    async modo() {
      const { rows } = await obterPool().query<{ valor: string }>(
        "select valor from odontolab.meta where chave = 'modo'",
      )
      return rows[0]?.valor === 'vazio' ? 'vazio' : 'demo'
    },
    async falhas(chave) {
      const { rows } = await obterPool().query<{ n: number }>(
        'select n from odontolab.tentativas where chave = $1 and ate > now()',
        [chave],
      )
      return rows[0]?.n ?? 0
    },
    async somarFalha(chave, janelaMs) {
      await obterPool().query(
        `insert into odontolab.tentativas (chave, n, ate) values ($1, 1, now() + $2 * interval '1 millisecond')
         on conflict (chave) do update set
           n = case when odontolab.tentativas.ate > now() then odontolab.tentativas.n + 1 else 1 end,
           ate = case when odontolab.tentativas.ate > now() then odontolab.tentativas.ate else excluded.ate end`,
        [chave, janelaMs],
      )
    },
    async limparFalhas(chave) {
      await obterPool().query('delete from odontolab.tentativas where chave = $1', [chave])
    },
  }
}
