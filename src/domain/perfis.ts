// ============================================================================
// Perfis, permissões e escopo por especialidade
// ----------------------------------------------------------------------------
// Única fonte de verdade para "quem pode o quê". O backend deve replicar
// exatamente esta matriz (idealmente com RLS no banco).
// ============================================================================

import type { Perfil, Usuario } from './types'

export const PERFIS: Perfil[] = ['ADMIN', 'RECEPCAO', 'ALUNO', 'PROFESSOR']

export const PERFIL_LABEL: Record<Perfil, string> = {
  ADMIN: 'Administrador',
  RECEPCAO: 'Recepção',
  ALUNO: 'Aluno',
  PROFESSOR: 'Professor supervisor',
}

export const PERFIL_DESCRICAO: Record<Perfil, string> = {
  ADMIN: 'Acesso total: usuários, especialidades, clínica e auditoria.',
  RECEPCAO: 'Cadastro, agenda, check-in, conclusão e financeiro. Sem acesso clínico.',
  ALUNO: 'Atende apenas pacientes da sua especialidade. Sem financeiro.',
  PROFESSOR: 'Supervisiona e valida os atendimentos da sua especialidade.',
}

/** Ações nomeadas — não usar strings soltas nas telas. */
export type Acao =
  | 'usuario.gerenciar'
  | 'especialidade.gerenciar'
  | 'procedimento.ver'
  | 'procedimento.gerenciar'
  | 'paciente.ver'
  | 'paciente.criar'
  | 'paciente.editar'
  | 'paciente.arquivar'
  | 'paciente.exportar'
  | 'agenda.ver'
  | 'agenda.criar'
  | 'agenda.checkin'
  | 'atendimento.puxar'
  | 'atendimento.concluir'
  | 'atendimento.cancelar'
  | 'clinica.ver'
  | 'clinica.editar'
  | 'clinica.validar'
  | 'anexo.ver'
  | 'anexo.enviar'
  | 'documento.ver'
  | 'documento.emitir'
  | 'documento.validar'
  | 'financeiro.ver'
  | 'financeiro.operar'
  | 'auditoria.ver'

const CLINICO: Acao[] = [
  'clinica.ver',
  'clinica.editar',
  'anexo.ver',
  'anexo.enviar',
  'documento.ver',
  'documento.emitir',
]

export const PERMISSOES: Record<Perfil, Acao[]> = {
  ADMIN: [
    'usuario.gerenciar',
    'especialidade.gerenciar',
    'procedimento.ver',
    'procedimento.gerenciar',
    'paciente.ver',
    'paciente.criar',
    'paciente.editar',
    'paciente.arquivar',
    'paciente.exportar',
    'agenda.ver',
    'agenda.criar',
    'agenda.checkin',
    'atendimento.puxar',
    'atendimento.concluir',
    'atendimento.cancelar',
    ...CLINICO,
    'clinica.validar',
    'documento.validar',
    'financeiro.ver',
    'financeiro.operar',
    'auditoria.ver',
  ],
  RECEPCAO: [
    'paciente.ver',
    'paciente.criar',
    'paciente.editar',
    'agenda.ver',
    'agenda.criar',
    'agenda.checkin',
    'atendimento.concluir',
    'atendimento.cancelar',
    'procedimento.ver',
    'financeiro.ver',
    'financeiro.operar',
  ],
  ALUNO: [
    'paciente.ver',
    'procedimento.ver',
    'agenda.ver',
    'agenda.criar',
    'atendimento.puxar',
    'atendimento.concluir',
    ...CLINICO,
  ],
  PROFESSOR: [
    'paciente.ver',
    'procedimento.ver',
    'agenda.ver',
    'agenda.criar',
    'atendimento.puxar',
    'atendimento.concluir',
    'atendimento.cancelar',
    ...CLINICO,
    'clinica.validar',
    'documento.validar',
  ],
}

/** Matriz usada pela interface (e replicável no servidor). */
export function pode(usuario: Usuario | null | undefined, acao: Acao): boolean {
  if (!usuario || !usuario.ativo) return false
  return PERMISSOES[usuario.perfil].includes(acao)
}

export const PERMISSOES_TODAS: Acao[] = PERMISSOES.ADMIN

// ---------------------------------------------------------------------------
// Escopo por especialidade
// ---------------------------------------------------------------------------

export type Escopo = { tipo: 'todas' } | { tipo: 'especialidades'; ids: number[] }

/**
 * Admin e recepção enxergam todas as especialidades.
 * Aluno e professor enxergam somente as especialidades vinculadas ao seu usuário.
 */
export function escopoDe(usuario: Usuario): Escopo {
  if (usuario.perfil === 'ADMIN' || usuario.perfil === 'RECEPCAO') return { tipo: 'todas' }
  return { tipo: 'especialidades', ids: [...usuario.especialidadeIds] }
}

export function dentroDoEscopo(usuario: Usuario, especialidadeId: number): boolean {
  const e = escopoDe(usuario)
  return e.tipo === 'todas' || e.ids.includes(especialidadeId)
}

export function filtrarEscopo<T extends { especialidadeId: number }>(
  usuario: Usuario,
  itens: T[],
): T[] {
  const e = escopoDe(usuario)
  if (e.tipo === 'todas') return itens
  return itens.filter((i) => e.ids.includes(i.especialidadeId))
}

export function nomesDasEspecialidades(
  usuario: Usuario,
  especialidades: { id: number; sigla: string }[],
): string {
  if (usuario.perfil === 'ADMIN') return 'Todas'
  if (usuario.perfil === 'RECEPCAO') return 'Recepção'
  return (
    especialidades
      .filter((e) => usuario.especialidadeIds.includes(e.id))
      .map((e) => e.sigla)
      .join(' · ') || 'Sem especialidade'
  )
}
