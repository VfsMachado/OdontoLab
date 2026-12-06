// ============================================================================
// Ações de negócio (adaptador em memória do ContratoRepositorio)
// ----------------------------------------------------------------------------
// Toda ação: (1) checa permissão do ator, (2) checa escopo por especialidade,
// (3) aplica a regra de domínio, (4) registra auditoria e (5) avisa via toast.
// No backend, cada função vira um endpoint — as validações aqui são a referência.
// ============================================================================

import {
  aguardaValidacao,
  podeEditarAtendimento,
  podeRemarcar,
  validarTransicao,
} from '../domain/atendimento'
import { pacientesVisiveis } from '../domain/consultas'
import { PERFIS, dentroDoEscopo, escopoDe, pode } from '../domain/perfis'
import {
  RE_EMAIL,
  cpfValido,
  dataValida,
  formatarCep,
  formatarCpf,
  formatarTelefone,
  idadeEm,
  soDigitos,
  telefoneValido,
} from '../domain/validacao'
import { POLITICAS } from '../domain/politicas'
import type {
  Anamnese,
  Anexo,
  Atendimento,
  Documento,
  Especialidade,
  Face,
  Paciente,
  Perfil,
  Procedimento,
  RegistroOdonto,
  StatusAtendimento,
  TipoAnexo,
  TipoDocumento,
  Usuario,
} from '../domain/types'
import { CONDICOES, FACES, TIPO_DOCUMENTO_PREFIXO, agoraISO, dataISO, somarDias } from './constants'
import { getState, setState, toast, usuarioAtual } from './estado'
import type { State } from './estado'
import { minutos } from './utils'

const nextId = (a: { id: number }[]) => a.reduce((m, x) => (x.id > m ? x.id : m), 0) + 1
const agora = () => agoraISO()

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/
const RE_HORA = /^\d{2}:\d{2}$/

/** Numeração FDI: permanentes 11–48, decíduos 51–85. */
function dentePermitido(n: number): boolean {
  if (!Number.isInteger(n)) return false
  const q = Math.floor(n / 10), d = n % 10
  return (q >= 1 && q <= 4 && d >= 1 && d <= 8) || (q >= 5 && q <= 8 && d >= 1 && d <= 5)
}

/** Senha mínima exigida em criação/redefinição (o hash é feito no servidor). */
export const SENHA_MIN = 8

/** Tamanho mínimo do motivo de uma retificação/correção clínica. */
export const MOTIVO_MIN = 10

export function auditar(acao: string, entidade: string, entidadeId: number, detalhe?: string) {
  const ator = usuarioAtual()
  setState((st) => ({
    auditoria: [
      { id: nextId(st.auditoria), em: agora(), usuarioId: ator.id, acao, entidade, entidadeId, detalhe },
      ...st.auditoria,
    ],
  }))
}

const negar = (msg: string): false => {
  toast(msg)
  return false
}

/**
 * Descobre a especialidade do registro clínico: a do atendimento quando existe;
 * senão a do próprio usuário (aluno/professor com escopo único).
 */
export function especialidadeDoContexto(
  s: State,
  ator: Usuario,
  atendimentoId?: number,
  especialidadeId?: number,
): number | null {
  if (atendimentoId) {
    const a = s.atendimentos.find((x) => x.id === atendimentoId)
    if (a) return a.especialidadeId
  }
  if (especialidadeId) return especialidadeId
  const escopo = escopoDe(ator)
  if (escopo.tipo === 'especialidades' && escopo.ids.length === 1) return escopo.ids[0]
  return null
}

/**
 * Garante que o registro clínico aponta para um paciente que o ator enxerga e,
 * se houver atendimento, que ele é DESTE paciente. Devolve a mensagem de erro.
 */
function vinculoClinicoInvalido(
  s: State,
  ator: Usuario,
  pacienteId: number,
  atendimentoId?: number,
): string | null {
  const paciente = s.pacientes.find((p) => p.id === pacienteId)
  if (!paciente) return 'Paciente não encontrado.'
  if (!pacientesVisiveis(ator, [paciente], s.atendimentos).length)
    return 'Paciente fora da sua especialidade.'
  if (atendimentoId !== undefined && atendimentoId !== null) {
    const a = s.atendimentos.find((x) => x.id === atendimentoId)
    if (!a || a.pacienteId !== pacienteId) return 'Atendimento não pertence a este paciente.'
  }
  return null
}

/** Atendimento em cadeira do usuário logado (para vincular registros clínicos). */
export function atendimentoEmCursoDo(
  s: State,
  ator: Usuario,
  pacienteId: number,
): Atendimento | undefined {
  return s.atendimentos.find(
    (a) =>
      a.pacienteId === pacienteId &&
      a.status === 'EM' &&
      (a.alunoId === ator.id || a.supervisorId === ator.id),
  )
}

// ---------------------------------------------------------------------------
// Fluxo de atendimento
// ---------------------------------------------------------------------------

export function moverStatus(id: number, para: StatusAtendimento, motivo?: string): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  const a = s.atendimentos.find((x) => x.id === id)
  if (!a) return negar('Atendimento não encontrado.')
  if (a.status === para) return true
  const motivoLimpo = typeof motivo === 'string' ? motivo.trim().slice(0, 300) : ''
  if (para === 'CA' && motivoLimpo.length < 3) return negar('Informe o motivo do cancelamento.')

  const temEvolucao = s.evolucoes.some((e) => e.atendimentoId === a.id)
  const temProcedimento = a.procedimentos.length > 0
  const atorOcupado = s.atendimentos.some(
    (x) =>
      x.id !== a.id &&
      x.status === 'EM' &&
      (x.alunoId === ator.id || x.supervisorId === ator.id),
  )

  const r = validarTransicao(a, para, { ator, temEvolucao, temProcedimento, atorOcupado })
  if (!r.ok) return negar(r.motivo)

  // FI → EM: o aluno assume o atendimento; o professor assume como responsável.
  let alunoId = a.alunoId
  let supervisorId = a.supervisorId
  if (para === 'EM') {
    if (ator.perfil === 'ALUNO') {
      alunoId = ator.id
      supervisorId = ator.supervisorId ?? undefined
    } else if (ator.perfil === 'PROFESSOR' || ator.perfil === 'ADMIN') {
      // Professor/admin que chamam o paciente ficam como responsáveis pelo atendimento.
      supervisorId = ator.id
      alunoId = a.alunoId ?? ator.id
    }
  }

  setState((st) => ({
    atendimentos: st.atendimentos.map((x) =>
      x.id !== id
        ? x
        : {
            ...x,
            status: para,
            alunoId,
            supervisorId,
            iniciadoEm: para === 'EM' ? agora() : x.iniciadoEm,
            concluidoEm: para === 'CO' ? agora() : para === 'EM' ? undefined : x.concluidoEm,
            // Professor/admin que concluem já deixam validado; aluno/recepção, não.
            validadoPorId: para === 'CO' ? (r.pendenteValidacao ? undefined : ator.id) : x.validadoPorId,
            validadoEm: para === 'CO' ? (r.pendenteValidacao ? undefined : agora()) : x.validadoEm,
            motivoCancelamento: para === 'CA' ? motivoLimpo : x.motivoCancelamento,
          },
    ),
  }))

  auditar('atendimento.status', 'atendimento', id, `${a.status} → ${para}${para === 'CA' ? ` (${motivoLimpo})` : ''}`)
  if (para === 'CO' && r.pendenteValidacao) {
    toast('Atendimento concluído. Aguardando validação do professor supervisor.')
  } else {
    toast(`Atendimento de ${nomePaciente(s, a.pacienteId)}: ${rotuloStatus(para)}.`)
  }
  return true
}

