// ============================================================================
// Dados demonstrativos — clínica-escola
// ----------------------------------------------------------------------------
// Substituído pelo backend. Mantido como "fixture" realista para validar as
// regras de perfil, escopo por especialidade e fluxo de atendimento.
// ============================================================================

import type {
  Anexo,
  Atendimento,
  Documento,
  Especialidade,
  Evolucao,
  EventoAuditoria,
  Orcamento,
  Paciente,
  Parcela,
  Procedimento,
  RegistroOdonto,
  Usuario,
} from '../domain/types'

export const especialidades: Especialidade[] = [
  { id: 1, nome: 'Clínica Geral', sigla: 'CLG', ativa: true },
  { id: 2, nome: 'Endodontia', sigla: 'END', ativa: true },
  { id: 3, nome: 'Ortodontia', sigla: 'ORT', ativa: true },
  { id: 4, nome: 'Periodontia', sigla: 'PER', ativa: true },
  { id: 5, nome: 'Implantodontia', sigla: 'IMP', ativa: true },
  { id: 6, nome: 'Odontopediatria', sigla: 'ODP', ativa: true },
  { id: 7, nome: 'Harmonização Orofacial', sigla: 'HOF', ativa: true },
]

export const usuarios: Usuario[] = [
  {
    id: 1,
    nome: 'Coordenação NexusDents',
    email: 'admin@odontolab.edu.br',
    perfil: 'ADMIN',
    ativo: true,
    especialidadeIds: [],
    criadoEm: '2026-01-10T08:00',
  },
  {
    id: 2,
    nome: 'Camila Reis',
    email: 'recepcao@odontolab.edu.br',
    perfil: 'RECEPCAO',
    ativo: true,
    telefone: '(71) 98800-1000',
    especialidadeIds: [],
    criadoEm: '2026-01-10T08:10',
  },
  {
    id: 3,
    nome: 'Prof. Dr. Rafael Nogueira',
    email: 'rafael.nogueira@odontolab.edu.br',
    perfil: 'PROFESSOR',
    ativo: true,
    cro: 'CRO-BA 3987',
    especialidadeIds: [3, 5],
    criadoEm: '2026-01-12T09:00',
  },
  {
    id: 4,
    nome: 'Profa. Dra. Helena Costa',
    email: 'helena.costa@odontolab.edu.br',
    perfil: 'PROFESSOR',
    ativo: true,
    cro: 'CRO-BA 4521',
    especialidadeIds: [1, 2, 4, 7],
    criadoEm: '2026-01-12T09:05',
  },
  {
    id: 5,
    nome: 'Lucas Andrade',
    email: 'lucas.andrade@aluno.odontolab.edu.br',
    perfil: 'ALUNO',
    ativo: true,
    cro: 'CRO-BA 11.842',
    matricula: '2024.2-0117',
    especialidadeIds: [5],
    supervisorId: 3,
    criadoEm: '2026-02-02T10:00',
  },
  {
    id: 6,
    nome: 'Beatriz Nunes',
    email: 'beatriz.nunes@aluno.odontolab.edu.br',
    perfil: 'ALUNO',
    ativo: true,
    cro: 'CRO-BA 11.903',
    matricula: '2023.1-0088',
    especialidadeIds: [3],
    supervisorId: 3,
    criadoEm: '2026-02-02T10:05',
  },
  {
    id: 7,
    nome: 'Tiago Melo',
    email: 'tiago.melo@aluno.odontolab.edu.br',
    perfil: 'ALUNO',
    ativo: true,
    cro: 'CRO-BA 11.774',
    matricula: '2023.2-0121',
    especialidadeIds: [2],
    supervisorId: 4,
    criadoEm: '2026-02-02T10:10',
  },
  {
    id: 8,
    nome: 'Marina Alves',
    email: 'marina.alves@aluno.odontolab.edu.br',
    perfil: 'ALUNO',
    ativo: true,
    cro: 'CRO-BA 12.010',
    matricula: '2024.1-0233',
    especialidadeIds: [7],
    supervisorId: 4,
    criadoEm: '2026-02-02T10:15',
  },
  {
    id: 9,
    nome: 'Paula Freitas',
    email: 'paula.freitas@aluno.odontolab.edu.br',
    perfil: 'ALUNO',
    ativo: true,
    cro: 'CRO-BA 11.690',
    matricula: '2022.2-0045',
    especialidadeIds: [1],
    supervisorId: 4,
    criadoEm: '2026-02-02T10:20',
  },
  {
    id: 10,
    nome: 'Diego Rocha',
    email: 'diego.rocha@aluno.odontolab.edu.br',
    perfil: 'ALUNO',
    ativo: false,
    cro: 'CRO-BA 11.588',
    matricula: '2022.1-0031',
    especialidadeIds: [4],
    supervisorId: 4,
    criadoEm: '2026-02-02T10:25',
  },
]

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
    criadoEm: '2026-03-04T09:20',
    criadoPorId: 2,
    ativo: true,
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
    criadoEm: '2026-03-11T14:05',
    criadoPorId: 2,
    ativo: true,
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
    criadoEm: '2026-04-02T10:40',
    criadoPorId: 2,
    ativo: true,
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
    criadoEm: '2026-04-18T08:55',
    criadoPorId: 2,
    ativo: true,
  },
  {
    id: 5,
    nome: 'Lúcia Ferreira',
    cpf: '321.654.987-12',
    nascimento: '1979-07-23',
    telefone: '(71) 99988-7766',
    endereco: 'Ondina, Salvador/BA',
    alergias: 'Nenhuma',
    observacoes: 'Em acompanhamento de harmonização orofacial.',
    criadoEm: '2026-05-22T11:30',
    criadoPorId: 2,
    ativo: true,
  },
]

