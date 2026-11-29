// ============================================================================
// Consultas de leitura — funções puras de visibilidade
// ----------------------------------------------------------------------------
// Centraliza o filtro por especialidade para que nenhuma tela "esqueça" a regra.
// ============================================================================

import { escopoDe, filtrarEscopo } from './perfis'
import { POLITICAS } from './politicas'
import type { Atendimento, Paciente, Usuario } from './types'

export function atendimentosVisiveis(usuario: Usuario, atendimentos: Atendimento[]): Atendimento[] {
  return filtrarEscopo(usuario, atendimentos)
}

/**
 * O paciente é do curso, mas o aluno só o enxerga se já houver atendimento
 * dele na especialidade do aluno.
 */
export function pacientesVisiveis(
  usuario: Usuario,
  pacientes: Paciente[],
  atendimentos: Atendimento[],
): Paciente[] {
  const escopo = escopoDe(usuario)
  if (escopo.tipo === 'todas') return pacientes
  const ids = new Set(
    atendimentos.filter((a) => escopo.ids.includes(a.especialidadeId)).map((a) => a.pacienteId),
  )
  return pacientes.filter((p) => ids.has(p.id))
}

/** Há histórico do paciente fora do escopo do usuário? (só indicador, sem detalhes) */
export function temHistoricoForaDoEscopo(
  usuario: Usuario,
  pacienteId: number,
  atendimentos: Atendimento[],
): boolean {
  if (POLITICAS.visaoOutrasEspecialidades === 'nada') return false
  const escopo = escopoDe(usuario)
  if (escopo.tipo === 'todas') return false
  return atendimentos.some(
    (a) => a.pacienteId === pacienteId && !escopo.ids.includes(a.especialidadeId),
  )
}

/** Atendimento aberto (em cadeira) do usuário, se houver. */
export function atendimentoEmCurso(usuario: Usuario, atendimentos: Atendimento[]) {
  return atendimentos.find(
    (a) => a.status === 'EM' && (a.alunoId === usuario.id || a.supervisorId === usuario.id),
  )
}
