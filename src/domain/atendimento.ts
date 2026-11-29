// ============================================================================
// Máquina de estados do atendimento + guardas de transição
// ----------------------------------------------------------------------------
// AG ──check-in──► FI ──aluno puxa──► EM ──conclui──► CO
//  └──────────── cancelar / faltou (CA / FA) ─────────┘
// ============================================================================

import { dentroDoEscopo, pode } from './perfis'
import type { Acao } from './perfis'
import { POLITICAS } from './politicas'
import type { Atendimento, StatusAtendimento, Usuario } from './types'

export const STATUS_LABEL: Record<StatusAtendimento, string> = {
  AG: 'Agendado',
  FI: 'Fila de espera',
  EM: 'Em atendimento',
  CO: 'Concluído',
  CA: 'Cancelado',
  FA: 'Faltou',
}

export const COLUNAS: StatusAtendimento[] = ['AG', 'FI', 'EM', 'CO']

export const TRANSICOES: Record<StatusAtendimento, StatusAtendimento[]> = {
  AG: ['FI', 'CA', 'FA'],
  FI: ['EM', 'CA', 'FA'],
  EM: ['CO', 'FI'],
  CO: [],
  CA: [],
  FA: [],
}

export interface ContextoTransicao {
  ator: Usuario
  /** Existe evolução registrada no atendimento? */
  temEvolucao: boolean
  /** Existe procedimento registrado? */
  temProcedimento: boolean
  /** O ator já está com outro paciente em atendimento? */
  atorOcupado: boolean
}

export type ResultadoTransicao =
  | { ok: true; pendenteValidacao: boolean }
  | { ok: false; motivo: string }

const ACAO_POR_DESTINO: Partial<Record<StatusAtendimento, Acao>> = {
  FI: 'agenda.checkin',
  EM: 'atendimento.puxar',
  CO: 'atendimento.concluir',
  CA: 'atendimento.cancelar',
  FA: 'atendimento.cancelar',
}

/** Valida a transição sem executar nada — a UI usa para habilitar botões. */
export function validarTransicao(
  atendimento: Atendimento,
  para: StatusAtendimento,
  ctx: ContextoTransicao,
): ResultadoTransicao {
  const de = atendimento.status
  if (de === para) return { ok: true, pendenteValidacao: false }

  if (!TRANSICOES[de].includes(para)) {
    return { ok: false, motivo: `Transição não permitida: ${STATUS_LABEL[de]} → ${STATUS_LABEL[para]}.` }
  }

  const acaoNecessaria = ACAO_POR_DESTINO[para]
  if (acaoNecessaria && !pode(ctx.ator, acaoNecessaria)) {
    return { ok: false, motivo: `Seu perfil (${ctx.ator.perfil}) não pode executar esta ação.` }
  }

  // Aluno/professor só operam a própria especialidade.
  if (!dentroDoEscopo(ctx.ator, atendimento.especialidadeId)) {
    return { ok: false, motivo: 'Atendimento de outra especialidade — fora do seu escopo.' }
  }

  // Em cadeira, só o aluno responsável conclui ou devolve à fila (professor/admin podem sempre).
  if (
    de === 'EM' &&
    ctx.ator.perfil === 'ALUNO' &&
    atendimento.alunoId !== undefined &&
    atendimento.alunoId !== ctx.ator.id
  ) {
    return { ok: false, motivo: 'Somente o aluno responsável por este atendimento pode encerrá-lo.' }
  }

  if (para === 'EM' && ctx.atorOcupado) {
    return { ok: false, motivo: 'Você já está com um paciente em atendimento. Conclua-o antes.' }
  }

  if (para === 'CO') {
    if (POLITICAS.exigirProcedimentoParaConcluir && !ctx.temProcedimento) {
      return { ok: false, motivo: 'Registre ao menos um procedimento antes de concluir.' }
    }
    if (POLITICAS.exigirEvolucaoParaConcluir && !ctx.temEvolucao) {
      return { ok: false, motivo: 'Registre a evolução clínica antes de concluir o atendimento.' }
    }
  }

  // Professor e admin validam ao concluir; quando aluno ou recepção concluem, o
  // atendimento fica aguardando o "de acordo" do professor supervisor.
  const pendenteValidacao =
    para === 'CO' &&
    POLITICAS.validacaoSupervisor === 'obrigatoria' &&
    ctx.ator.perfil !== 'PROFESSOR' &&
    ctx.ator.perfil !== 'ADMIN'

  return { ok: true, pendenteValidacao }
}

/** Concluído, mas ainda aguardando o "de acordo" do professor. */
export function aguardaValidacao(a: Atendimento): boolean {
  return a.status === 'CO' && POLITICAS.validacaoSupervisor === 'obrigatoria' && !a.validadoPorId
}

/** O que ainda falta para concluir (lista vazia = pode concluir pelo lado clínico). */
export function pendenciasConclusao(ctx: { temEvolucao: boolean; temProcedimento: boolean }): string[] {
  const p: string[] = []
  if (POLITICAS.exigirProcedimentoParaConcluir && !ctx.temProcedimento) p.push('procedimento realizado')
  if (POLITICAS.exigirEvolucaoParaConcluir && !ctx.temEvolucao) p.push('evolução clínica')
  return p
}

/** Próxima ação natural do fluxo, com o rótulo exibido no cartão. */
export function proximaAcao(a: Atendimento): { para: StatusAtendimento; rotulo: string } | null {
  switch (a.status) {
    case 'AG':
      return { para: 'FI', rotulo: 'Check-in' }
    case 'FI':
      return { para: 'EM', rotulo: 'Chamar' }
    case 'EM':
      return { para: 'CO', rotulo: 'Concluir' }
    default:
      return null
  }
}

/**
 * Quem pode remarcar/editar um agendamento: só enquanto está "Agendado",
 * dentro do escopo; o aluno apenas os atendimentos que são dele.
 */
export function podeRemarcar(ator: Usuario, a: Atendimento): boolean {
  if (a.status !== 'AG' || !pode(ator, 'agenda.criar') || !dentroDoEscopo(ator, a.especialidadeId)) return false
  return ator.perfil !== 'ALUNO' || a.alunoId === ator.id
}

/**
 * Editar um atendimento já em andamento (na fila ou em cadeira): só troca o
 * responsável e a observação. Recepção, professor e admin, dentro do escopo.
 * Para "Agendado", vale `podeRemarcar` (que também deixa mudar data e hora).
 */
export function podeEditarAtendimento(ator: Usuario, a: Atendimento): boolean {
  if (a.status === 'AG') return podeRemarcar(ator, a)
  if (a.status !== 'FI' && a.status !== 'EM') return false
  if (!pode(ator, 'agenda.criar') || !dentroDoEscopo(ator, a.especialidadeId)) return false
  return ator.perfil === 'RECEPCAO' || ator.perfil === 'ADMIN' || ator.perfil === 'PROFESSOR'
}