export const procedimentos: Procedimento[] = [
  { id: 1, nome: 'Profilaxia', codigo: 'P01', especialidadeId: 1, valor: 120, duracaoMin: 30, ativo: true },
  { id: 2, nome: 'Restauração em resina', codigo: 'R02', especialidadeId: 1, valor: 210, duracaoMin: 45, ativo: true },
  { id: 3, nome: 'Extração simples', codigo: 'C03', especialidadeId: 1, valor: 250, duracaoMin: 40, ativo: true },
  { id: 4, nome: 'Tratamento de canal', codigo: 'E01', especialidadeId: 2, valor: 1350, duracaoMin: 90, ativo: true },
  { id: 5, nome: 'Manutenção ortodôntica', codigo: 'O01', especialidadeId: 3, valor: 180, duracaoMin: 30, ativo: true },
  { id: 6, nome: 'Aplicação de flúor', codigo: 'F01', especialidadeId: 6, valor: 90, duracaoMin: 20, ativo: true },
  { id: 7, nome: 'Selante', codigo: 'F02', especialidadeId: 6, valor: 110, duracaoMin: 20, ativo: true },
  { id: 8, nome: 'Raspagem periodontal', codigo: 'PE1', especialidadeId: 4, valor: 280, duracaoMin: 45, ativo: true },
  { id: 9, nome: 'Instalação de implante', codigo: 'I01', especialidadeId: 5, valor: 2800, duracaoMin: 120, ativo: true },
  { id: 10, nome: 'Manutenção de implante', codigo: 'I02', especialidadeId: 5, valor: 320, duracaoMin: 60, ativo: true },
  { id: 11, nome: 'Toxina botulínica', codigo: 'H01', especialidadeId: 7, valor: 1900, duracaoMin: 60, ativo: true },
]

