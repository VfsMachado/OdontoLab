// ============================================================================
// Repositório em arquivo JSON — para rodar no seu computador sem configurar
// nada (usado quando DATABASE_URL não está definida). Gravação atômica.
// ============================================================================

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dadosVazios } from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'
import { ARQ_BANCO, garantirPastasLocais } from './config'
import type { Contexto, Credencial, Repositorio } from './repositorio'
import { bancoInicial } from './semente'

interface Arquivo {
  versaoEsquema: 1
  modo: 'demo' | 'vazio'
  criadoEm: string
  dados: Dados
  credenciais: Credencial[]
}

function gravar(a: Arquivo) {
  const tmp = `${ARQ_BANCO}.tmp`
  writeFileSync(tmp, JSON.stringify(a))
  // No Windows o antivírus às vezes segura o arquivo por um instante.
  for (let i = 0; ; i++) {
    try {
      renameSync(tmp, ARQ_BANCO)
      return
    } catch (e) {
      if (i >= 4) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * (i + 1))
    }
  }
}

export function recriarArquivo(modo?: 'demo' | 'vazio') {
  garantirPastasLocais()
  const b = bancoInicial(modo)
  gravar({ versaoEsquema: 1, criadoEm: new Date().toISOString(), ...b })
  console.log(`Banco criado em ${ARQ_BANCO} (modo ${b.modo}).`)
}

function abrir(): Arquivo {
  if (!existsSync(ARQ_BANCO)) recriarArquivo()
  const a = JSON.parse(readFileSync(ARQ_BANCO, 'utf8')) as Arquivo
  a.dados = { ...dadosVazios(), ...a.dados }
  return a
}

function contexto(a: Arquivo): Contexto {
  return {
    dados: a.dados,
    async salvar(novos) {
      a.dados = novos
      gravar(a)
    },
    async credencial(id) {
      return a.credenciais.find((c) => c.usuarioId === id)
    },
    async salvarCredencial(c) {
      a.credenciais = [...a.credenciais.filter((x) => x.usuarioId !== c.usuarioId), c]
      gravar(a)
    },
  }
}

export function repositorioJson(): Repositorio {
  let fila: Promise<unknown> = Promise.resolve()
  const tentativas = new Map<string, { n: number; ate: number }>()

  return {
    nome: `arquivo ${ARQ_BANCO}`,
    async ler(fn) {
      return fn(contexto(abrir()))
    },
    transacao(fn) {
      // Um processo só: uma fila de promessas basta como trava.
      const p = fila.then(() => fn(contexto(abrir())))
      fila = p.catch(() => undefined)
      return p
    },
    async modo() {
      return abrir().modo
    },
    async falhas(chave) {
      const t = tentativas.get(chave)
      return t && t.ate > Date.now() ? t.n : 0
    },
    async somarFalha(chave, janelaMs) {
      const t = tentativas.get(chave)
      if (!t || t.ate < Date.now()) tentativas.set(chave, { n: 1, ate: Date.now() + janelaMs })
      else t.n++
    },
    async limparFalhas(chave) {
      tentativas.delete(chave)
    },
  }
}
