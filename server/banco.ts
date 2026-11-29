// ============================================================================
// Persistência em arquivo JSON (gravação atômica)
// ----------------------------------------------------------------------------
// Suficiente para uma clínica-escola rodando em um computador. A interface é
// pequena (carregar / salvar / credenciais) para trocar por Postgres
// (`docs/modelo-dados.sql`) sem mexer nas regras.
// ============================================================================

import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { DATA_BASE_SEED } from '../src/lib/constants'
import { CHAVES_DADOS, dadosVazios } from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'
import * as seed from '../src/lib/seed'
import { ARQ_BANCO, CONFIG } from './config'
import { deslocarDatas } from './datas'

export interface Credencial {
  usuarioId: number
  hash: string
  /** Incrementa a cada troca de senha: invalida sessões antigas. */
  versao: number
  /** Senha provisória (criada/redefinida pelo admin) — troca obrigatória no login. */
  deveTrocar: boolean
  atualizadoEm: string
}

interface Arquivo {
  versaoEsquema: 1
  modo: 'demo' | 'vazio'
  criadoEm: string
  dados: Dados
  credenciais: Credencial[]
}

const CUSTO_BCRYPT = 10

let banco: Arquivo

// ---------------------------------------------------------------------------
// Seed com datas trazidas para hoje
// ---------------------------------------------------------------------------

function diasDesdeBase(): number {
  const [a, m, d] = DATA_BASE_SEED.split('-').map(Number)
  const base = new Date(a, m - 1, d)
  const hoje = new Date()
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  return Math.round((h.getTime() - base.getTime()) / 86_400_000)
}

function dadosDemo(): Dados {
  const d = dadosVazios()
  for (const k of CHAVES_DADOS) (d as unknown as Record<string, unknown>)[k] = (seed as unknown as Record<string, unknown>)[k] ?? []
  return deslocarDatas(d, diasDesdeBase())
}

function criarBanco(modo: 'demo' | 'vazio'): Arquivo {
  const agora = new Date().toISOString()
  if (modo === 'demo') {
    const dados = dadosDemo()
    const hash = bcrypt.hashSync(CONFIG.senhaDemo, CUSTO_BCRYPT)
    return {
      versaoEsquema: 1,
      modo,
      criadoEm: agora,
      dados,
      credenciais: dados.usuarios.map((u) => ({
        usuarioId: u.id,
        hash,
        versao: 1,
        deveTrocar: false,
        atualizadoEm: agora,
      })),
    }
  }

  // Modo "vazio": catálogo básico + um administrador com senha provisória.
  const dados = dadosVazios()
  dados.especialidades = structuredClone(seed.especialidades)
  dados.procedimentos = structuredClone(seed.procedimentos)
  dados.usuarios = [
    {
      id: 1,
      nome: 'Administrador',
      email: 'admin@odontolab.local',
      perfil: 'ADMIN',
      ativo: true,
      especialidadeIds: [],
      criadoEm: agora.slice(0, 16),
    },
  ]
  const senha = randomBytes(6).toString('base64url')
  console.log('\n================================================================')
  console.log(' Banco novo (modo vazio). Primeiro acesso do administrador:')
  console.log(`   e-mail: admin@odontolab.local   senha provisória: ${senha}`)
  console.log(' A troca de senha será exigida no primeiro login.')
  console.log('================================================================\n')
  return {
    versaoEsquema: 1,
    modo,
    criadoEm: agora,
    dados,
    credenciais: [
      { usuarioId: 1, hash: bcrypt.hashSync(senha, CUSTO_BCRYPT), versao: 1, deveTrocar: true, atualizadoEm: agora },
    ],
  }
}

// ---------------------------------------------------------------------------
// Carregar / salvar
// ---------------------------------------------------------------------------

export function carregarBanco(forcarNovo = false): Arquivo {
  if (!forcarNovo && existsSync(ARQ_BANCO)) {
    banco = JSON.parse(readFileSync(ARQ_BANCO, 'utf8')) as Arquivo
    // Coleções novas que ainda não existiam no arquivo
    banco.dados = { ...dadosVazios(), ...banco.dados }
  } else {
    banco = criarBanco(CONFIG.seed)
    salvarBanco()
    console.log(`Banco criado em ${ARQ_BANCO} (modo ${banco.modo}).`)
  }
  return banco
}

export function salvarBanco(dados?: Dados) {
  if (dados) banco.dados = dados
  const tmp = `${ARQ_BANCO}.tmp`
  writeFileSync(tmp, JSON.stringify(banco))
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

export const modoBanco = () => banco.modo

// ---------------------------------------------------------------------------
// Credenciais (nunca saem do servidor)
// ---------------------------------------------------------------------------

export function credencialDe(usuarioId: number): Credencial | undefined {
  return banco.credenciais.find((c) => c.usuarioId === usuarioId)
}

export function definirSenha(usuarioId: number, senha: string, deveTrocar: boolean): Credencial {
  const atual = credencialDe(usuarioId)
  const nova: Credencial = {
    usuarioId,
    hash: bcrypt.hashSync(senha, CUSTO_BCRYPT),
    versao: (atual?.versao ?? 0) + 1,
    deveTrocar,
    atualizadoEm: new Date().toISOString(),
  }
  banco.credenciais = [...banco.credenciais.filter((c) => c.usuarioId !== usuarioId), nova]
  salvarBanco()
  return nova
}

/** Derruba todas as sessões abertas do usuário (ex.: ao ser desativado). */
export function invalidarSessoes(usuarioId: number) {
  const c = credencialDe(usuarioId)
  if (!c) return
  c.versao++
  salvarBanco()
}

/** Hash de referência para comparar quando o e-mail não existe (tempo constante). */
const HASH_FALSO = bcrypt.hashSync(randomBytes(12).toString('hex'), CUSTO_BCRYPT)

export function conferirSenha(usuarioId: number | undefined, senha: string): boolean {
  const c = usuarioId ? credencialDe(usuarioId) : undefined
  const ok = bcrypt.compareSync(senha, c?.hash ?? HASH_FALSO)
  return !!c && ok
}
