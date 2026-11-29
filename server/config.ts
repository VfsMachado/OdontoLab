// Configuração do servidor — tudo por variável de ambiente, com padrões seguros.
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Datas do sistema seguem a hora da clínica (o domínio grava `AAAA-MM-DDTHH:mm` local).
process.env.TZ ||= 'America/Bahia'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const CONFIG = {
  porta: Number(process.env.PORT) || 3333,
  /** `127.0.0.1` = só este computador. Use `0.0.0.0` para liberar na rede da clínica. */
  host: process.env.HOST || '127.0.0.1',
  dirDados: resolve(raiz, process.env.ODONTOLAB_DADOS || 'data'),
  dirFront: resolve(raiz, 'dist'),
  /** `demo` = dados de exemplo + contas de teste; `vazio` = só cadastros básicos e um admin. */
  seed: (process.env.ODONTOLAB_SEED === 'vazio' ? 'vazio' : 'demo') as 'demo' | 'vazio',
  senhaDemo: process.env.ODONTOLAB_SENHA_DEMO || 'odontolab',
  /** Cookie `Secure` — ligue quando o sistema estiver atrás de HTTPS. */
  cookieSeguro: process.env.ODONTOLAB_HTTPS === '1',
  sessaoHoras: Number(process.env.ODONTOLAB_SESSAO_HORAS) || 8,
}

mkdirSync(CONFIG.dirDados, { recursive: true })
export const ARQ_BANCO = resolve(CONFIG.dirDados, 'odontolab.json')
export const DIR_ANEXOS = resolve(CONFIG.dirDados, 'anexos')
mkdirSync(DIR_ANEXOS, { recursive: true })

/**
 * Segredo do JWT: variável de ambiente ou um arquivo gerado na primeira
 * execução (assim reiniciar o servidor não desloga todo mundo).
 */
function segredo(): string {
  if (process.env.ODONTOLAB_JWT_SECRET) return process.env.ODONTOLAB_JWT_SECRET
  const arq = resolve(CONFIG.dirDados, 'segredo.key')
  if (!existsSync(arq)) writeFileSync(arq, randomBytes(48).toString('hex'), { mode: 0o600 })
  return readFileSync(arq, 'utf8').trim()
}

export const JWT_SECRET = segredo()
