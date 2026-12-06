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
import type { Anexo, Atendimento, Documento, Evolucao, RegistroOdonto, Usuario } from '../domain/types'
import type { Dados } from './estado'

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

const semConteudoEvolucao = ({ texto: _t, motivo: _m, ...e }: Evolucao): Evolucao => ({ ...e, texto: '' })
const semConteudoDocumento = ({ conteudo: _c, motivo: _m, ...d }: Documento): Documento => ({
  ...d,
  titulo: '',
  conteudo: '',
})

/** Conteúdo clínico completo de UM paciente — entregue sob demanda e auditado. */
export interface Prontuario {
  pacienteId: number
  evolucoes: Evolucao[]
  registros: RegistroOdonto[]
  documentos: Documento[]
  anexos: Anexo[]
}

export function prontuarioDoPaciente(usuario: Usuario, d: Dados, pacienteId: number): Prontuario | null {
  const temAcesso = pode(usuario, 'clinica.ver') || pode(usuario, 'documento.ver') || pode(usuario, 'anexo.ver')
  if (!temAcesso) return null
  const paciente = d.pacientes.find((p) => p.id === pacienteId)
  if (!paciente || !pacientesVisiveis(usuario, [paciente], d.atendimentos).length) return null
  const doPaciente = <T extends { especialidadeId: number; pacienteId: number }>(x: T) =>
    x.pacienteId === pacienteId && dentroDoEscopo(usuario, x.especialidadeId)
  return {
    pacienteId,
    evolucoes: pode(usuario, 'clinica.ver') ? d.evolucoes.filter(doPaciente) : [],
    registros: pode(usuario, 'clinica.ver') ? d.registros.filter(doPaciente) : [],
    documentos: pode(usuario, 'documento.ver') ? d.documentos.filter(doPaciente) : [],
    anexos: pode(usuario, 'anexo.ver') ? d.anexos.filter(doPaciente) : [],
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
    // O CONTEÚDO clínico (texto da evolução, odontograma, conteúdo de documento)
    // não viaja com o estado geral: só chega quando alguém abre o prontuário
    // daquele paciente (`prontuarioDoPaciente`), e essa abertura fica auditada.
    // Aqui vai só o "esqueleto", que basta para listas, pendências e conclusão.
    evolucoes: d.evolucoes
      .filter((e) =>
        pode(usuario, 'clinica.ver')
          ? noEscopo(e)
          : e.atendimentoId !== undefined && pacIds.has(e.pacienteId) && dentroDoEscopo(usuario, e.especialidadeId),
      )
      .map((e) =>
        pode(usuario, 'clinica.ver')
          ? semConteudoEvolucao(e)
          : { ...semConteudoEvolucao(e), validadoPorId: undefined, validadoEm: undefined },
      ),
    registros: [],
    anexos: pode(usuario, 'anexo.ver') ? d.anexos.filter(noEscopo).map(({ descricao: _d, ...a }) => a) : [],
    documentos: pode(usuario, 'documento.ver') ? d.documentos.filter(noEscopo).map(semConteudoDocumento) : [],
    orcamentos: pode(usuario, 'financeiro.ver') ? d.orcamentos.filter((o) => pacIds.has(o.pacienteId)) : [],
    parcelas: pode(usuario, 'financeiro.ver') ? d.parcelas.filter((p) => pacIds.has(p.pacienteId)) : [],
    // A trilha de auditoria não viaja com o estado: a tela de Auditoria busca por páginas.
    auditoria: [],
  }
}