function nomePaciente(s: State, id: number) {
  return s.pacientes.find((p) => p.id === id)?.nome ?? 'paciente'
}

function rotuloStatus(s: StatusAtendimento) {
  return (
    { AG: 'Agendado', FI: 'Fila de espera', EM: 'Em atendimento', CO: 'Concluído', CA: 'Cancelado', FA: 'Faltou' }[
      s
    ] ?? s
  )
}

/** Professor valida a conclusão do aluno (ou reabre o atendimento). */
export function validarAtendimento(id: number, reabrir = false): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'clinica.validar')) return negar('Somente professor supervisor ou admin podem validar.')
  const a = s.atendimentos.find((x) => x.id === id)
  if (!a) return negar('Atendimento não encontrado.')
  if (!dentroDoEscopo(ator, a.especialidadeId))
    return negar('Atendimento fora da sua especialidade.')

  if (reabrir) {
    setState((st) => ({
      atendimentos: st.atendimentos.map((x) =>
        x.id === id ? { ...x, status: 'EM', concluidoEm: undefined, validadoPorId: undefined, validadoEm: undefined } : x,
      ),
    }))
    auditar('atendimento.reabrir', 'atendimento', id, 'Reabertura para correção')
    toast('Atendimento reaberto para correção.')
    return true
  }

  if (!aguardaValidacao(a)) return negar('Este atendimento não está pendente de validação.')
  setState((st) => ({
    atendimentos: st.atendimentos.map((x) =>
      x.id === id ? { ...x, validadoPorId: ator.id, validadoEm: agora() } : x,
    ),
  }))
  auditar('clinica.validar', 'atendimento', id, 'Validação da conclusão')
  toast('Atendimento validado.')
  return true
}

export interface NovoAtendimento {
  pacienteId: number
  especialidadeId: number
  alunoId?: number
  data: string
  hora: string
  procedimentoId?: number
  /** Retorno de um atendimento concluído (mesmo paciente e especialidade). */
  retornoDeId?: number
}

interface AgendamentoOk {
  dur: number
  proc?: Procedimento
  aluno?: Usuario
}

/**
 * Regras comuns de agendar e remarcar: escopo, procedimento e responsável da
 * especialidade, e nenhum choque de horário (do responsável nem do paciente).
 */
function validarAgendamento(
  s: State,
  ator: Usuario,
  d: NovoAtendimento,
  opts: { ignorarId?: number; duracaoAtual?: number } = {},
): string | AgendamentoOk {
  if (!d || !RE_DATA.test(String(d.data)) || !dataValida(String(d.data)) || !RE_HORA.test(String(d.hora)))
    return 'Informe data e horário válidos.'
  if (!dentroDoEscopo(ator, d.especialidadeId)) return 'Você só pode agendar na sua especialidade.'
  const esp = s.especialidades.find((e) => e.id === d.especialidadeId)
  if (!esp || !esp.ativa) return 'Especialidade inválida ou inativa.'
  const paciente = s.pacientes.find((p) => p.id === d.pacienteId)
  if (!paciente) return 'Paciente não encontrado.'
  if (!paciente.ativo) return 'Paciente arquivado. Reative o cadastro antes de agendar.'
  if (ator.perfil === 'ALUNO' && !pacientesVisiveis(ator, [paciente], s.atendimentos).length)
    return 'Paciente fora da sua especialidade.'

  const proc = d.procedimentoId ? s.procedimentos.find((p) => p.id === d.procedimentoId && p.ativo) : undefined
  if (d.procedimentoId && !proc) return 'Procedimento não encontrado.'
  if (proc && proc.especialidadeId !== d.especialidadeId)
    return 'O procedimento escolhido pertence a outra especialidade.'
  const dur = proc?.duracaoMin ?? opts.duracaoAtual ?? 30

  const aluno = d.alunoId ? s.usuarios.find((u) => u.id === d.alunoId) : undefined
  if (d.alunoId && (!aluno || !aluno.ativo)) return 'Responsável não encontrado ou inativo.'
  if (aluno && !aluno.especialidadeIds.includes(d.especialidadeId))
    return `${aluno.nome} não atua nesta especialidade.`

  const choca = (x: Atendimento) =>
    x.id !== opts.ignorarId &&
    x.data === d.data &&
    x.status !== 'CA' &&
    x.status !== 'FA' &&
    minutos(x.hora) < minutos(d.hora) + dur &&
    minutos(d.hora) < minutos(x.hora) + x.duracaoMin

  if (aluno) {
    const c = s.atendimentos.find((x) => x.alunoId === aluno.id && choca(x))
    if (c) return `Conflito: ${aluno.nome} já tem atendimento às ${c.hora}.`
  }
  const cp = s.atendimentos.find((x) => x.pacienteId === d.pacienteId && choca(x))
  if (cp) return `Conflito: o paciente já tem atendimento às ${cp.hora} neste dia.`

  return { dur, proc, aluno }
}

