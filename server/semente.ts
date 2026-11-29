// Dados iniciais do banco: demonstração (seed trazido para hoje) ou vazio.
import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { DATA_BASE_SEED } from '../src/lib/constants'
import { CHAVES_DADOS, dadosVazios } from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'
import * as seed from '../src/lib/seed'
import { CONFIG } from './config'
import { deslocarDatas } from './datas'
import type { Credencial } from './repositorio'

export const CUSTO_BCRYPT = 10

export interface BancoInicial {
  modo: 'demo' | 'vazio'
  dados: Dados
  credenciais: Credencial[]
}

function diasDesdeBase(): number {
  const [a, m, d] = DATA_BASE_SEED.split('-').map(Number)
  const base = new Date(a, m - 1, d)
  const hoje = new Date()
  const h = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  return Math.round((h.getTime() - base.getTime()) / 86_400_000)
}

export function bancoInicial(modo: 'demo' | 'vazio' = CONFIG.seed): BancoInicial {
  const agora = new Date().toISOString()

  if (modo === 'demo') {
    const d = dadosVazios() as unknown as Record<string, unknown>
    for (const k of CHAVES_DADOS) d[k] = (seed as unknown as Record<string, unknown>)[k] ?? []
    const dados = deslocarDatas(d as unknown as Dados, diasDesdeBase())
    const hash = bcrypt.hashSync(CONFIG.senhaDemo, CUSTO_BCRYPT)
    return {
      modo,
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
    modo,
    dados,
    credenciais: [
      { usuarioId: 1, hash: bcrypt.hashSync(senha, CUSTO_BCRYPT), versao: 1, deveTrocar: true, atualizadoEm: agora },
    ],
  }
}
