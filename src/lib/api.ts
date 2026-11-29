// Camada de acesso a dados. Hoje altera o store em memória; depois, cada função vira uma chamada HTTP.
import { HOJE, STATUS_LABEL, TRANSICOES } from './constants'
import { getState, setState, toast } from './store'
import type { Role, Status, StatusOrcamento } from './types'
import { idade, minutos } from './utils'

const nextId = (a: { id: number }[]) => Math.max(0, ...a.map((x) => x.id)) + 1
const DENTISTA_DEMO = 'Dra. Helena Costa' // trocar pelo usuário logado quando houver autenticação

export const setRole = (role: Role) => setState(() => ({ role }))

export function moverStatus(id: number, para: Status) {
  const s = getState()
  const a = s.atendimentos.find((x) => x.id === id)
  if (!a || a.status === para) return
  if (!TRANSICOES[a.status].includes(para))
    return toast(`Transição não permitida: ${STATUS_LABEL[a.status]} → ${STATUS_LABEL[para]}.`)
  if (para === 'EM' && s.atendimentos.some((x) => x.dentistaId === a.dentistaId && x.status === 'EM'))
    return toast(`${s.dentistas.find((d) => d.id === a.dentistaId)?.nome} já está com um paciente em atendimento.`)
  if (para === 'CO' && !a.procedimentos.length) return toast('Registre ao menos um procedimento para concluir.')
  setState((st) => ({ atendimentos: st.atendimentos.map((x) => (x.id === id ? { ...x, status: para } : x)) }))
  toast(`Atendimento de ${s.pacientes.find((p) => p.id === a.pacienteId)?.nome}: ${STATUS_LABEL[para]}.`)
}

export function criarAtendimento(d: { pacienteId: number; dentistaId: number; data: string; hora: string; procedimento: string }) {
  const s = getState()
  const dur = s.procedimentos.find((x) => x.nome === d.procedimento)?.duracaoMin ?? 30
  const conflito = s.atendimentos.find(
    (x) => x.dentistaId === d.dentistaId && (x.data ?? HOJE) === d.data && x.status !== 'CA' && x.status !== 'FA' &&
      minutos(x.hora) < minutos(d.hora) + dur && minutos(d.hora) < minutos(x.hora) + (x.duracao ?? 30),
  )
  if (conflito) {
    toast(`Conflito: ${s.dentistas.find((x) => x.id === d.dentistaId)?.nome} já tem atendimento às ${conflito.hora}.`)
    return false
  }
  setState((st) => ({
    atendimentos: [...st.atendimentos, { id: nextId(st.atendimentos), pacienteId: d.pacienteId, dentistaId: d.dentistaId,
      hora: d.hora, data: d.data, duracao: dur, status: 'AG', procedimentos: [d.procedimento] }],
  }))
  toast('Atendimento agendado.')
  return true
}

export function criarPaciente(v: Record<string, string>) {
  if (idade(v.nascimento) < 18 && !v.responsavel?.trim()) {
    toast('Paciente menor de 18 anos precisa de responsável legal.')
    return false
  }
  setState((st) => {
    const id = nextId(st.pacientes)
    return {
      pacientes: [...st.pacientes, { id, nome: v.nome, cpf: v.cpf || '—', rg: v.rg, sexo: v.sexo, nascimento: v.nascimento,
        telefone: v.telefone || '—', whatsapp: v.whatsapp, cep: v.cep, endereco: v.endereco || '—',
        alergias: v.alergias || 'Nenhuma', observacoes: v.observacoes || '—', responsavel: v.responsavel || undefined }],
      odonto: { ...st.odonto, [id]: {} },
    }
  })
  toast('Paciente cadastrado.')
  return true
}

export function criarDentista(v: Record<string, string>) {
  setState((st) => ({
    dentistas: [...st.dentistas, { id: nextId(st.dentistas), nome: v.nome, cro: v.cro, vinculo: v.vinculo,
      especialidades: v.especialidades ? v.especialidades.split(',').map((e) => e.trim()) : ['Clínica geral'],
      horarios: v.horarios || 'A definir' }],
  }))
  toast('Dentista cadastrado.')
}

export function criarProcedimento(v: Record<string, string>) {
  setState((st) => ({
    procedimentos: [...st.procedimentos, { nome: v.nome, codigo: v.codigo || '—', especialidade: v.especialidade,
      valor: Number(v.valor), duracaoMin: Number(v.duracaoMin) || 30 }],
  }))
  toast('Procedimento cadastrado.')
}

export function criarOrcamento(pacienteId: number, procedimento: string, qtd: number) {
  const proc = getState().procedimentos.find((x) => x.nome === procedimento)
  if (!proc) return
  setState((st) => ({
    orcamentos: [...st.orcamentos, { id: nextId(st.orcamentos), pacienteId, valor: proc.valor * qtd,
      itens: [(qtd > 1 ? `${qtd}× ` : '') + proc.nome], status: 'Pendente' }],
  }))
  toast('Orçamento criado como pendente.')
}

export function decidirOrcamento(id: number, status: StatusOrcamento) {
  setState((st) => {
    const o = st.orcamentos.find((x) => x.id === id)
    if (!o) return {}
    const base = nextId(st.parcelas)
    const novas = status === 'Aprovado'
      ? [1, 2].map((n, i) => ({ id: base + i, pacienteId: o.pacienteId, descricao: `Orçamento #${o.id}`,
          numero: n, total: 2, valor: o.valor / 2, vencimento: n === 1 ? '2026-12-28' : '2027-01-28', pago: false }))
      : []
    return {
      orcamentos: st.orcamentos.map((x) => (x.id === id ? { ...x, status } : x)),
      parcelas: [...st.parcelas, ...novas],
    }
  })
  toast(status === 'Aprovado' ? 'Orçamento aprovado. Parcelas geradas.' : 'Orçamento recusado.')
}

export function pagarParcela(id: number) {
  setState((st) => ({ parcelas: st.parcelas.map((p) => (p.id === id ? { ...p, pago: true } : p)) }))
  toast('Pagamento registrado.')
}

export function registrarCondicao(pacienteId: number, dente: number, condicao: string, face: string) {
  setState((st) => {
    const atual = st.odonto[pacienteId] ?? {}
    return {
      odonto: { ...st.odonto, [pacienteId]: { ...atual, [dente]: condicao } },
      registros: [{ pacienteId, dente, condicao, anterior: atual[dente] ?? 'higido', face, dentista: DENTISTA_DEMO, data: HOJE }, ...st.registros],
    }
  })
  toast(`Dente ${dente}: condição registrada.`)
}

export function salvarEvolucao(pacienteId: number, texto: string) {
  if (!texto.trim()) {
    toast('Escreva a evolução antes de salvar.')
    return false
  }
  setState((st) => ({ evolucoes: [{ pacienteId, data: HOJE, dentista: DENTISTA_DEMO, texto }, ...st.evolucoes] }))
  toast('Evolução salva.')
  return true
}