export function criarAtendimento(d: NovoAtendimento): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'agenda.criar')) return negar('Seu perfil não pode agendar.')

  // Aluno só agenda (retorno) em seu próprio nome.
  if (d && ator.perfil === 'ALUNO') d = { ...d, alunoId: ator.id }

  const r = validarAgendamento(s, ator, d)
  if (typeof r === 'string') return negar(r)

  let retornoDeId: number | undefined
  if (d.retornoDeId) {
    const origem = s.atendimentos.find((x) => x.id === Number(d.retornoDeId))
    if (!origem || origem.pacienteId !== d.pacienteId || origem.especialidadeId !== d.especialidadeId)
      return negar('O retorno precisa ser do mesmo paciente e da mesma especialidade.')
    retornoDeId = origem.id
    if (String(d.data) < dataISO()) return negar('O retorno precisa ser a partir de hoje.')
  }

  const id = nextId(s.atendimentos)
  setState((st) => ({
    atendimentos: [
      ...st.atendimentos,
      {
        id,
        pacienteId: d.pacienteId,
        especialidadeId: d.especialidadeId,
        alunoId: r.aluno?.id,
        supervisorId: r.aluno?.supervisorId ?? undefined,
        data: d.data,
        hora: d.hora,
        duracaoMin: r.dur,
        status: 'AG',
        procedimentos: r.proc ? [r.proc.nome] : [],
        criadoPorId: ator.id,
        criadoEm: agora(),
        retornoDeId,
      },
    ],
  }))
  auditar('agenda.criar', 'atendimento', id, `${d.data} ${d.hora}${retornoDeId ? ` (retorno do #${retornoDeId})` : ''}`)
  const [aa, mm, dd] = String(d.data).split('-')
  toast(retornoDeId ? `Retorno agendado para ${dd}/${mm}/${aa} às ${d.hora}.` : 'Atendimento agendado.')
  return true
}

/**
 * Paciente já chegou (fila) ou está em cadeira: só muda o responsável e a
 * observação. Data, horário e especialidade ficam como estão.
 */
function editarEmAndamento(
  s: State,
  ator: Usuario,
  a: Atendimento,
  d: { data?: string; hora?: string; alunoId?: number; observacoes?: string },
): boolean {
  if (!podeEditarAtendimento(ator, a)) return negar('Você não pode editar este atendimento.')
  if ((d.data && d.data !== a.data) || (d.hora && d.hora !== a.hora))
    return negar('O paciente já chegou: data e horário não mudam mais. Troque só o responsável.')

  const novoId = d.alunoId ? Number(d.alunoId) : undefined
  if (a.status === 'EM' && !novoId) return negar('Atendimento em cadeira precisa de um responsável.')
  const novo = novoId ? s.usuarios.find((u) => u.id === novoId) : undefined
  if (novoId && (!novo || !novo.ativo || (novo.perfil !== 'ALUNO' && novo.perfil !== 'PROFESSOR' && novo.perfil !== 'ADMIN')))
    return negar('Escolha um aluno ou professor ativo.')
  if (novo && novo.perfil !== 'ADMIN' && !novo.especialidadeIds.includes(a.especialidadeId))
    return negar(`${novo.nome} não atua nesta especialidade.`)
  if (novo && a.status === 'EM' && novo.id !== a.alunoId) {
    const ocupado = s.atendimentos.some(
      (x) => x.id !== a.id && x.status === 'EM' && (x.alunoId === novo.id || x.supervisorId === novo.id),
    )
    if (ocupado) return negar(`${novo.nome} já está com outro paciente em atendimento.`)
  }

  // Supervisor: o próprio professor/admin; para aluno, o supervisor dele (ou mantém o atual).
  const supervisorId = !novo
    ? a.supervisorId
    : novo.perfil === 'ALUNO'
      ? (novo.supervisorId ?? a.supervisorId)
      : novo.id
  const obs = typeof d.observacoes === 'string' ? d.observacoes.trim().slice(0, 500) : a.observacoes
  const antes = s.usuarios.find((u) => u.id === a.alunoId)?.nome ?? 'sem responsável'

  setState((st) => ({
    atendimentos: st.atendimentos.map((x) =>
      x.id === a.id ? { ...x, alunoId: novo?.id, supervisorId, observacoes: obs || undefined } : x,
    ),
  }))
  const mudou = novo?.id !== a.alunoId
  auditar(
    'atendimento.editar',
    'atendimento',
    a.id,
    mudou ? `Responsável: ${antes} → ${novo?.nome ?? 'sem responsável'}` : 'Observação alterada',
  )
  toast(mudou ? `Responsável alterado para ${novo?.nome ?? 'ninguém (definir ao chamar)'}.` : 'Atendimento atualizado.')
  return true
}

/**
 * Remarca/edita um atendimento ainda "Agendado": data, horário, responsável e
 * procedimento previsto. Paciente e especialidade não mudam (para isso,
 * cancele e agende de novo).
 */
export function editarAtendimento(
  id: number,
  d: { data: string; hora: string; alunoId?: number; procedimentoId?: number; observacoes?: string },
): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  const a = s.atendimentos.find((x) => x.id === id)
  if (!a) return negar('Atendimento não encontrado.')
  if (!d || typeof d !== 'object') return negar('Dados inválidos.')
  if (a.status === 'FI' || a.status === 'EM') return editarEmAndamento(s, ator, a, d)
  if (a.status !== 'AG') return negar('Atendimento encerrado não pode ser editado.')
  if (!podeRemarcar(ator, a)) return negar('Você não pode remarcar este atendimento.')
  if (String(d.data) < dataISO()) return negar('Escolha uma data a partir de hoje.')

  // Aluno não troca o responsável: o atendimento continua sendo dele.
  const alunoId = ator.perfil === 'ALUNO' ? a.alunoId : d.alunoId ? Number(d.alunoId) : undefined
  const procedimentoId = d.procedimentoId ? Number(d.procedimentoId) : undefined
  const r = validarAgendamento(
    s,
    ator,
    { pacienteId: a.pacienteId, especialidadeId: a.especialidadeId, alunoId, data: d.data, hora: d.hora, procedimentoId },
    { ignorarId: a.id, duracaoAtual: a.duracaoMin },
  )
  if (typeof r === 'string') return negar(r)

  const obs = typeof d.observacoes === 'string' ? d.observacoes.trim().slice(0, 500) : a.observacoes
  setState((st) => ({
    atendimentos: st.atendimentos.map((x) =>
      x.id !== id
        ? x
        : {
            ...x,
            data: d.data,
            hora: d.hora,
            alunoId: r.aluno?.id,
            supervisorId: r.aluno?.supervisorId ?? (r.aluno ? x.supervisorId : undefined),
            duracaoMin: r.dur,
            procedimentos: r.proc ? [r.proc.nome] : x.procedimentos,
            observacoes: obs || undefined,
          },
    ),
  }))
  const mudouData = a.data !== d.data || a.hora !== d.hora
  auditar(
    'agenda.remarcar',
    'atendimento',
    id,
    mudouData ? `${a.data} ${a.hora} → ${d.data} ${d.hora}` : 'Dados do agendamento alterados',
  )
  const [aa, mm, dd] = d.data.split('-')
  toast(mudouData ? `Atendimento remarcado para ${dd}/${mm}/${aa} às ${d.hora}.` : 'Agendamento atualizado.')
  return true
}

// ---------------------------------------------------------------------------
// Procedimentos realizados no atendimento (necessários para concluir)
// ---------------------------------------------------------------------------

function atendimentoEditavel(s: State, ator: Usuario, atendimentoId: number): Atendimento | string {
  if (!pode(ator, 'clinica.editar')) return 'Seu perfil não edita prontuário.'
  const a = s.atendimentos.find((x) => x.id === atendimentoId)
  if (!a) return 'Atendimento não encontrado.'
  if (!dentroDoEscopo(ator, a.especialidadeId)) return 'Atendimento fora da sua especialidade.'
  if (a.status !== 'EM') return 'Procedimentos só podem ser registrados com o paciente em atendimento.'
  if (ator.perfil === 'ALUNO' && a.alunoId !== undefined && a.alunoId !== ator.id)
    return 'Somente o aluno responsável registra procedimentos neste atendimento.'
  return a
}

