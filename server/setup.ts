// ============================================================================
// `npm run db:setup` — prepara o Supabase (ou um Postgres local):
//   1. cria as tabelas (supabase/schema.sql)
//   2. se o banco estiver vazio, grava os dados iniciais (demo ou vazio)
//   3. cria o bucket privado de anexos no Supabase Storage
// `npm run db:setup -- --reset` apaga TUDO e recria (cuidado em produção!).
// Sem DATABASE_URL, recria o arquivo local data/odontolab.json.
// ============================================================================

import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { POLITICAS } from '../src/domain/politicas'
import { recriarArquivo } from './banco'
import { gravarCredencial, obterPool, popular } from './banco-pg'
import { ARQ_BANCO, CONFIG, DIR_ANEXOS, garantirPastasLocais, usaPostgres, usaSupabaseStorage } from './config'
import { bancoInicial } from './semente'

const reset = process.argv.includes('--reset')
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')

async function bucket() {
  if (!usaSupabaseStorage()) {
    console.log('Anexos: pasta local data/anexos (SUPABASE_URL não configurada).')
    return
  }
  const r = await fetch(`${CONFIG.supabaseUrl}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${CONFIG.supabaseServiceKey}`,
      apikey: CONFIG.supabaseServiceKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: CONFIG.bucket,
      name: CONFIG.bucket,
      public: false,
      file_size_limit: POLITICAS.anexos.limiteMb * 1024 * 1024,
      allowed_mime_types: POLITICAS.anexos.aceitos,
    }),
  })
  const txt = await r.text()
  if (r.ok) console.log(`Bucket privado "${CONFIG.bucket}" criado no Supabase Storage.`)
  else if (/already exists|Duplicate/i.test(txt)) console.log(`Bucket "${CONFIG.bucket}" já existe.`)
  else throw new Error(`Falha ao criar bucket (${r.status}): ${txt}`)
}

async function postgres() {
  const pool = obterPool()
  const c = await pool.connect()
  try {
    await c.query('begin')
    if (reset) {
      console.log('--reset: apagando dados do NexusDents…')
      await c.query('drop schema if exists odontolab cascade')
    }
    await c.query(readFileSync(resolve(raiz, 'supabase/schema.sql'), 'utf8'))
    const { rows } = await c.query<{ n: string }>('select count(*) as n from odontolab.registros')
    if (Number(rows[0].n) === 0) {
      const b = bancoInicial()
      await popular(c, b.dados)
      for (const cred of b.credenciais) await gravarCredencial(c, cred)
      await c.query(
        "insert into odontolab.meta (chave, valor) values ('modo', $1) on conflict (chave) do update set valor = excluded.valor",
        [b.modo],
      )
      console.log(`Banco populado (modo ${b.modo}).`)
    } else {
      console.log('Banco já tem dados — nada foi alterado (use --reset para recriar).')
    }
    await c.query('commit')
  } catch (e) {
    await c.query('rollback').catch(() => undefined)
    throw e
  } finally {
    c.release()
    await pool.end()
  }
}

async function main() {
  if (usaPostgres()) {
    await postgres()
  } else {
    garantirPastasLocais()
    if (reset || !existsSync(ARQ_BANCO)) {
      for (const f of readdirSync(DIR_ANEXOS)) rmSync(resolve(DIR_ANEXOS, f))
      recriarArquivo()
    } else {
      console.log('Arquivo local já existe — nada foi alterado (use --reset para recriar).')
    }
  }
  await bucket()
  console.log('Pronto.')
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
