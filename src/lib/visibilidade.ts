// ============================================================================
// O que cada usuário RECEBE do servidor
// ----------------------------------------------------------------------------
// As telas já filtram por escopo, mas isso é só conforto visual: se o dado
// chegasse ao navegador, bastaria abrir o DevTools para vê-lo. Aqui o servidor
// corta os dados antes de enviar, usando as mesmas regras de `src/domain`.
// ============================================================================

import { pacientesVisiveis } from '../domain/consultas'
import { dentroDoEscopo, pode } from '../domain/perfis'
import { POLITICAS } from '../domain/politicas'
import type { Atendimento, Usuario } from '../domain/types'
import type { Dados } from './estado'

/** Limite de eventos de auditoria enviados à tela (os mais recentes). */
export const LIMITE_AUDITORIA_TELA = 1000

/**
 * Atendimento de outra especialidade vira "esqueleto": serve só para o aviso
 * "paciente tem atendimento em outra área" — sem procedimento, aluno ou notas.
 */
function esqueleto(a: Atendimento): Atendimento {
  return {
    id: a.id,
    pacienteId: a.pacienteId,
    especialidadeId: a.especialidadeId,
    data: a.data,
    hora: a.hora,
    duracaoMin: a.duracaoMin,
    status: a.status,
    procedimentos: [],
    criadoPorId: 0,
    criadoEm: a.criadoEm,
  }
}

export function dadosVisiveis(usuario: Usuario, d: Dados): Dados {
  const pacientes = pacientesVisiveis(usuario, d.pacientes, d.atendimentos)
  const pacIds = new Set(pacientes.map((p) => p.id))
  const noEscopo = <T extends { especialidadeId: number; pacienteId: number }>(x: T) =>
    pacIds.has(x.pacienteId) && dentroDoEscopo(usuario, x.especialidadeId)

  const atendimentos: Atendimento[] = []
  for (const a of d.atendimentos) {
    if (dentroDoEscopo(usuario, a.especialidadeId)) atendimentos.push(a)
    else if (pacIds.has(a.pacienteId) && POLITICAS.visaoOutrasEspecialidades === 'indicador')
      atendimentos.push(esqueleto(a))
  }

  const verValores = usuario.perfil !== 'ALUNO' || POLITICAS.alunoPodeVerValores

  return {
    usuarios: d.usuarios,
    especialidades: d.especialidades,
    pacientes,
    procedimentos: pode(usuario, 'procedimento.ver')
      ? d.procedimentos.map((p) => (verValores ? p : { ...p, valor: 0 }))
      : [],
    atendimentos,
    // Sem acesso clínico (recepção): só o indicador de que a evolução existe, sem o texto —
    // necessário para saber se o atendimento já pode ser concluído.
    evolucoes: pode(usuario, 'clinica.ver')
      ? d.evolucoes.filter(noEscopo)
      : d.evolucoes
          .filter((e) => e.atendimentoId !== undefined && pacIds.has(e.pacienteId) && dentroDoEscopo(usuario, e.especialidadeId))
          .map((e) => ({ ...e, texto: '', validadoPorId: undefined, validadoEm: undefined })),
    registros: pode(usuario, 'clinica.ver') ? d.registros.filter(noEscopo) : [],
    anexos: pode(usuario, 'anexo.ver') ? d.anexos.filter(noEscopo) : [],
    documentos: pode(usuario, 'documento.ver') ? d.documentos.filter(noEscopo) : [],
    orcamentos: pode(usuario, 'financeiro.ver') ? d.orcamentos.filter((o) => pacIds.has(o.pacienteId)) : [],
    parcelas: pode(usuario, 'financeiro.ver') ? d.parcelas.filter((p) => pacIds.has(p.pacienteId)) : [],
    auditoria: pode(usuario, 'auditoria.ver') ? d.auditoria.slice(0, LIMITE_AUDITORIA_TELA) : [],
  }
}