export function registrarProcedimento(atendimentoId: number, procedimentoId: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  const a = atendimentoEditavel(s, ator, atendimentoId)
  if (typeof a === 'string') return negar(a)
  const proc = s.procedimentos.find((p) => p.id === procedimentoId && p.ativo)
  if (!proc) return negar('Procedimento não encontrado.')
  if (proc.especialidadeId !== a.especialidadeId)
    return negar('Este procedimento é de outra especialidade.')
  if (a.procedimentos.length >= 20) return negar('Limite de procedimentos por atendimento atingido.')

  setState((st) => ({
    atendimentos: st.atendimentos.map((x) =>
      x.id === a.id ? { ...x, procedimentos: [...x.procedimentos, proc.nome] } : x,
    ),
  }))
  auditar('atendimento.procedimento', 'atendimento', a.id, `+ ${proc.nome}`)
  toast(`Procedimento registrado: ${proc.nome}.`)
  return true
}

export function removerProcedimento(atendimentoId: number, indice: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  const a = atendimentoEditavel(s, ator, atendimentoId)
  if (typeof a === 'string') return negar(a)
  const nome = a.procedimentos[indice]
  if (!Number.isInteger(indice) || nome === undefined) return negar('Procedimento não encontrado.')

  setState((st) => ({
    atendimentos: st.atendimentos.map((x) =>
      x.id === a.id ? { ...x, procedimentos: x.procedimentos.filter((_, i) => i !== indice) } : x,
    ),
  }))
  auditar('atendimento.procedimento', 'atendimento', a.id, `− ${nome}`)
  toast(`Procedimento removido: ${nome}.`)
  return true
}

// ---------------------------------------------------------------------------
// Cadastros
// ---------------------------------------------------------------------------

/** Campos de anamnese aceitos no cadastro (lista separada por vírgula em `v.anamnese`). */
const CAMPOS_ANAMNESE: (keyof Anamnese)[] = [
  'hipertenso',
  'diabetico',
  'fumante',
  'gestante',
  'cardiopata',
  'anticoagulante',
  'hemorragia',
]

const texto = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/**
 * Valida e normaliza os dados do paciente (cadastro e edição).
 * Devolve a mensagem de erro ou os campos prontos para gravar.
 */
function dadosPaciente(
  s: State,
  v: Record<string, string>,
  atual?: Paciente,
): string | Omit<Paciente, 'id' | 'criadoEm' | 'criadoPorId' | 'ativo'> {
  if (!v || typeof v !== 'object') return 'Dados inválidos.'
  const nome = texto(v.nome, 120)
  if (nome.length < 3) return 'Informe o nome completo do paciente.'

  const nascimento = texto(v.nascimento, 10)
  if (!dataValida(nascimento)) return 'Informe uma data de nascimento válida.'
  const hoje = dataISO()
  if (nascimento > hoje) return 'A data de nascimento não pode ser no futuro.'
  const anos = idadeEm(nascimento, hoje)
  if (anos > 120) return 'Confira a data de nascimento.'

  // CPF: opcional (ex.: criança sem documento), mas se vier precisa ser válido e único.
  const cpfDigitos = soDigitos(v.cpf)
  let cpf = atual?.cpf ?? '—'
  if (cpfDigitos) {
    // Na edição, um CPF antigo que não mudou é mantido como está (dados legados).
    const inalterado = !!atual && soDigitos(atual.cpf) === cpfDigitos
    if (!inalterado && !cpfValido(cpfDigitos)) return 'CPF inválido — confira os números.'
    cpf = inalterado ? atual!.cpf : formatarCpf(cpfDigitos)
    const dono = s.pacientes.find((p) => soDigitos(p.cpf) === cpfDigitos && p.id !== atual?.id)
    if (dono) return `Já existe um paciente com este CPF (${dono.nome}).`
  } else if (!atual) {
    cpf = '—'
  } else if (soDigitos(atual.cpf)) {
    cpf = '—' // edição apagou o CPF
  }

  const telefoneDig = soDigitos(v.telefone)
  if (!telefoneValido(telefoneDig)) return 'Informe um telefone com DDD.'
  const whatsDig = soDigitos(v.whatsapp)
  if (whatsDig && !telefoneValido(whatsDig)) return 'WhatsApp inválido — use DDD + número.'

  const responsavel = texto(v.responsavel, 120)
  if (anos < 18 && responsavel.length < 3) return 'Paciente menor de idade: informe o responsável legal.'

  const marcados = new Set(texto(v.anamnese, 300).split(',').map((x) => x.trim()))
  const anamnese: Anamnese = {}
  for (const c of CAMPOS_ANAMNESE) if (marcados.has(c)) anamnese[c] = true

  return {
    nome,
    cpf,
    rg: texto(v.rg, 30) || undefined,
    sexo: texto(v.sexo, 30) || undefined,
    nascimento,
    telefone: formatarTelefone(telefoneDig),
    whatsapp: whatsDig ? formatarTelefone(whatsDig) : undefined,
    cep: soDigitos(v.cep) ? formatarCep(v.cep) : undefined,
    endereco: texto(v.endereco, 250) || '—',
    alergias: texto(v.alergias, 250) || 'Nenhuma',
    observacoes: texto(v.observacoes, 1000) || '—',
    responsavel: responsavel || undefined,
    anamnese,
  }
}

export function criarPaciente(v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'paciente.criar')) return negar('Seu perfil não pode cadastrar pacientes.')
  const d = dadosPaciente(s, v)
  if (typeof d === 'string') return negar(d)

  const id = nextId(s.pacientes)
  setState((st) => ({
    pacientes: [...st.pacientes, { id, ...d, criadoEm: agora(), criadoPorId: ator.id, ativo: true }],
  }))
  auditar('paciente.criar', 'paciente', id, d.nome)
  toast('Paciente cadastrado.')
  return true
}

export function editarPaciente(id: number, v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'paciente.editar')) return negar('Seu perfil não pode editar pacientes.')
  const atual = s.pacientes.find((p) => p.id === id)
  if (!atual) return negar('Paciente não encontrado.')
  const d = dadosPaciente(s, v, atual)
  if (typeof d === 'string') return negar(d)

  setState((st) => ({ pacientes: st.pacientes.map((p) => (p.id === id ? { ...p, ...d } : p)) }))
  // O cadastro é editável, mas a trilha guarda o valor anterior dos campos de
  // saúde: uma alergia apagada continua rastreável.
  const mudancas: string[] = []
  if (atual.alergias !== d.alergias) mudancas.push(`alergias: "${atual.alergias}" → "${d.alergias}"`)
  if (atual.observacoes !== d.observacoes) mudancas.push('observações alteradas')
  const antes = atual.anamnese ?? {}
  const depois = d.anamnese ?? {}
  for (const k of CAMPOS_ANAMNESE)
    if (!!antes[k] !== !!depois[k]) mudancas.push(`${k}: ${antes[k] ? 'sim' : 'não'} → ${depois[k] ? 'sim' : 'não'}`)
  auditar('paciente.editar', 'paciente', id, [d.nome, ...mudancas].join(' · '))
  toast('Cadastro do paciente atualizado.')
  return true
}