export const atendimentos: Atendimento[] = [
  {
    id: 1, pacienteId: 1, especialidadeId: 1, alunoId: 9, supervisorId: 4, data: '2026-11-28', hora: '08:30',
    duracaoMin: 45, status: 'AG', procedimentos: ['Restauração em resina'], criadoPorId: 2, criadoEm: '2026-11-24T09:00',
  },
  {
    id: 2, pacienteId: 2, especialidadeId: 3, alunoId: 6, supervisorId: 3, data: '2026-11-28', hora: '09:00',
    duracaoMin: 30, status: 'AG', procedimentos: ['Manutenção ortodôntica'], criadoPorId: 2, criadoEm: '2026-11-24T09:05',
  },
  {
    id: 3, pacienteId: 4, especialidadeId: 1, supervisorId: 4, data: '2026-11-28', hora: '09:30',
    duracaoMin: 30, status: 'FI', procedimentos: ['Profilaxia'], criadoPorId: 2, criadoEm: '2026-11-24T09:10',
  },
  {
    id: 4, pacienteId: 3, especialidadeId: 1, alunoId: 9, supervisorId: 4, data: '2026-11-28', hora: '10:00',
    duracaoMin: 30, status: 'EM', procedimentos: ['Aplicação de flúor'], criadoPorId: 2, criadoEm: '2026-11-24T09:15',
    iniciadoEm: '2026-11-28T10:05',
  },
  {
    id: 5, pacienteId: 1, especialidadeId: 1, alunoId: 9, supervisorId: 4, data: '2026-11-28', hora: '11:30',
    duracaoMin: 30, status: 'CO', procedimentos: ['Profilaxia'], criadoPorId: 2, criadoEm: '2026-11-20T16:00',
    iniciadoEm: '2026-11-28T11:32', concluidoEm: '2026-11-28T11:58', validadoPorId: 4, validadoEm: '2026-11-28T12:10',
  },
  {
    id: 6, pacienteId: 2, especialidadeId: 2, alunoId: 7, supervisorId: 4, data: '2026-11-28', hora: '11:00',
    duracaoMin: 90, status: 'FI', procedimentos: ['Tratamento de canal'], criadoPorId: 2, criadoEm: '2026-11-25T10:20',
  },
  {
    id: 7, pacienteId: 2, especialidadeId: 3, alunoId: 6, supervisorId: 3, data: '2026-11-30', hora: '09:00',
    duracaoMin: 30, status: 'AG', procedimentos: ['Manutenção ortodôntica'], criadoPorId: 6, criadoEm: '2026-11-02T15:30',
  },
  {
    id: 8, pacienteId: 4, especialidadeId: 1, alunoId: 9, supervisorId: 4, data: '2026-12-01', hora: '14:00',
    duracaoMin: 30, status: 'AG', procedimentos: ['Profilaxia'], criadoPorId: 9, criadoEm: '2026-11-18T13:40',
  },
  {
    id: 9, pacienteId: 1, especialidadeId: 2, alunoId: 7, supervisorId: 4, data: '2026-12-02', hora: '10:00',
    duracaoMin: 90, status: 'AG', procedimentos: ['Tratamento de canal'], criadoPorId: 7, criadoEm: '2026-11-12T12:00',
  },
  {
    id: 10, pacienteId: 3, especialidadeId: 1, alunoId: 9, supervisorId: 4, data: '2026-12-02', hora: '15:30',
    duracaoMin: 30, status: 'AG', procedimentos: ['Selante'], criadoPorId: 9, criadoEm: '2026-11-28T10:20',
  },
  {
    id: 11, pacienteId: 1, especialidadeId: 5, alunoId: 5, supervisorId: 3, data: '2026-11-20', hora: '14:00',
    duracaoMin: 120, status: 'CO', procedimentos: ['Instalação de implante'], criadoPorId: 2, criadoEm: '2026-11-06T10:00',
    iniciadoEm: '2026-11-20T14:05', concluidoEm: '2026-11-20T15:50', validadoPorId: 3, validadoEm: '2026-11-20T16:30',
  },
  {
    id: 12, pacienteId: 1, especialidadeId: 2, alunoId: 7, supervisorId: 4, data: '2026-11-12', hora: '09:00',
    duracaoMin: 90, status: 'CO', procedimentos: ['Tratamento de canal'], criadoPorId: 2, criadoEm: '2026-10-30T09:00',
    iniciadoEm: '2026-11-12T09:05', concluidoEm: '2026-11-12T10:40', validadoPorId: 4, validadoEm: '2026-11-12T11:00',
  },
  {
    id: 13, pacienteId: 5, especialidadeId: 7, alunoId: 8, supervisorId: 4, data: '2026-11-27', hora: '10:00',
    duracaoMin: 60, status: 'CO', procedimentos: ['Toxina botulínica'], criadoPorId: 2, criadoEm: '2026-11-13T14:00',
    iniciadoEm: '2026-11-27T10:05', concluidoEm: '2026-11-27T11:00',
  },
  {
    id: 14, pacienteId: 5, especialidadeId: 7, alunoId: 8, supervisorId: 4, data: '2026-12-04', hora: '10:00',
    duracaoMin: 60, status: 'AG', procedimentos: ['Toxina botulínica'], criadoPorId: 8, criadoEm: '2026-11-27T11:10',
  },
  {
    id: 15, pacienteId: 1, especialidadeId: 5, alunoId: 5, supervisorId: 3, data: '2026-11-28', hora: '14:00',
    duracaoMin: 120, status: 'EM', procedimentos: ['Manutenção de implante'], criadoPorId: 2, criadoEm: '2026-11-13T09:00',
    iniciadoEm: '2026-11-28T14:05',
  },
]

