// ============================================================================
// Contrato de persistência do servidor
// ----------------------------------------------------------------------------
// O servidor NÃO guarda nada em memória entre requisições (pronto para
// serverless): cada requisição carrega os dados, aplica a regra e grava só o
// que mudou. Escritas rodam com trava exclusiva — uma de cada vez.
// Implementações: arquivo JSON local (`banco.ts`) e PostgreSQL/Supabase (`banco-pg.ts`).
// ============================================================================

import type { EventoAuditoria } from '../src/domain/types'
import { CHAVES_DADOS } from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'

export interface Credencial {
  usuarioId: number
  hash: string
  /** Incrementa a cada troca de senha/desativação: invalida sessões antigas. */
  versao: number
  /** Senha provisória (criada/redefinida pelo admin) — troca obrigatória no login. */
  deveTrocar: boolean
  atualizadoEm: string
}

export interface Contexto {
  /**
   * Dados no momento da leitura (não altere: use `salvar`). A auditoria NÃO é
   * carregada (vem vazia): ela cresce sem parar e fica numa tabela própria.
   */
  readonly dados: Dados
  /** Grava as diferenças entre `dados` e `novos` (eventos de auditoria novos são acrescentados). */
  salvar(novos: Dados): Promise<void>
  credencial(usuarioId: number): Promise<Credencial | undefined>
  salvarCredencial(c: Credencial): Promise<void>
}

export interface OpcoesLeitura {
  /** Carrega só estas coleções (as outras vêm vazias). Padrão: todas, menos auditoria. */
  colecoes?: (keyof Dados)[]
}

export interface FiltroAuditoria {
  antesDe?: number
  limite: number
  /** Só eventos sobre esta entidade (ex.: 'paciente', 7). */
  entidade?: string
  entidadeId?: number
  /** Só estas ações (ex.: ['prontuario.acesso']). */
  acoes?: string[]
}

export interface Repositorio {
  readonly nome: string
  /** Leitura sem trava (rotas GET). */
  ler<T>(fn: (ctx: Contexto) => Promise<T> | T, opts?: OpcoesLeitura): Promise<T>
  /** Leitura + escrita com trava exclusiva (rotas que alteram dados). */
  transacao<T>(fn: (ctx: Contexto) => Promise<T> | T): Promise<T>
  modo(): Promise<'demo' | 'vazio'>
  /**
   * Número que muda a cada gravação de dados (exceto auditoria). A tela
   * pergunta só isto a cada poucos segundos e baixa os dados se mudou.
   */
  versao(): Promise<number>
  /** Eventos de auditoria mais recentes, paginados (`antesDe` = id do último já exibido). */
  auditoria(opts: FiltroAuditoria): Promise<EventoAuditoria[]>

  // Limite de tentativas de login (precisa ser compartilhado entre instâncias)
  falhas(chave: string): Promise<number>
  somarFalha(chave: string, janelaMs: number): Promise<void>
  limparFalhas(chave: string): Promise<void>
}

/** Coleções que só mudam com o tempo e entram na "versão" dos dados. */
export const COLECOES_VERSIONADAS = CHAVES_DADOS.filter((k) => k !== 'auditoria')

/** Coleções em que as ações inserem no início (mais recente primeiro). */
export const COLECOES_DECRESCENTES = new Set(['auditoria', 'evolucoes', 'registros', 'anexos', 'documentos'])

// ---------------------------------------------------------------------------
// Prontuário é só-acréscimo (última barreira antes do banco)
// ---------------------------------------------------------------------------

/** Campos que podem ser preenchidos UMA vez depois da criação (co-assinatura). */
const PREENCHE_UMA_VEZ = ['validadoPorId', 'validadoEm'] as const
const COLECOES_IMUTAVEIS = ['evolucoes', 'documentos', 'registros'] as const

function semValidacao(x: Record<string, unknown>) {
  const c = { ...x }
  for (const k of PREENCHE_UMA_VEZ) delete c[k]
  return JSON.stringify(c)
}

/**
 * Lança erro (e a transação inteira é desfeita) se alguma gravação tentar
 * apagar ou reescrever um registro clínico já assinado. As regras de
 * `src/lib/api.ts` não fazem isso; esta checagem garante que nenhum caminho
 * futuro faça por engano. O Postgres tem a mesma trava em gatilho.
 */
export function exigirProntuarioIntacto(antes: Dados, depois: Dados) {
  for (const k of COLECOES_IMUTAVEIS) {
    if (antes[k] === depois[k]) continue
    const novos = new Map((depois[k] as unknown as Record<string, unknown>[]).map((x) => [x.id as number, x]))
    for (const velho of antes[k] as unknown as Record<string, unknown>[]) {
      const novo = novos.get(velho.id as number)
      if (!novo) throw new Error(`[prontuário] ${k}#${velho.id} não pode ser apagado`)
      if (novo === velho) continue
      if (semValidacao(novo) !== semValidacao(velho))
        throw new Error(`[prontuário] ${k}#${velho.id} já assinado não pode ser alterado`)
      for (const c of PREENCHE_UMA_VEZ)
        if (velho[c] !== undefined && velho[c] !== novo[c])
          throw new Error(`[prontuário] ${k}#${velho.id}: validação não pode ser sobrescrita`)
    }
  }
  if (antes.anexos !== depois.anexos) {
    const ids = new Set(depois.anexos.map((a) => a.id))
    for (const a of antes.anexos)
      if (a.url && !ids.has(a.id)) throw new Error(`[prontuário] anexo#${a.id} não pode ser apagado`)
  }
}
