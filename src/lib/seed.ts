import type { Atendimento, Dentista, Evolucao, Orcamento, Paciente, Parcela, Procedimento, RegistroOdonto } from './types'

export const pacientes: Paciente[] = [
  {
    id: 1,
    nome: 'Maria Souza',
    cpf: '123.456.789-09',
    nascimento: '1985-04-12',
    telefone: '(71) 98812-3344',
    endereco: 'Pituba, Salvador/BA',
    alergias: 'Penicilina',
    observacoes: 'Hipertensa controlada. Em uso de Losartana 50mg.',
    anamnese: {
      hipertenso: true,
      diabetico: false,
      fumante: false,
      gestante: false,
      cardiopata: false,
      anticoagulante: false,
      hemorragia: false,
    },
  },
  {
    id: 2,
    nome: 'João Pereira',
    cpf: '987.654.321-00',
    nascimento: '1972-09-30',
    telefone: '(71) 99123-4455',
    endereco: 'Itaigara, Salvador/BA',
    alergias: 'Nenhuma',
    observacoes: 'Diabético tipo 2 e cardiopata leve. Acompanhamento semestral.',
    anamnese: {
      hipertenso: true,
      diabetico: true,
      fumante: false,
      gestante: false,
      cardiopata: true,
      anticoagulante: true,
      hemorragia: false,
    },
  },
  {
    id: 3,
    nome: 'Pedro Lima',
    cpf: '—',
    nascimento: '2016-02-08',
    telefone: '(71) 98700-1122',
    endereco: 'Rio Vermelho, Salvador/BA',
    alergias: 'Látex',
    observacoes: 'Paciente pediátrico colaborativo. Utilizar luvas de vinil/nitrilo.',
    responsavel: 'Ana Lima (mãe)',
    anamnese: {
      hipertenso: false,
      diabetico: false,
      fumante: false,
      gestante: false,
      cardiopata: false,
      anticoagulante: false,
      hemorragia: false,
    },
  },
  {
    id: 4,
    nome: 'Carla Mendes',
    cpf: '456.123.789-55',
    nascimento: '1993-12-01',
    telefone: '(71) 98555-9090',
    endereco: 'Barra, Salvador/BA',
    alergias: 'Nenhuma',
    observacoes: 'Gestante (2º trimestre). Evitar anestésicos com vasoconstritor felipressina.',
    anamnese: {
      hipertenso: false,
      diabetico: false,
      fumante: false,
      gestante: true,
      cardiopata: false,
      anticoagulante: false,
      hemorragia: false,
    },
  },
]

export const dentistas: Dentista[] = [
  { id: 1, nome: 'Dra. Helena Costa', cro: 'CRO-BA 4521', especialidades: ['Clínica geral', 'Endodontia'], vinculo: 'CLT', horarios: 'Seg a sex, 08h às 17h' },
  { id: 2, nome: 'Dr. Rafael Nogueira', cro: 'CRO-BA 3987', especialidades: ['Ortodontia'], vinculo: 'Autônomo', horarios: 'Ter, qui e sáb, 09h às 18h' },
  { id: 3, nome: 'Dra. Sofia Barreto', cro: 'CRO-BA 5102', especialidades: ['Odontopediatria', 'Periodontia'], vinculo: 'CLT', horarios: 'Seg, qua e sex, 13h às 19h' },
]

export const procedimentos: Procedimento[] = [
  { nome: 'Profilaxia', codigo: 'P01', especialidade: 'Clínica geral', valor: 120, duracaoMin: 30 },
  { nome: 'Restauração', codigo: 'R02', especialidade: 'Clínica geral', valor: 210, duracaoMin: 45 },
  { nome: 'Extração', codigo: 'C03', especialidade: 'Clínica geral', valor: 250, duracaoMin: 40 },
  { nome: 'Tratamento de canal', codigo: 'E01', especialidade: 'Endodontia', valor: 1350, duracaoMin: 90 },
  { nome: 'Manutenção ortodôntica', codigo: 'O01', especialidade: 'Ortodontia', valor: 180, duracaoMin: 30 },
  { nome: 'Aplicação de flúor', codigo: 'F01', especialidade: 'Odontopediatria', valor: 90, duracaoMin: 20 },
  { nome: 'Selante', codigo: 'F02', especialidade: 'Odontopediatria', valor: 110, duracaoMin: 20 },
  { nome: 'Raspagem periodontal', codigo: 'PE1', especialidade: 'Periodontia', valor: 280, duracaoMin: 45 },
]

