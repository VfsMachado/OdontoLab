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
  auditoria(opts: { antesDe?: number; limite: number }): Promise<EventoAuditoria[]>

  // Limite de tentativas de login (precisa ser compartilhado entre instâncias)
  falhas(chave: string): Promise<number>
  somarFalha(chave: string, janelaMs: number): Promise<void>
  limparFalhas(chave: string): Promise<void>
}

/** Coleções que só mudam com o tempo e entram na "versão" dos dados. */
export const COLECOES_VERSIONADAS = CHAVES_DADOS.filter((k) => k !== 'auditoria')

/** Coleções em que as ações inserem no início (mais recente primeiro). */
export const COLECOES_DECRESCENTES = new Set(['auditoria', 'evolucoes', 'registros', 'anexos', 'documentos'])
