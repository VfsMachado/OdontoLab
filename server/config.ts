// Configuração do servidor — tudo por variável de ambiente (arquivo `.env` em
// desenvolvimento; painel da Vercel em produção). Veja `docs/DEPLOY.md`.
import { config as carregarEnv } from 'dotenv'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

carregarEnv({ quiet: true })

// Datas do sistema usam o fuso da clínica explicitamente (ver FUSO em src/lib/constants.ts),
// então funcionam igual no seu PC e na Vercel (que roda em UTC).

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const env = process.env

/** Rodando na Vercel (função serverless, disco somente leitura, HTTPS). */
export const NA_VERCEL = !!env.VERCEL

export const CONFIG = {
  porta: Number(env.PORT) || 3333,
  /** `127.0.0.1` = só este computador. Use `0.0.0.0` para liberar na rede. */
  host: env.HOST || '127.0.0.1',
  dirDados: resolve(raiz, env.ODONTOLAB_DADOS || 'data'),
  dirFront: resolve(raiz, 'dist'),
  /** Postgres (Supabase). Sem ela, os dados ficam no arquivo `data/odontolab.json`. */
  databaseUrl: env.DATABASE_URL || '',
  /** Supabase Storage para anexos. Sem elas, os anexos ficam em `data/anexos/`. */
  supabaseUrl: (env.SUPABASE_URL || '').replace(/\/+$/, ''),
  supabaseServiceKey: env.SUPABASE_SERVICE_ROLE_KEY || '',
  bucket: env.ODONTOLAB_BUCKET || 'anexos',
  /** `demo` = dados de exemplo + contas de teste; `vazio` = só cadastros básicos e um admin. */
  seed: (env.ODONTOLAB_SEED === 'vazio' ? 'vazio' : 'demo') as 'demo' | 'vazio',
  senhaDemo: env.ODONTOLAB_SENHA_DEMO || 'odontolab',
  /** Cookie `Secure` — automático na Vercel; ligue manualmente atrás de outro HTTPS. */
  cookieSeguro: NA_VERCEL || env.ODONTOLAB_HTTPS === '1',
  sessaoHoras: Number(env.ODONTOLAB_SESSAO_HORAS) || 8,
}

export const usaPostgres = () => !!CONFIG.databaseUrl
export const usaSupabaseStorage = () => !!(CONFIG.supabaseUrl && CONFIG.supabaseServiceKey)

export const ARQ_BANCO = resolve(CONFIG.dirDados, 'odontolab.json')
export const DIR_ANEXOS = resolve(CONFIG.dirDados, 'anexos')

/** Cria as pastas locais só quando forem usadas (na Vercel o disco é somente leitura). */
export function garantirPastasLocais() {
  mkdirSync(CONFIG.dirDados, { recursive: true })
  mkdirSync(DIR_ANEXOS, { recursive: true })
}

/**
 * Segredo do JWT: variável de ambiente (obrigatória na Vercel) ou um arquivo
 * gerado na primeira execução local (assim reiniciar não desloga ninguém).
 */
function segredo(): string {
  if (env.ODONTOLAB_JWT_SECRET) return env.ODONTOLAB_JWT_SECRET
  if (NA_VERCEL) throw new Error('Defina ODONTOLAB_JWT_SECRET nas variáveis de ambiente da Vercel.')
  garantirPastasLocais()
  const arq = resolve(CONFIG.dirDados, 'segredo.key')
  if (!existsSync(arq)) writeFileSync(arq, randomBytes(48).toString('hex'), { mode: 0o600 })
  return readFileSync(arq, 'utf8').trim()
}

export const JWT_SECRET = segredo()

/** Na Vercel os dados PRECISAM estar fora do disco da função. */
if (NA_VERCEL && (!usaPostgres() || !usaSupabaseStorage()))
  throw new Error('Na Vercel, configure DATABASE_URL, SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.')