export const atendimentos: Atendimento[] = [
  { id: 1, pacienteId: 1, dentistaId: 1, hora: '08:30', status: 'AG', procedimentos: ['Restauração'] },
  { id: 2, pacienteId: 2, dentistaId: 2, hora: '09:00', status: 'AG', procedimentos: ['Manutenção ortodôntica'] },
  { id: 3, pacienteId: 4, dentistaId: 1, hora: '09:30', status: 'FI', procedimentos: ['Profilaxia'] },
  { id: 4, pacienteId: 3, dentistaId: 3, hora: '10:00', status: 'EM', procedimentos: ['Aplicação de flúor', 'Selante'] },
  { id: 5, pacienteId: 1, dentistaId: 1, hora: '07:50', status: 'CO', procedimentos: ['Limpeza'] },
  { id: 6, pacienteId: 2, dentistaId: 1, hora: '11:00', status: 'AG', procedimentos: ['Tratamento de canal'], duracao: 90 },
  { id: 7, pacienteId: 2, dentistaId: 2, hora: '09:00', data: '2026-11-30', status: 'AG', procedimentos: ['Manutenção ortodôntica'] },
  { id: 8, pacienteId: 4, dentistaId: 3, hora: '14:00', data: '2026-12-01', status: 'AG', procedimentos: ['Profilaxia'] },
  { id: 9, pacienteId: 1, dentistaId: 1, hora: '10:00', data: '2026-12-02', status: 'AG', procedimentos: ['Restauração'] },
  { id: 10, pacienteId: 3, dentistaId: 3, hora: '15:30', data: '2026-12-02', status: 'AG', procedimentos: ['Selante'] },
]

export const parcelas: Parcela[] = [
  { id: 1, pacienteId: 1, descricao: 'Orçamento #12 · Canal 26', numero: 1, total: 3, valor: 450, vencimento: '2026-10-30', pago: true },
  { id: 2, pacienteId: 1, descricao: 'Orçamento #12 · Canal 26', numero: 2, total: 3, valor: 450, vencimento: '2026-11-15', pago: false },
  { id: 3, pacienteId: 1, descricao: 'Orçamento #12 · Canal 26', numero: 3, total: 3, valor: 450, vencimento: '2026-12-15', pago: false },
  { id: 4, pacienteId: 2, descricao: 'Atendimento 28/11 · Canal', numero: 1, total: 1, valor: 380, vencimento: '2026-11-28', pago: false },
  { id: 5, pacienteId: 4, descricao: 'Orçamento #15 · Restauração', numero: 1, total: 2, valor: 210, vencimento: '2026-12-05', pago: false },
]

export const orcamentos: Orcamento[] = [
  { id: 12, pacienteId: 1, itens: ['Tratamento de canal'], valor: 1350, status: 'Aprovado' },
  { id: 15, pacienteId: 4, itens: ['Restauração'], valor: 420, status: 'Aprovado' },
  { id: 17, pacienteId: 2, itens: ['Extração', 'Profilaxia'], valor: 370, status: 'Pendente' },
]

export const evolucoes: Evolucao[] = [
  { pacienteId: 1, data: '2026-11-12', dentista: 'Dra. Helena Costa', texto: 'Cárie profunda no dente 16. Indicada restauração em resina. Paciente orientada sobre higiene.' },
]

export const registros: RegistroOdonto[] = [
  { pacienteId: 1, dente: 16, condicao: 'carie', data: '2026-11-12' },
  { pacienteId: 1, dente: 36, condicao: 'restauracao', data: '2026-10-03' },
  { pacienteId: 1, dente: 46, condicao: 'ausente', data: '2026-10-03' },
  { pacienteId: 2, dente: 36, condicao: 'implante', data: '2026-08-20' },
]

export const odonto: Record<number, Record<number, string>> = {
  1: { 16: 'carie', 36: 'restauracao', 46: 'ausente', 26: 'canal' },
  2: { 14: 'coroa', 24: 'coroa', 36: 'implante', 48: 'ausente' },
  3: {},
  4: { 17: 'carie' },
}
