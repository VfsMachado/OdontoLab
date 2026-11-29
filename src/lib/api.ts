// ============================================================================
// Ações de negócio (adaptador em memória do ContratoRepositorio)
// ----------------------------------------------------------------------------
// Toda ação: (1) checa permissão do ator, (2) checa escopo por especialidade,
// (3) aplica a regra de domínio, (4) registra auditoria e (5) avisa via toast.
// No backend, cada função vira um endpoint — as validações aqui são a referência.
// ============================================================================

import {
  aguardaValidacao,
  validarTransicao,
} from '../domain/atendimento'
import { pacientesVisiveis } from '../domain/consultas'
import { dentroDoEscopo, escopoDe, pode } from '../domain/perfis'
import { POLITICAS } from '../domain/politicas'
import type {
  Anexo,
  Atendimento,
  Documento,
  Especialidade,
  Face,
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
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Numeração FDI: permanentes 11–48, decíduos 51–85. */
function dentePermitido(n: number): boolean {
  if (!Number.isInteger(n)) return false
  const q = Math.floor(n / 10), d = n % 10
  return (q >= 1 && q <= 4 && d >= 1 && d <= 8) || (q >= 5 && q <= 8 && d >= 1 && d <= 5)
}

/** Senha mínima exigida em criação/redefinição (o hash é feito no servidor). */
export const SENHA_MIN = 8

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

export function moverStatus(id: number, para: StatusAtendimento): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  const a = s.atendimentos.find((x) => x.id === id)
  if (!a) return negar('Atendimento não encontrado.')
  if (a.status === para) return true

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
    } else if (ator.perfil === 'PROFESSOR') {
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
          },
    ),
  }))

  auditar('atendimento.status', 'atendimento', id, `${a.status} → ${para}`)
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
}

export function criarAtendimento(d: NovoAtendimento): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'agenda.criar')) return negar('Seu perfil não pode agendar.')
  if (!d || !RE_DATA.test(String(d.data)) || !RE_HORA.test(String(d.hora)))
    return negar('Informe data e horário válidos.')

  // Aluno só agenda retorno da própria especialidade e em seu próprio nome.
  if (ator.perfil === 'ALUNO') {
    if (!dentroDoEscopo(ator, d.especialidadeId))
      return negar('Você só pode agendar na sua especialidade.')
    d = { ...d, alunoId: ator.id }
  }

  const proc = s.procedimentos.find((p) => p.id === d.procedimentoId)
  if (proc && proc.especialidadeId !== d.especialidadeId)
    return negar('O procedimento escolhido pertence a outra especialidade.')

  const dur = proc?.duracaoMin ?? 30
  const aluno = d.alunoId

  if (aluno) {
    const alunoObj = s.usuarios.find((u) => u.id === aluno)
    if (alunoObj && !alunoObj.especialidadeIds.includes(d.especialidadeId))
      return negar(`${alunoObj.nome} não atua nesta especialidade.`)
  }

  if (aluno) {
    const conflito = s.atendimentos.find(
      (x) =>
        x.alunoId === aluno &&
        x.data === d.data &&
        x.status !== 'CA' &&
        x.status !== 'FA' &&
        minutos(x.hora) < minutos(d.hora) + dur &&
        minutos(d.hora) < minutos(x.hora) + x.duracaoMin,
    )
    if (conflito) {
      const nome = s.usuarios.find((u) => u.id === aluno)?.nome ?? 'Profissional'
      return negar(`Conflito: ${nome} já tem atendimento às ${conflito.hora}.`)
    }
  }

  const paciente = s.pacientes.find((p) => p.id === d.pacienteId)
  if (!paciente) return negar('Paciente não encontrado.')

  const alunoObj = s.usuarios.find((u) => u.id === aluno)

  setState((st) => ({
    atendimentos: [
      ...st.atendimentos,
      {
        id: nextId(st.atendimentos),
        pacienteId: d.pacienteId,
        especialidadeId: d.especialidadeId,
        alunoId: aluno,
        supervisorId: alunoObj?.supervisorId ?? undefined,
        data: d.data,
        hora: d.hora,
        duracaoMin: dur,
        status: 'AG',
        procedimentos: proc ? [proc.nome] : [],
        criadoPorId: ator.id,
        criadoEm: agora(),
      },
    ],
  }))
  auditar('agenda.criar', 'atendimento', nextId(s.atendimentos), `${d.data} ${d.hora}`)
  toast('Atendimento agendado.')
  return true
}

// ---------------------------------------------------------------------------
// Cadastros
// ---------------------------------------------------------------------------

