// ============================================================================
// Onde ficam os arquivos dos anexos
// ----------------------------------------------------------------------------
// - Supabase Storage (produção): bucket PRIVADO. O navegador envia o arquivo
//   direto para o Storage com uma URL de uso único (o servidor serverless não
//   recebe o binário — a Vercel limita o corpo da requisição a 4,5 MB).
//   Para ver, o servidor confere o escopo e devolve um link que vale 5 min.
// - Pasta local data/anexos (desenvolvimento): mesmo fluxo, via rotas próprias.
// ============================================================================

import jwt from 'jsonwebtoken'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CONFIG, DIR_ANEXOS, JWT_SECRET, garantirPastasLocais, usaSupabaseStorage } from './config'

export interface DestinoEnvio {
  /** URL para onde o navegador faz PUT (multipart, campo de arquivo sem nome). */
  url: string
}

export interface Armazenamento {
  urlEnvio(chave: string): Promise<DestinoEnvio>
  existe(chave: string): Promise<boolean>
  /** URL temporária para leitura; `null` = o próprio servidor entrega o arquivo. */
  urlLeitura(chave: string): Promise<string | null>
  lerLocal?(chave: string): Buffer | null
  gravarLocal?(chave: string, dados: Buffer): void
}

export const chaveDoAnexo = (id: number) => `anexos/${id}`

// ---------------------------------------------------------------------------

function supabase(): Armazenamento {
  const base = `${CONFIG.supabaseUrl}/storage/v1`
  const headers = {
    Authorization: `Bearer ${CONFIG.supabaseServiceKey}`,
    apikey: CONFIG.supabaseServiceKey,
    'Content-Type': 'application/json',
  }
  const caminho = (chave: string) => `${CONFIG.bucket}/${chave}`

  async function assinar(chave: string, segundos: number): Promise<string | null> {
    const r = await fetch(`${base}/object/sign/${caminho(chave)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ expiresIn: segundos }),
    })
    if (!r.ok) return null
    const { signedURL } = (await r.json()) as { signedURL: string }
    return `${base}${signedURL}`
  }

  return {
    async urlEnvio(chave) {
      const r = await fetch(`${base}/object/upload/sign/${caminho(chave)}`, {
        method: 'POST',
        headers,
        body: '{}',
      })
      if (!r.ok) throw new Error(`Storage recusou o envio (${r.status}): ${await r.text()}`)
      const { url } = (await r.json()) as { url: string }
      return { url: `${base}${url}` }
    },
    async existe(chave) {
      const u = await assinar(chave, 30)
      if (!u) return false
      const r = await fetch(u, { method: 'HEAD' })
      return r.ok
    },
    urlLeitura: (chave) => assinar(chave, 300),
  }
}

// ---------------------------------------------------------------------------

/** Token de uso curto para a rota local de upload (substitui a URL assinada do Storage). */
export function tokenEnvioLocal(chave: string) {
  return jwt.sign({ k: chave }, JWT_SECRET, { expiresIn: '10m', algorithm: 'HS256' })
}

export function validarTokenEnvioLocal(token: string): string | null {
  try {
    return (jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as { k: string }).k
  } catch {
    return null
  }
}

function local(): Armazenamento {
  garantirPastasLocais()
  const arq = (chave: string) => resolve(DIR_ANEXOS, `${chave.replace(/^anexos\//, '').replace(/[^0-9]/g, '')}.bin`)
  return {
    async urlEnvio(chave) {
      return { url: `api/v1/anexos/envio-local?token=${encodeURIComponent(tokenEnvioLocal(chave))}` }
    },
    async existe(chave) {
      return existsSync(arq(chave))
    },
    async urlLeitura() {
      return null
    },
    lerLocal(chave) {
      return existsSync(arq(chave)) ? readFileSync(arq(chave)) : null
    },
    gravarLocal(chave, dados) {
      writeFileSync(arq(chave), dados)
    },
  }
}

let instancia: Armazenamento | undefined
export function armazenamento(): Armazenamento {
  instancia ??= usaSupabaseStorage() ? supabase() : local()
  return instancia
}