export const evolucoes: Evolucao[] = [
  {
    id: 1, pacienteId: 1, atendimentoId: 12, especialidadeId: 2, autorId: 7,
    texto:
      'Cárie profunda no dente 16 com comprometimento pulpar. Realizado acesso, instrumentação e obturação dos canais. Paciente orientada quanto à higiene e retorno em 15 dias.',
    criadoEm: '2026-11-12T10:45', validadoPorId: 4, validadoEm: '2026-11-12T11:00',
  },
  {
    id: 2, pacienteId: 1, atendimentoId: 11, especialidadeId: 5, autorId: 5,
    texto:
      'Instalação de implante osseointegrado na região do 36 sob anestesia local. Torque de 35 Ncm. Radiografia pós-operatória sem intercorrências. Prescrito analgésico e antimicrobiano.',
    criadoEm: '2026-11-20T16:00', validadoPorId: 3, validadoEm: '2026-11-20T16:30',
  },
  {
    id: 3, pacienteId: 5, atendimentoId: 13, especialidadeId: 7, autorId: 8,
    texto:
      'Aplicação de toxina botulínica tipo A na região glabelar e frontal (20 U total). Paciente orientada a não massagear a área por 4 horas. Retorno em 15 dias para avaliação.',
    criadoEm: '2026-11-27T11:05',
  },
  {
    id: 4, pacienteId: 2, atendimentoId: 7, especialidadeId: 3, autorId: 6,
    texto:
      'Manutenção ortodôntica: troca de ligaduras e arco superior 0.016 NiTi. Paciente relata leve desconforto esperado nas primeiras 48h.',
    criadoEm: '2026-11-05T09:50', validadoPorId: 3, validadoEm: '2026-11-05T10:05',
  },
]

export const registros: RegistroOdonto[] = [
  { id: 1, pacienteId: 1, atendimentoId: 12, especialidadeId: 2, dente: 16, face: 'Oclusal', condicao: 'carie', autorId: 7, criadoEm: '2026-11-12T10:40' },
  { id: 2, pacienteId: 1, atendimentoId: 12, especialidadeId: 2, dente: 16, face: 'Oclusal', condicao: 'canal', anterior: 'carie', autorId: 7, criadoEm: '2026-11-12T10:42' },
  { id: 3, pacienteId: 1, especialidadeId: 2, dente: 36, face: 'Dente inteiro', condicao: 'restauracao', autorId: 7, criadoEm: '2026-10-03T09:20' },
  { id: 4, pacienteId: 1, especialidadeId: 2, dente: 46, face: 'Dente inteiro', condicao: 'ausente', autorId: 7, criadoEm: '2026-10-03T09:22' },
  { id: 5, pacienteId: 1, atendimentoId: 11, especialidadeId: 5, dente: 36, face: 'Dente inteiro', condicao: 'implante', anterior: 'restauracao', autorId: 5, criadoEm: '2026-11-20T15:55' },
  { id: 6, pacienteId: 2, especialidadeId: 5, dente: 36, face: 'Dente inteiro', condicao: 'implante', autorId: 5, criadoEm: '2026-08-20T11:00' },
]

export const anexos: Anexo[] = [
  {
    id: 1, pacienteId: 1, atendimentoId: 11, especialidadeId: 5, tipo: 'TOMOGRAFIA',
    nome: 'tomografia-mandibula.pdf', mime: 'application/pdf', tamanhoBytes: 3_400_000,
    url: '', enviadoPorId: 5, enviadoEm: '2026-11-20T14:20',
    descricao: 'TCFC pré-operatória — região do 36.',
  },
  {
    id: 2, pacienteId: 1, atendimentoId: 12, especialidadeId: 2, tipo: 'RADIOGRAFIA',
    nome: 'radiografia-periapical-16.png', mime: 'image/png', tamanhoBytes: 780_000,
    url: '', enviadoPorId: 7, enviadoEm: '2026-11-12T09:30',
    descricao: 'Periapical inicial do elemento 16.',
  },
  {
    id: 3, pacienteId: 5, atendimentoId: 13, especialidadeId: 7, tipo: 'FOTO',
    nome: 'antes-harmonizacao.jpg', mime: 'image/jpeg', tamanhoBytes: 1_200_000,
    url: '', enviadoPorId: 8, enviadoEm: '2026-11-27T10:20',
    descricao: 'Registro fotográfico prévio à aplicação.',
  },
]

