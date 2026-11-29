// ============================================================================
// Contrato de persistência do servidor
// ----------------------------------------------------------------------------
// O servidor NÃO guarda nada em memória entre requisições (pronto para
// serverless): cada requisição carrega os dados, aplica a regra e grava só o
// que mudou. Escritas rodam com trava exclusiva — uma de cada vez.
// Implementações: arquivo JSON local (`banco.ts`) e PostgreSQL/Supabase (`banco-pg.ts`).
// ============================================================================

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
  /** Dados no momento da leitura (não altere: use `salvar`). */
  readonly dados: Dados
  /** Grava as diferenças entre `dados` e `novos`. */
  salvar(novos: Dados): Promise<void>
  credencial(usuarioId: number): Promise<Credencial | undefined>
  salvarCredencial(c: Credencial): Promise<void>
}

export interface Repositorio {
  readonly nome: string
  /** Leitura sem trava (rotas GET). */
  ler<T>(fn: (ctx: Contexto) => Promise<T> | T): Promise<T>
  /** Leitura + escrita com trava exclusiva (rotas que alteram dados). */
  transacao<T>(fn: (ctx: Contexto) => Promise<T> | T): Promise<T>
  modo(): Promise<'demo' | 'vazio'>

  // Limite de tentativas de login (precisa ser compartilhado entre instâncias)
  falhas(chave: string): Promise<number>
  somarFalha(chave: string, janelaMs: number): Promise<void>
  limparFalhas(chave: string): Promise<void>
}

/** Coleções em que as ações inserem no início (mais recente primeiro). */
export const COLECOES_DECRESCENTES = new Set(['auditoria', 'evolucoes', 'registros', 'anexos', 'documentos'])
