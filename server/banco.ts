// ============================================================================
// Repositório em arquivo JSON — para rodar no seu computador sem configurar
// nada (usado quando DATABASE_URL não está definida). Gravação atômica.
// ============================================================================

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { CHAVES_DADOS, dadosVazios } from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'
import { ARQ_BANCO, garantirPastasLocais } from './config'
import { COLECOES_VERSIONADAS, exigirProntuarioIntacto } from './repositorio'
import type { Contexto, Credencial, Repositorio } from './repositorio'
import { bancoInicial } from './semente'

interface Arquivo {
  versaoEsquema: 1
  modo: 'demo' | 'vazio'
  criadoEm: string
  /** `dados.auditoria` guarda a trilha completa (mais recente primeiro). */
  dados: Dados
  credenciais: Credencial[]
  /** Muda a cada gravação de dados (exceto auditoria). */
  versao?: number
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

/** Dados para as regras: tudo, menos a auditoria (como no Postgres). */
function semAuditoria(a: Arquivo, colecoes?: (keyof Dados)[]): Dados {
  const d = { ...a.dados, auditoria: [] } as Dados
  if (colecoes) for (const k of CHAVES_DADOS) if (!colecoes.includes(k)) (d as unknown as Record<string, unknown[]>)[k] = []
  return d
}

function contexto(a: Arquivo, colecoes?: (keyof Dados)[]): Contexto {
  let atual = semAuditoria(a, colecoes)
  return {
    dados: atual,
    async salvar(novos) {
      exigirProntuarioIntacto(atual, novos)
      const ja = new Set(atual.auditoria)
      const eventos = novos.auditoria.filter((e) => !ja.has(e)).reverse()
      let proximo = a.dados.auditoria.reduce((m, e) => Math.max(m, e.id), 0)
      const trilha = [...a.dados.auditoria]
      for (const e of eventos) trilha.unshift({ ...e, id: ++proximo })
      const mudou = COLECOES_VERSIONADAS.some((k) => novos[k] !== atual[k])
      a.dados = { ...novos, auditoria: trilha }
      if (mudou) a.versao = (a.versao ?? 0) + 1
      atual = novos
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
    async ler(fn, opts) {
      return fn(contexto(abrir(), opts?.colecoes))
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
    async versao() {
      return abrir().versao ?? 0
    },
    async auditoria({ antesDe, limite, entidade, entidadeId, acoes }) {
      return abrir()
        .dados.auditoria.filter(
          (e) =>
            (antesDe === undefined || e.id < antesDe) &&
            (entidade === undefined || e.entidade === entidade) &&
            (entidadeId === undefined || String(e.entidadeId) === String(entidadeId)) &&
            (!acoes || acoes.includes(e.acao)),
        )
        .slice(0, Math.min(Math.max(limite, 1), 500))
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