/**
 * LGPD: paciente nunca é apagado (o prontuário tem guarda mínima de 20 anos).
 * Arquivar tira o paciente das listas e da agenda; o histórico fica intacto.
 */
export function arquivarPaciente(id: number, motivoInformado: string): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'paciente.arquivar')) return negar('Somente a coordenação arquiva pacientes.')
  const p = s.pacientes.find((x) => x.id === id)
  if (!p) return negar('Paciente não encontrado.')
  if (!p.ativo) return negar('Paciente já está arquivado.')
  const motivo = texto(motivoInformado, 300)
  if (motivo.length < MOTIVO_MIN) return negar(`Informe o motivo (mínimo ${MOTIVO_MIN} caracteres).`)
  if (s.atendimentos.some((a) => a.pacienteId === id && (a.status === 'FI' || a.status === 'EM')))
    return negar('O paciente está na fila ou em atendimento. Encerre antes de arquivar.')
  const futuros = s.atendimentos.filter((a) => a.pacienteId === id && a.status === 'AG')
  setState((st) => ({
    pacientes: st.pacientes.map((x) => (x.id === id ? { ...x, ativo: false } : x)),
    atendimentos: st.atendimentos.map((a) =>
      a.pacienteId === id && a.status === 'AG'
        ? { ...a, status: 'CA' as const, motivoCancelamento: 'Paciente arquivado' }
        : a,
    ),
  }))
  auditar('paciente.arquivar', 'paciente', id, `${motivo}${futuros.length ? ` · ${futuros.length} agendamento(s) cancelado(s)` : ''}`)
  toast(`Paciente arquivado. O prontuário fica guardado por ${POLITICAS.retencaoProntuarioAnos} anos.`)
  return true
}

export function reativarPaciente(id: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'paciente.arquivar')) return negar('Somente a coordenação reativa pacientes.')
  const p = s.pacientes.find((x) => x.id === id)
  if (!p || p.ativo) return negar('Paciente não está arquivado.')
  setState((st) => ({ pacientes: st.pacientes.map((x) => (x.id === id ? { ...x, ativo: true } : x)) }))
  auditar('paciente.reativar', 'paciente', id)
  toast('Paciente reativado.')
  return true
}

/** Valida e normaliza os dados de um usuário da equipe (cadastro e edição). */
function dadosUsuario(
  s: State,
  ator: Usuario,
  v: Record<string, string>,
  atual?: Usuario,
): string | Pick<Usuario, 'nome' | 'email' | 'perfil' | 'cro' | 'matricula' | 'especialidadeIds' | 'supervisorId' | 'telefone'> {
  if (!v || typeof v !== 'object') return 'Dados inválidos.'
  const nome = texto(v.nome, 120)
  const email = texto(v.email, 160).toLowerCase()
  if (nome.length < 3 || !email) return 'Nome e e-mail são obrigatórios.'
  if (!RE_EMAIL.test(email)) return 'E-mail inválido.'
  if (s.usuarios.some((u) => u.email.toLowerCase() === email && u.id !== atual?.id))
    return 'Já existe um usuário com este e-mail.'

  const perfil = (v.perfil || atual?.perfil || 'ALUNO') as Perfil
  if (!PERFIS.includes(perfil)) return 'Perfil inválido.'
  if (atual && atual.id === ator.id && perfil !== atual.perfil)
    return 'Você não pode alterar o seu próprio perfil de acesso.'

  const clinico = perfil === 'ALUNO' || perfil === 'PROFESSOR'
  const especialidadeIds = clinico
    ? [...new Set(String(v.especialidades ?? '').split(',').map(Number))].filter((n) =>
        s.especialidades.some((e) => e.id === n),
      )
    : []
  if (clinico && !especialidadeIds.length) return 'Aluno e professor precisam de ao menos uma especialidade.'

  let supervisorId: number | null = null
  if (perfil === 'ALUNO') {
    supervisorId = Number(v.supervisorId) || null
    const sup = s.usuarios.find((u) => u.id === supervisorId)
    if (POLITICAS.validacaoSupervisor !== 'dispensada' && !sup)
      return 'Escolha o professor supervisor do aluno.'
    if (sup && (sup.perfil !== 'PROFESSOR' || !sup.ativo)) return 'O supervisor precisa ser um professor ativo.'
    if (sup && !sup.especialidadeIds.some((e) => especialidadeIds.includes(e)))
      return 'O supervisor precisa atuar em ao menos uma especialidade do aluno.'
  }

  const telefoneDig = soDigitos(v.telefone)
  if (telefoneDig && !telefoneValido(telefoneDig)) return 'Telefone inválido — use DDD + número.'

  return {
    nome,
    email,
    perfil,
    cro: clinico ? texto(v.cro, 30) || undefined : undefined,
    matricula: perfil === 'ALUNO' ? texto(v.matricula, 30) || undefined : undefined,
    especialidadeIds,
    supervisorId,
    telefone: telefoneDig ? formatarTelefone(telefoneDig) : undefined,
  }
}

export function criarUsuario(v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'usuario.gerenciar')) return negar('Somente o administrador gerencia usuários.')
  const d = dadosUsuario(s, ator, v)
  if (typeof d === 'string') return negar(d)
  if (typeof v.senha !== 'string' || v.senha.length < SENHA_MIN)
    return negar(`A senha inicial precisa de ao menos ${SENHA_MIN} caracteres.`)

  const id = nextId(s.usuarios)
  setState((st) => ({ usuarios: [...st.usuarios, { id, ...d, ativo: true, criadoEm: agora() }] }))
  auditar('usuario.criar', 'usuario', id, `${d.perfil}: ${d.nome}`)
  toast('Usuário criado. No primeiro acesso ele deverá trocar a senha.')
  return true
}

export function editarUsuario(id: number, v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'usuario.gerenciar')) return negar('Somente o administrador gerencia usuários.')
  const atual = s.usuarios.find((u) => u.id === id)
  if (!atual) return negar('Usuário não encontrado.')
  const d = dadosUsuario(s, ator, v, atual)
  if (typeof d === 'string') return negar(d)

  setState((st) => ({ usuarios: st.usuarios.map((u) => (u.id === id ? { ...u, ...d } : u)) }))
  auditar('usuario.editar', 'usuario', id, `${d.perfil}: ${d.nome}`)
  toast('Usuário atualizado.')
  return true
}