export function criarPaciente(v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'paciente.criar')) return negar('Seu perfil não pode cadastrar pacientes.')
  if (!v || typeof v.nome !== 'string' || !v.nome.trim()) return negar('Informe o nome do paciente.')

  const id = nextId(s.pacientes)
  setState((st) => ({
    pacientes: [
      ...st.pacientes,
      {
        id,
        nome: v.nome.trim(),
        cpf: v.cpf || '—',
        rg: v.rg,
        sexo: v.sexo,
        nascimento: v.nascimento,
        telefone: v.telefone || '—',
        whatsapp: v.whatsapp,
        cep: v.cep,
        endereco: v.endereco || '—',
        alergias: v.alergias || 'Nenhuma',
        observacoes: v.observacoes || '—',
        responsavel: v.responsavel || undefined,
        criadoEm: agora(),
        criadoPorId: ator.id,
        ativo: true,
      },
    ],
  }))
  auditar('paciente.criar', 'paciente', id, v.nome)
  toast('Paciente cadastrado.')
  return true
}

export function criarUsuario(v: Record<string, string>): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'usuario.gerenciar')) return negar('Somente o administrador gerencia usuários.')
  if (!v || typeof v.nome !== 'string' || typeof v.email !== 'string' || !v.nome.trim() || !v.email.trim())
    return negar('Nome e e-mail são obrigatórios.')
  const email = v.email.trim().toLowerCase()
  if (!RE_EMAIL.test(email)) return negar('E-mail inválido.')
  if (s.usuarios.some((u) => u.email.toLowerCase() === email))
    return negar('Já existe um usuário com este e-mail.')
  if (typeof v.senha !== 'string' || v.senha.length < SENHA_MIN)
    return negar(`A senha inicial precisa de ao menos ${SENHA_MIN} caracteres.`)

  const perfil = (v.perfil || 'ALUNO') as Perfil
  const especialidadeIds = (v.especialidades || '')
    .split(',')
    .map((x) => Number(x))
    .filter((n) => Number.isFinite(n) && n > 0)

  if ((perfil === 'ALUNO' || perfil === 'PROFESSOR') && !especialidadeIds.length)
    return negar('Aluno e professor precisam de ao menos uma especialidade.')

  const id = nextId(s.usuarios)
  setState((st) => ({
    usuarios: [
      ...st.usuarios,
      {
        id,
        nome: v.nome.trim(),
        email,
        perfil,
        ativo: true,
        cro: v.cro || undefined,
        matricula: v.matricula || undefined,
        especialidadeIds,
        supervisorId: v.supervisorId ? Number(v.supervisorId) : null,
        telefone: v.telefone || undefined,
        criadoEm: agora(),
      },
    ],
  }))
  auditar('usuario.criar', 'usuario', id, `${perfil}: ${v.nome}`)
  toast('Usuário criado. No primeiro acesso ele deverá trocar a senha.')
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
  opts?: { atendimentoId?: number; especialidadeId?: number },
): boolean {
  const s = getState()
  const ator = usuarioAtual(s)
  if (!pode(ator, 'clinica.editar')) return negar('Seu perfil não edita prontuário.')
  if (!CONDICOES[condicao] || !FACES.includes(face)) return negar('Condição ou face inválida.')
  if (!dentePermitido(dente)) return negar('Número de dente inválido (FDI).')

  const atendimentoId = opts?.atendimentoId
  const invalido = vinculoClinicoInvalido(s, ator, pacienteId, atendimentoId)
  if (invalido) return negar(invalido)
  const especialidadeId = especialidadeDoContexto(s, ator, atendimentoId, opts?.especialidadeId)
  if (!especialidadeId) return negar('Selecione o atendimento antes de registrar no odontograma.')
  if (!dentroDoEscopo(ator, especialidadeId))
    return negar('Este dente pertence a outra especialidade.')

  const anterior = s.registros.find(
    (r) => r.pacienteId === pacienteId && r.dente === dente && r.face === face && r.especialidadeId === especialidadeId,
  )?.condicao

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
        autorId: ator.id,
        criadoEm: agora(),
      },
      ...st.registros,
    ],
  }))
  auditar('clinica.odontograma', 'paciente', pacienteId, `Dente ${dente} → ${condicao}`)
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

  setState((st) => ({
    evolucoes: st.evolucoes.map((x) =>
      x.id === id ? { ...x, validadoPorId: ator.id, validadoEm: agora() } : x,
    ),
  }))
  auditar('clinica.validar', 'evolucao', id)
  toast('Evolução validada.')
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

export function emitirDocumento(d: {
  pacienteId: number
  atendimentoId?: number
  especialidadeId?: number
  tipo: TipoDocumento
  titulo: string
  conteudo: string
}): Documento | null {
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

  setState((st) => ({
    documentos: st.documentos.map((x) =>
      x.id === id ? { ...x, validadoPorId: ator.id, validadoEm: agora() } : x,
    ),
  }))
  auditar('documento.validar', 'documento', id, d.numero)
  toast('Documento validado.')
  return true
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