export const documentos: Documento[] = [
  {
    id: 1, numero: 'PRESC-2026-0001', pacienteId: 1, atendimentoId: 12, especialidadeId: 2,
    tipo: 'PRESCRICAO', titulo: 'Analgésico e antimicrobiano pós-operatório',
    conteudo:
      '1. Amoxicilina 500 mg — tomar 1 comprimido a cada 8 horas por 7 dias.\n2. Ibuprofeno 600 mg — tomar 1 comprimido a cada 8 horas, se dor.\n3. Clorexidina 0,12% — bochechar 15 mL por 1 minuto, 2x ao dia por 5 dias.',
    emitidoPorId: 7, emitidoEm: '2026-11-12T10:55', validadoPorId: 4, validadoEm: '2026-11-12T11:02',
  },
  {
    id: 2, numero: 'RELAT-2026-0001', pacienteId: 1, atendimentoId: 11, especialidadeId: 5,
    tipo: 'RELATORIO', titulo: 'Relatório de instalação de implante',
    conteudo:
      'Paciente submetida a instalação de implante osseointegrado na região do 36, sob anestesia local, sem intercorrências transoperatórias. Proservação em 90 dias.',
    emitidoPorId: 5, emitidoEm: '2026-11-20T16:10', validadoPorId: 3, validadoEm: '2026-11-20T16:35',
  },
  {
    id: 3, numero: 'ATEST-2026-0001', pacienteId: 5, atendimentoId: 13, especialidadeId: 7,
    tipo: 'ATESTADO', titulo: 'Atestado de comparecimento',
    conteudo:
      'Atesto que a paciente Lúcia Ferreira compareceu a esta clínica-escola em 27/11/2026, das 10h às 11h, para procedimento de harmonização orofacial, necessitando de 24 horas de repouso relativo.',
    emitidoPorId: 8, emitidoEm: '2026-11-27T11:15',
  },
]

export const orcamentos: Orcamento[] = [
  { id: 12, pacienteId: 1, especialidadeId: 2, itens: ['Tratamento de canal'], valor: 1350, status: 'Aprovado', criadoPorId: 2, criadoEm: '2026-10-28T10:00' },
  { id: 15, pacienteId: 4, especialidadeId: 1, itens: ['Restauração em resina'], valor: 420, status: 'Aprovado', criadoPorId: 2, criadoEm: '2026-11-18T15:20' },
  { id: 17, pacienteId: 2, especialidadeId: 1, itens: ['Extração simples', 'Profilaxia'], valor: 370, status: 'Pendente', criadoPorId: 2, criadoEm: '2026-11-26T09:45' },
]

export const parcelas: Parcela[] = [
  { id: 1, pacienteId: 1, orcamentoId: 12, descricao: 'Orçamento #12 · Canal 16', numero: 1, total: 3, valor: 450, vencimento: '2026-10-30', pago: true, pagoEm: '2026-10-30' },
  { id: 2, pacienteId: 1, orcamentoId: 12, descricao: 'Orçamento #12 · Canal 16', numero: 2, total: 3, valor: 450, vencimento: '2026-11-15', pago: false },
  { id: 3, pacienteId: 1, orcamentoId: 12, descricao: 'Orçamento #12 · Canal 16', numero: 3, total: 3, valor: 450, vencimento: '2026-12-15', pago: false },
  { id: 4, pacienteId: 2, descricao: 'Atendimento 26/11 · Extração', numero: 1, total: 1, valor: 380, vencimento: '2026-11-28', pago: false },
  { id: 5, pacienteId: 4, orcamentoId: 15, descricao: 'Orçamento #15 · Restauração', numero: 1, total: 2, valor: 210, vencimento: '2026-12-05', pago: false },
]

export const auditoria: EventoAuditoria[] = [
  { id: 1, em: '2026-11-28T12:10', usuarioId: 4, acao: 'clinica.validar', entidade: 'atendimento', entidadeId: 5, detalhe: 'Validação da conclusão do aluno Paula Freitas' },
  { id: 2, em: '2026-11-27T11:15', usuarioId: 8, acao: 'documento.emitir', entidade: 'documento', entidadeId: 3, detalhe: 'ATEST-2026-0001' },
  { id: 3, em: '2026-11-20T14:20', usuarioId: 5, acao: 'anexo.enviar', entidade: 'anexo', entidadeId: 1, detalhe: 'tomografia-mandibula.pdf' },
]