/**
 * Admin define uma nova senha provisória para outro usuário. A regra (quem
 * pode, tamanho mínimo, auditoria) fica aqui; o hash é gravado pelo servidor.
 */
export function redefinirSenha(usuarioId: number, senha: string): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'usuario.gerenciar')) return negar('Somente o administrador redefine senhas.')
  const u = s.usuarios.find((x) => x.id === usuarioId)
  if (!u) return negar('Usuário não encontrado.')
  if (typeof senha !== 'string' || senha.length < SENHA_MIN)
    return negar(`A senha provisória precisa de ao menos ${SENHA_MIN} caracteres.`)
  auditar('usuario.senha', 'usuario', usuarioId, 'Senha redefinida pelo administrador')
  toast(`Senha de ${u.nome} redefinida. Ela deverá ser trocada no próximo acesso.`)
  return true
}

export function alternarAtivoUsuario(id: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'usuario.gerenciar')) return negar('Somente o administrador gerencia usuários.')
  if (id === ator.id) return negar('Você não pode desativar o seu próprio usuário.')

  const u = s.usuarios.find((x) => x.id === id)
  if (!u) return negar('Usuário não encontrado.')

  setState((st) => ({
    usuarios: st.usuarios.map((x) => (x.id === id ? { ...x, ativo: !x.ativo } : x)),
  }))
  auditar('usuario.status', 'usuario', id, u.ativo ? 'desativado' : 'ativado')
  toast(`Usuário ${u.ativo ? 'desativado' : 'ativado'}.`)
  return true
}

export function criarEspecialidade(v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'especialidade.gerenciar')) return negar('Somente o administrador gerencia especialidades.')
  if (!v || typeof v.nome !== 'string' || typeof v.sigla !== 'string' || !v.nome.trim() || !v.sigla.trim())
    return negar('Informe nome e sigla.')

  const id = nextId(s.especialidades)
  setState((st) => ({
    especialidades: [...st.especialidades, { id, nome: v.nome.trim(), sigla: v.sigla.trim().toUpperCase(), ativa: true }],
  }))
  auditar('especialidade.criar', 'especialidade', id, v.nome)
  toast('Especialidade criada.')
  return true
}

export function alternarEspecialidadeAtiva(id: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'especialidade.gerenciar')) return negar('Somente o administrador gerencia especialidades.')
  setState((st) => ({
    especialidades: st.especialidades.map((e) => (e.id === id ? { ...e, ativa: !e.ativa } : e)),
  }))
  auditar('especialidade.status', 'especialidade', id)
  toast('Especialidade atualizada.')
  return true
}

export function criarProcedimento(v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'procedimento.gerenciar')) return negar('Somente o administrador gerencia procedimentos.')
  if (!v || typeof v.nome !== 'string' || !v.nome.trim()) return negar('Informe o nome do procedimento.')
  const espId = Number(v.especialidadeId)
  if (!s.especialidades.some((e) => e.id === espId)) return negar('Escolha uma especialidade válida.')

  const id = nextId(s.procedimentos)
  setState((st) => ({
    procedimentos: [
      ...st.procedimentos,
      {
        id,
        nome: v.nome.trim(),
        codigo: v.codigo || '—',
        especialidadeId: espId,
        valor: Number(v.valor) || 0,
        duracaoMin: Number(v.duracaoMin) || 30,
        ativo: true,
      },
    ],
  }))
  auditar('procedimento.criar', 'procedimento', id, v.nome)
  toast('Procedimento cadastrado.')
  return true
}

// ---------------------------------------------------------------------------
// Prontuário
// ---------------------------------------------------------------------------

export function registrarCondicao(
  pacienteId: number,
  dente: number,
  condicao: RegistroOdonto['condicao'],
  face: Face,
  opts?: { atendimentoId?: number; especialidadeId?: number; motivo?: string },
): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'clinica.editar')) return negar('Seu perfil não edita prontuário.')
  if (!CONDICOES[condicao] || !FACES.includes(face)) return negar('Condição ou face inválida.')
  if (!dentePermitido(dente)) return negar('Número de dente inválido (FDI).')

  const atendimentoId = opts?.atendimentoId
  const invalido = vinculoClinicoInvalido(s, ator, pacienteId, atendimentoId)
  if (invalido) return negar(invalido)
  const at = atendimentoId ? s.atendimentos.find((x) => x.id === atendimentoId) : undefined
  if (!at || at.status !== 'EM')
    return negar('O odontograma só recebe registro com o paciente em atendimento.')
  const especialidadeId = especialidadeDoContexto(s, ator, atendimentoId, opts?.especialidadeId)
  if (!especialidadeId) return negar('Selecione o atendimento antes de registrar no odontograma.')
  if (!dentroDoEscopo(ator, especialidadeId))
    return negar('Este dente pertence a outra especialidade.')

  const ultimo = s.registros.find(
    (r) => r.pacienteId === pacienteId && r.dente === dente && r.face === face && r.especialidadeId === especialidadeId,
  )
  const anterior = ultimo?.condicao
  // Trocar o que já foi lançado NESTE atendimento é correção de lançamento:
  // o registro errado fica no histórico e a correção precisa dizer por quê.
  const motivo = texto(opts?.motivo, 300)
  const ehCorrecao = !!ultimo && ultimo.atendimentoId === atendimentoId && ultimo.condicao !== condicao
  if (ehCorrecao && motivo.length < MOTIVO_MIN)
    return negar('Este dente já foi registrado neste atendimento. Informe o motivo da correção.')

  setState((st) => ({
    registros: [
      {
        id: nextId(st.registros),
        pacienteId,
        atendimentoId,
        especialidadeId,
        dente,
        face,
        condicao,
        anterior: anterior && anterior !== condicao ? anterior : undefined,
        motivo: ehCorrecao ? motivo : undefined,
        autorId: ator.id,
        criadoEm: agora(),
      },
      ...st.registros,
    ],
  }))
  auditar(
    ehCorrecao ? 'clinica.odontograma.correcao' : 'clinica.odontograma',
    'paciente',
    pacienteId,
    `Dente ${dente} ${face}: ${anterior ?? '—'} → ${condicao}${ehCorrecao ? ` (motivo: ${motivo})` : ''}`,
  )
  toast(`Dente ${dente}: condição registrada.`)
  return true
}

export function salvarEvolucao(
  pacienteId: number,
  texto: string,
  atendimentoId?: number,
  especialidadeId?: number,
): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'clinica.editar')) return negar('Seu perfil não edita prontuário.')
  if (typeof texto !== 'string' || !texto.trim()) return negar('Escreva a evolução antes de salvar.')
  const invalido = vinculoClinicoInvalido(s, ator, pacienteId, atendimentoId)
  if (invalido) return negar(invalido)

  // Evolução nova só com o paciente em cadeira. Depois que o atendimento
  // encerra, o que for acrescentado entra como adendo (com motivo).
  const at = atendimentoId ? s.atendimentos.find((x) => x.id === atendimentoId) : undefined
  if (!at) return negar('Selecione o atendimento em curso para registrar a evolução.')
  if (at.status !== 'EM')
    return negar('Evolução nova só com o paciente em atendimento. Para completar um atendimento encerrado, registre um adendo.')

  const esp = especialidadeDoContexto(s, ator, atendimentoId, especialidadeId)
  if (!esp) return negar('Selecione o atendimento antes de salvar a evolução.')
  if (!dentroDoEscopo(ator, esp)) return negar('Evolução fora da sua especialidade.')

  setState((st) => ({
    evolucoes: [
      {
        id: nextId(st.evolucoes),
        pacienteId,
        atendimentoId,
        especialidadeId: esp,
        autorId: ator.id,
        texto: texto.trim(),
        criadoEm: agora(),
      },
      ...st.evolucoes,
    ],
  }))
  auditar('clinica.evolucao', 'paciente', pacienteId, `Atendimento #${atendimentoId ?? '—'}`)
  toast('Evolução salva no prontuário.')
  return true
}

export function validarEvolucao(id: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'clinica.validar')) return negar('Somente professor supervisor ou admin podem validar.')
  const e = s.evolucoes.find((x) => x.id === id)
  if (!e) return negar('Evolução não encontrada.')
  if (!dentroDoEscopo(ator, e.especialidadeId)) return negar('Evolução fora da sua especialidade.')
  if (e.validadoPorId) return negar('Esta evolução já foi validada. Para corrigir, registre um adendo.')

  setState((st) => ({
    evolucoes: st.evolucoes.map((x) =>
      x.id === id ? { ...x, validadoPorId: ator.id, validadoEm: agora() } : x,
    ),
  }))
  auditar('clinica.validar', 'evolucao', id)
  toast('Evolução validada.')
  return true
}

/**
 * Retificação de evolução: o texto assinado NUNCA é alterado. A correção entra
 * como adendo (nova evolução) que aponta para a original e traz o motivo.
 * Quem pode: o autor da original ou o supervisor/admin da especialidade.
 */
export function retificarEvolucao(id: number, novoTexto: string, motivoInformado: string): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'clinica.editar')) return negar('Seu perfil não edita prontuário.')
  const alvo = s.evolucoes.find((x) => x.id === id)
  if (!alvo) return negar('Evolução não encontrada.')
  // Adendo de adendo aponta sempre para a evolução original.
  const original = alvo.adendoDeId ? s.evolucoes.find((x) => x.id === alvo.adendoDeId) ?? alvo : alvo
  if (!dentroDoEscopo(ator, original.especialidadeId)) return negar('Evolução fora da sua especialidade.')
  if (original.autorId !== ator.id && !pode(ator, 'clinica.validar'))
    return negar('Somente o autor ou o professor supervisor podem retificar esta evolução.')
  const corpo = texto(novoTexto, 5000)
  const motivo = texto(motivoInformado, 300)
  if (!corpo) return negar('Escreva o texto do adendo.')
  if (motivo.length < MOTIVO_MIN) return negar(`Informe o motivo da retificação (mínimo ${MOTIVO_MIN} caracteres).`)

  setState((st) => ({
    evolucoes: [
      {
        id: nextId(st.evolucoes),
        pacienteId: original.pacienteId,
        atendimentoId: original.atendimentoId,
        especialidadeId: original.especialidadeId,
        autorId: ator.id,
        texto: corpo,
        criadoEm: agora(),
        adendoDeId: original.id,
        motivo,
      },
      ...st.evolucoes,
    ],
  }))
  auditar('clinica.adendo', 'paciente', original.pacienteId, `Evolução #${original.id} — motivo: ${motivo}`)
  toast('Adendo registrado. O texto original continua no prontuário.')
  return true
}

// ---------------------------------------------------------------------------
// Anexos
// ---------------------------------------------------------------------------

/** Metadados do arquivo — o binário é tratado pelo cliente/servidor. */
export interface ArquivoInfo {
  name: string
  size: number
  type: string
}

export function anexarArquivo(d: {
  pacienteId: number
  atendimentoId?: number
  tipo: TipoAnexo
  file: ArquivoInfo
  descricao?: string
  /** URL para exibir o arquivo (blob local no navegador; rota protegida no servidor). */
  url?: string
}): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'anexo.enviar')) return negar('Seu perfil não pode anexar arquivos.')
  const invalido = vinculoClinicoInvalido(s, ator, d.pacienteId, d.atendimentoId)
  if (invalido) return negar(invalido)
  if (!['TOMOGRAFIA', 'RADIOGRAFIA', 'FOTO', 'DOCUMENTO'].includes(d.tipo)) return negar('Tipo de anexo inválido.')

  const esp = especialidadeDoContexto(s, ator, d.atendimentoId)
  if (!esp) return negar('Abra um atendimento para anexar o arquivo.')
  if (!dentroDoEscopo(ator, esp)) return negar('Anexo fora da sua especialidade.')

  const limite = POLITICAS.anexos.limiteMb * 1024 * 1024
  if (d.file.size > limite) return negar(`Arquivo acima de ${POLITICAS.anexos.limiteMb} MB.`)
  if (!POLITICAS.anexos.aceitos.includes(d.file.type))
    return negar('Formato não aceito. Envie imagem, PDF ou DICOM.')

  setState((st) => ({
    anexos: [
      {
        id: nextId(st.anexos),
        pacienteId: d.pacienteId,
        atendimentoId: d.atendimentoId,
        especialidadeId: esp,
        tipo: d.tipo,
        nome: d.file.name,
        mime: d.file.type,
        tamanhoBytes: d.file.size,
        url: d.url ?? '',
        enviadoPorId: ator.id,
        enviadoEm: agora(),
        descricao: d.descricao,
      },
      ...st.anexos,
    ],
  }))
  auditar('anexo.enviar', 'paciente', d.pacienteId, d.file.name)
  toast('Anexo enviado.')
  return true
}

// ---------------------------------------------------------------------------
// Documentos clínicos
// ---------------------------------------------------------------------------

interface NovoDocumento {
  pacienteId: number
  atendimentoId?: number
  especialidadeId?: number
  tipo: TipoDocumento
  titulo: string
  conteudo: string
}

/** Ação pública: um documento novo nunca chega "como retificação" pelo cliente. */
export function emitirDocumento(d: NovoDocumento): Documento | null {
  return emitir(d)
}

function emitir(d: NovoDocumento, ret?: { retificaId: number; motivo: string }): Documento | null {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'documento.emitir')) return null
  if (!TIPO_DOCUMENTO_PREFIXO[d?.tipo]) {
    toast('Tipo de documento inválido.')
    return null
  }
  const invalido = vinculoClinicoInvalido(s, ator, d.pacienteId, d.atendimentoId)
  if (invalido) {
    toast(invalido)
    return null
  }
  if (typeof d?.titulo !== 'string' || typeof d.conteudo !== 'string' || !d.titulo.trim() || !d.conteudo.trim()) {
    toast('Preencha título e conteúdo do documento.')
    return null
  }

  const esp = especialidadeDoContexto(s, ator, d.atendimentoId, d.especialidadeId)
  if (!esp) {
    toast('Abra um atendimento para emitir o documento.')
    return null
  }
  if (!dentroDoEscopo(ator, esp)) {
    toast('Documento fora da sua especialidade.')
    return null
  }

  const ano = dataISO().slice(0, 4)
  const prefixo = TIPO_DOCUMENTO_PREFIXO[d.tipo]
  const seq = s.documentos.filter((x) => x.numero.startsWith(prefixo)).length + 1
  const numero = `${prefixo}-${ano}-${String(seq).padStart(4, '0')}`

  const doc: Documento = {
    id: nextId(s.documentos),
    numero,
    pacienteId: d.pacienteId,
    atendimentoId: d.atendimentoId,
    especialidadeId: esp,
    tipo: d.tipo,
    titulo: d.titulo.trim(),
    conteudo: d.conteudo.trim(),
    emitidoPorId: ator.id,
    emitidoEm: agora(),
    ...(ret ? { retificaId: ret.retificaId, motivo: ret.motivo } : {}),
  }

  setState((st) => ({ documentos: [doc, ...st.documentos] }))
  auditar('documento.emitir', 'documento', doc.id, numero)
  toast(`${numero} emitido.`)
  return doc
}

export function validarDocumento(id: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'documento.validar')) return negar('Somente professor supervisor pode validar documentos.')
  const d = s.documentos.find((x) => x.id === id)
  if (!d) return negar('Documento não encontrado.')
  if (!dentroDoEscopo(ator, d.especialidadeId)) return negar('Documento fora da sua especialidade.')
  if (d.validadoPorId) return negar('Este documento já foi validado. Para corrigir, emita uma retificação.')

  setState((st) => ({
    documentos: st.documentos.map((x) =>
      x.id === id ? { ...x, validadoPorId: ator.id, validadoEm: agora() } : x,
    ),
  }))
  auditar('documento.validar', 'documento', id, d.numero)
  toast('Documento validado.')
  return true
}

/**
 * Retificação de documento: emite um NOVO documento (novo número) que
 * referencia o original. O original permanece guardado exatamente como saiu.
 */
export function retificarDocumento(id: number, novoConteudo: string, motivoInformado: string): Documento | null {
  const s = getState()
  const ator = usuarioAtual(s)
  const original = s.documentos.find((x) => x.id === id)
  if (!original) {
    toast('Documento não encontrado.')
    return null
  }
  if (s.documentos.some((x) => x.retificaId === id)) {
    toast('Este documento já foi retificado. Retifique a versão mais recente.')
    return null
  }
  if (original.emitidoPorId !== ator.id && !pode(ator, 'documento.validar')) {
    toast('Somente quem emitiu ou o professor supervisor podem retificar.')
    return null
  }
  const motivo = texto(motivoInformado, 300)
  if (motivo.length < MOTIVO_MIN) {
    toast(`Informe o motivo da retificação (mínimo ${MOTIVO_MIN} caracteres).`)
    return null
  }
  const doc = emitir(
    {
      pacienteId: original.pacienteId,
      atendimentoId: original.atendimentoId,
      especialidadeId: original.especialidadeId,
      tipo: original.tipo,
      titulo: original.titulo.replace(/ \(retificação de .*\)$/, '') + ` (retificação de ${original.numero})`,
      conteudo: novoConteudo,
    },
    { retificaId: original.id, motivo },
  )
  if (doc)
    auditar('documento.retificar', 'paciente', original.pacienteId, `${original.numero} → ${doc.numero} — motivo: ${motivo}`)
  return doc
}

// ---------------------------------------------------------------------------
// Financeiro
// ---------------------------------------------------------------------------

export function criarOrcamento(pacienteId: number, procedimentoId: number, qtd: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'financeiro.operar')) return negar('Seu perfil não opera o financeiro.')
  const proc = s.procedimentos.find((p) => p.id === procedimentoId)
  if (!proc) return negar('Procedimento não encontrado.')
  if (!s.pacientes.some((p) => p.id === pacienteId)) return negar('Paciente não encontrado.')
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > 99) return negar('Quantidade inválida.')

  const id = nextId(s.orcamentos)
  setState((st) => ({
    orcamentos: [
      ...st.orcamentos,
      {
        id,
        pacienteId,
        especialidadeId: proc.especialidadeId,
        valor: proc.valor * qtd,
        itens: [(qtd > 1 ? `${qtd}× ` : '') + proc.nome],
        status: 'Pendente',
        criadoPorId: ator.id,
        criadoEm: agora(),
      },
    ],
  }))
  auditar('financeiro.orcamento', 'orcamento', id, proc.nome)
  toast('Orçamento criado como pendente.')
  return true
}

export function decidirOrcamento(id: number, status: 'Aprovado' | 'Recusado'): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'financeiro.operar')) return negar('Seu perfil não opera o financeiro.')
  const o = s.orcamentos.find((x) => x.id === id)
  if (!o) return negar('Orçamento não encontrado.')
  if (o.status !== 'Pendente') return negar('Este orçamento já foi decidido.')
  if (status !== 'Aprovado' && status !== 'Recusado') return negar('Decisão inválida.')
  const hoje = dataISO()

  setState((st) => {
    const base = nextId(st.parcelas)
    const novas =
      status === 'Aprovado'
        ? [1, 2].map((n, i) => ({
            id: base + i,
            pacienteId: o.pacienteId,
            orcamentoId: o.id,
            descricao: `Orçamento #${o.id}`,
            numero: n,
            total: 2,
            valor: Number((o.valor / 2).toFixed(2)),
            vencimento: somarDias(hoje, 30 * n),
            pago: false,
          }))
        : []
    return {
      orcamentos: st.orcamentos.map((x) => (x.id === id ? { ...x, status } : x)),
      parcelas: [...st.parcelas, ...novas],
    }
  })
  auditar('financeiro.decisao', 'orcamento', id, status)
  toast(status === 'Aprovado' ? 'Orçamento aprovado. Parcelas geradas.' : 'Orçamento recusado.')
  return true
}

export function pagarParcela(id: number): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'financeiro.operar')) return negar('Seu perfil não opera o financeiro.')
  const parcela = s.parcelas.find((p) => p.id === id)
  if (!parcela) return negar('Parcela não encontrada.')
  if (parcela.pago) return negar('Esta parcela já está paga.')
  setState((st) => ({
    parcelas: st.parcelas.map((p) => (p.id === id ? { ...p, pago: true, pagoEm: dataISO() } : p)),
  }))
  auditar('financeiro.baixa', 'parcela', id)
  toast('Pagamento registrado.')
  return true
}
