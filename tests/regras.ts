// Testes das regras de domínio: permissões, escopo por especialidade, fluxo de
// atendimento e integridade dos dados de demonstração. Roda com `npm test`.
// (Sem Vitest de propósito: zero dependência nova enquanto o backend não existe.)
import { aguardaValidacao, validarTransicao } from '../src/domain/atendimento'
import { pacientesVisiveis, temHistoricoForaDoEscopo } from '../src/domain/consultas'
import { dentroDoEscopo, escopoDe, pode } from '../src/domain/perfis'
import type { Atendimento, Usuario } from '../src/domain/types'
import * as seed from '../src/lib/seed'
import { dadosVazios } from '../src/lib/estado'
import type { Dados } from '../src/lib/estado'
import { dadosVisiveis } from '../src/lib/visibilidade'
import { executarAcao, iniciarEstado, dadosAtuais } from '../server/motor'
import { deslocarDatas } from '../server/datas'

let falhas = 0
function ok(nome: string, cond: boolean) {
  if (!cond) {
    falhas++
    console.log(`FALHOU  ${nome}`)
  } else {
    console.log(`ok      ${nome}`)
  }
}

const u = (id: number) => seed.usuarios.find((x) => x.id === id) as Usuario
const admin = u(1)
const recepcao = u(2)
const profRafael = u(3)
const profHelena = u(4)
const alunoLucas = u(5) // implantodontia
const alunoBeatriz = u(6) // ortodontia
const alunoTiago = u(7) // endodontia

// --- permissões
ok('admin vê clínico', pode(admin, 'clinica.ver'))
ok('recepção NÃO vê clínico', !pode(recepcao, 'clinica.ver'))
ok('recepção opera financeiro', pode(recepcao, 'financeiro.operar'))
ok('aluno NÃO vê financeiro', !pode(alunoLucas, 'financeiro.ver'))
ok('aluno NÃO cadastra usuário', !pode(alunoLucas, 'usuario.gerenciar'))
ok('professor valida documento', pode(profRafael, 'documento.validar'))
ok('aluno NÃO valida documento', !pode(alunoTiago, 'documento.validar'))
ok('usuário inativo perde acesso', !pode(u(10), 'clinica.ver'))

// --- escopo
ok('admin escopo todas', escopoDe(admin).tipo === 'todas')
ok('aluno escopo especialidades', escopoDe(alunoTiago).tipo === 'especialidades')
ok('tiago dentro de endodontia', dentroDoEscopo(alunoTiago, 2))
ok('tiago fora de implantodontia', !dentroDoEscopo(alunoTiago, 5))

// --- visibilidade de pacientes
const uteis = (a: Usuario) => pacientesVisiveis(a, seed.pacientes, seed.atendimentos).map((p) => p.nome)
ok('admin vê todos os pacientes', uteis(admin).length === seed.pacientes.length)
ok('tiago vê Maria (canal)', uteis(alunoTiago).includes('Maria Souza'))
ok('tiago NÃO vê Lúcia (só HOF)', !uteis(alunoTiago).includes('Lúcia Ferreira'))
ok('indicador de outra especialidade em Maria', temHistoricoForaDoEscopo(alunoTiago, 1, seed.atendimentos))
ok('sem indicador para admin', !temHistoricoForaDoEscopo(admin, 1, seed.atendimentos))

// --- máquina de estados
const a = (id: number) => seed.atendimentos.find((x) => x.id === id) as Atendimento
const ctxBase = (ator: Usuario, extra?: Partial<{ temEvolucao: boolean; temProcedimento: boolean; atorOcupado: boolean }>) => ({
  ator,
  temEvolucao: false,
  temProcedimento: true,
  atorOcupado: false,
  ...extra,
})

ok('recepção faz check-in', validarTransicao(a(1), 'FI', ctxBase(recepcao)).ok)
ok('aluno NÃO faz check-in', !validarTransicao(a(1), 'FI', ctxBase(alunoLucas)).ok)
ok('aluno da especialidade puxa', validarTransicao(a(3), 'EM', ctxBase(u(9))).ok)
ok('aluno de outra especialidade NÃO puxa', !validarTransicao(a(3), 'EM', ctxBase(alunoBeatriz)).ok)
ok('recepção NÃO puxa', !validarTransicao(a(3), 'EM', ctxBase(recepcao)).ok)
ok(
  'concluir sem evolução é bloqueado',
  !validarTransicao(a(4), 'CO', ctxBase(u(9))).ok,
)
ok(
  'concluir com evolução é liberado',
  validarTransicao(a(4), 'CO', ctxBase(u(9), { temEvolucao: true })).ok,
)
const conclui = validarTransicao(a(4), 'CO', ctxBase(u(9), { temEvolucao: true }))
ok('aluno conclui com validação pendente', conclui.ok && conclui.pendenteValidacao)
const concluiProf = validarTransicao(a(4), 'CO', ctxBase(profHelena, { temEvolucao: true }))
ok('professor conclui sem pendência', concluiProf.ok && !concluiProf.pendenteValidacao)
ok('salto AG → CO é inválido', !validarTransicao(a(1), 'CO', ctxBase(admin)).ok)
ok('aluno ocupado não puxa outro', !validarTransicao(a(3), 'EM', ctxBase(u(9), { atorOcupado: true })).ok)
ok('atendimento concluído do aluno 8 aguarda validação', aguardaValidacao(a(13)))
ok('atendimento validado não aguarda', !aguardaValidacao(a(11)))

// --- integridade do seed
const espIds = new Set(seed.especialidades.map((e) => e.id))
const userIds = new Set(seed.usuarios.map((x) => x.id))
const pacIds = new Set(seed.pacientes.map((p) => p.id))
ok('atendimentos com paciente válido', seed.atendimentos.every((x) => pacIds.has(x.pacienteId)))
ok('atendimentos com especialidade válida', seed.atendimentos.every((x) => espIds.has(x.especialidadeId)))
ok(
  'atendimentos com aluno válido',
  seed.atendimentos.every((x) => !x.alunoId || userIds.has(x.alunoId)),
)
ok(
  'aluno de cada atendimento atua na especialidade',
  seed.atendimentos.every((x) => {
    if (!x.alunoId) return true
    const aluno = seed.usuarios.find((z) => z.id === x.alunoId)
    return !!aluno && aluno.especialidadeIds.includes(x.especialidadeId)
  }),
)
ok(
  'evolução pertence à especialidade do atendimento',
  seed.evolucoes.every((e) => {
    if (!e.atendimentoId) return true
    const at = seed.atendimentos.find((z) => z.id === e.atendimentoId)
    return !!at && at.especialidadeId === e.especialidadeId
  }),
)
ok(
  'registro odontográfico com especialidade válida',
  seed.registros.every((r) => espIds.has(r.especialidadeId)),
)
ok(
  'aluno tem supervisor ativo',
  seed.usuarios
    .filter((x) => x.perfil === 'ALUNO' && x.ativo)
    .every((x) => !!x.supervisorId && seed.usuarios.some((p) => p.id === x.supervisorId && p.perfil === 'PROFESSOR')),
)
ok(
  'professor só atua em especialidade existente',
  seed.usuarios.every((x) => x.especialidadeIds.every((id) => espIds.has(id))),
)
ok(
  'números de documento únicos',
  new Set(seed.documentos.map((d) => d.numero)).size === seed.documentos.length,
)
ok(
  'anexo vinculado a paciente existente',
  seed.anexos.every((x) => pacIds.has(x.pacienteId)),
)
ok(
  'um aluno por atendimento em cadeira',
  new Set(
    seed.atendimentos.filter((x) => x.status === 'EM' && x.alunoId).map((x) => x.alunoId),
  ).size === seed.atendimentos.filter((x) => x.status === 'EM' && x.alunoId).length,
)

// --- o que o servidor envia a cada perfil (corte antes de sair do servidor)
const dadosSeed = (() => {
  const d = dadosVazios() as unknown as Record<string, unknown>
  for (const k of Object.keys(d)) d[k] = structuredClone((seed as unknown as Record<string, unknown>)[k])
  return d as unknown as Dados
})()
const vTiago = dadosVisiveis(alunoTiago, dadosSeed)
const vRecep = dadosVisiveis(recepcao, dadosSeed)
ok('aluno não recebe financeiro', vTiago.parcelas.length === 0 && vTiago.orcamentos.length === 0)
ok('aluno não recebe auditoria', vTiago.auditoria.length === 0)
ok('aluno só recebe evolução da sua especialidade', vTiago.evolucoes.every((e) => e.especialidadeId === 2))
ok('aluno não recebe paciente fora do escopo', !vTiago.pacientes.some((p) => p.nome === 'Lúcia Ferreira'))
ok(
  'atendimento de outra especialidade chega sem conteúdo clínico',
  vTiago.atendimentos
    .filter((x) => x.especialidadeId !== 2)
    .every((x) => x.procedimentos.length === 0 && !x.alunoId && !x.observacoes),
)
ok('aluno não recebe valores de procedimento', vTiago.procedimentos.every((p) => p.valor === 0))
ok('recepção não recebe prontuário', vRecep.evolucoes.every((e) => e.texto === '') && vRecep.registros.length === 0 && vRecep.anexos.length === 0)
ok('recepção sabe que a evolução existe (sem texto)', vRecep.evolucoes.length > 0)
ok('recepção recebe financeiro', vRecep.parcelas.length > 0)

// --- motor do servidor: o ator vem da sessão, não do cliente
iniciarEstado(structuredClone(dadosSeed))
const total = dadosAtuais().pacientes.length
ok('aluno NÃO cria paciente via servidor', !executarAcao(7, 'criarPaciente', [{ nome: 'X' }]).ok)
ok('recepção cria paciente via servidor', executarAcao(2, 'criarPaciente', [{ nome: 'Novo Paciente', nascimento: '1985-03-02', telefone: '71988887777' }]).ok)
ok('paciente gravado no estado do servidor', dadosAtuais().pacientes.length === total + 1)
ok('argumento inválido não derruba o servidor', !executarAcao(1, 'criarPaciente', [null]).ok)
ok('aluno NÃO escreve evolução em paciente de outra especialidade', !executarAcao(7, 'salvarEvolucao', [3, 'texto']).ok)
ok('criar usuário exige senha', !executarAcao(1, 'criarUsuario', [{ nome: 'A', email: 'a@b.com', perfil: 'RECEPCAO' }]).ok)
ok(
  'e-mail duplicado é recusado',
  !executarAcao(1, 'criarUsuario', [{ nome: 'A', email: 'ADMIN@odontolab.edu.br', perfil: 'RECEPCAO', senha: '12345678' }]).ok,
)
ok('aluno NÃO redefine senha', !executarAcao(7, 'redefinirSenha', [1, '12345678']).ok)

// --- seed trazido para a data de hoje
const movido = deslocarDatas({ d: '2026-11-28', t: '2026-11-28T09:30', n: 'PRESC-2026-0001' }, 3)
ok('desloca data e timestamp', movido.d === '2026-12-01' && movido.t === '2026-12-01T09:30')
ok('não mexe em texto que não é data', movido.n === 'PRESC-2026-0001')

// --- validação de cadastros
import { cpfValido, formatarTelefone, idadeEm } from '../src/domain/validacao'
ok('CPF válido aceito', cpfValido('529.982.247-25'))
ok('CPF com dígito errado recusado', !cpfValido('529.982.247-26'))
ok('CPF repetido (111…) recusado', !cpfValido('111.111.111-11'))
ok('telefone formatado', formatarTelefone('71988887777') === '(71) 98888-7777')
ok('idade conta aniversário', idadeEm('2010-12-01', '2026-11-29') === 15 && idadeEm('2010-11-29', '2026-11-29') === 16)

iniciarEstado(structuredClone(dadosSeed))
const basePac = { nome: 'Ana Teste', nascimento: '1990-05-10', telefone: '71988887777' }
ok('paciente sem telefone recusado', !executarAcao(2, 'criarPaciente', [{ ...basePac, telefone: '' }]).ok)
ok('paciente com CPF inválido recusado', !executarAcao(2, 'criarPaciente', [{ ...basePac, cpf: '123.456.789-00' }]).ok)
ok('menor sem responsável recusado', !executarAcao(2, 'criarPaciente', [{ ...basePac, nascimento: '2015-01-01' }]).ok)
ok('nascimento no futuro recusado', !executarAcao(2, 'criarPaciente', [{ ...basePac, nascimento: '2999-01-01' }]).ok)
ok('paciente válido com anamnese', executarAcao(2, 'criarPaciente', [{ ...basePac, cpf: '52998224725', anamnese: 'hipertenso,gestante' }]).ok)
const novoPac = dadosAtuais().pacientes.find((p) => p.nome === 'Ana Teste')!
ok('CPF e anamnese normalizados', novoPac.cpf === '529.982.247-25' && !!novoPac.anamnese?.hipertenso && !novoPac.anamnese?.diabetico)
ok('CPF duplicado recusado', !executarAcao(2, 'criarPaciente', [{ ...basePac, nome: 'Outra', cpf: '529.982.247-25' }]).ok)
ok('recepção edita paciente', executarAcao(2, 'editarPaciente', [novoPac.id, { ...basePac, nome: 'Ana Teste Silva', cpf: '529.982.247-25' }]).ok)
ok('aluno NÃO edita paciente', !executarAcao(7, 'editarPaciente', [novoPac.id, { ...basePac }]).ok)
const baseUser = { nome: 'Novo Aluno', email: 'novo@x.com', perfil: 'ALUNO', especialidades: '2', senha: '12345678' }
ok('aluno sem supervisor recusado', !executarAcao(1, 'criarUsuario', [baseUser]).ok)
ok('supervisor de outra especialidade recusado', !executarAcao(1, 'criarUsuario', [{ ...baseUser, supervisorId: '3' }]).ok)
ok('aluno com supervisor da especialidade', executarAcao(1, 'criarUsuario', [{ ...baseUser, supervisorId: '4' }]).ok)
ok('admin não troca o próprio perfil', !executarAcao(1, 'editarUsuario', [1, { nome: 'Coordenação NexusDents', email: 'admin@odontolab.edu.br', perfil: 'RECEPCAO' }]).ok)

// --- conclusão do atendimento
const emCadeira = dadosAtuais().atendimentos.find((x) => x.status === 'EM' && x.alunoId)!
const outroAluno = dadosSeed.usuarios.find(
  (u) => u.perfil === 'ALUNO' && u.ativo && u.id !== emCadeira.alunoId && u.especialidadeIds.includes(emCadeira.especialidadeId),
)
const procDaEsp = dadosSeed.procedimentos.find((p) => p.especialidadeId === emCadeira.especialidadeId)!
const procOutraEsp = dadosSeed.procedimentos.find((p) => p.especialidadeId !== emCadeira.especialidadeId)!
ok('procedimento de outra especialidade recusado', !executarAcao(emCadeira.alunoId!, 'registrarProcedimento', [emCadeira.id, procOutraEsp.id]).ok)
ok('aluno responsável registra procedimento', executarAcao(emCadeira.alunoId!, 'registrarProcedimento', [emCadeira.id, procDaEsp.id]).ok)
ok('procedimento entrou no atendimento', dadosAtuais().atendimentos.find((x) => x.id === emCadeira.id)!.procedimentos.includes(procDaEsp.nome))
if (outroAluno) ok('outro aluno NÃO conclui', !executarAcao(outroAluno.id, 'moverStatus', [emCadeira.id, 'CO']).ok)
ok('cancelar sem motivo é recusado', !executarAcao(2, 'moverStatus', [dadosAtuais().atendimentos.find((x) => x.status === 'AG')!.id, 'CA']).ok)
const ag = dadosAtuais().atendimentos.find((x) => x.status === 'AG')!
ok('cancelar com motivo grava o motivo', executarAcao(2, 'moverStatus', [ag.id, 'CA', 'Paciente remarcou']).ok &&
  dadosAtuais().atendimentos.find((x) => x.id === ag.id)!.motivoCancelamento === 'Paciente remarcou')

// --- remarcar agendamento
import { podeRemarcar } from '../src/domain/atendimento'
import { dataISO, somarDias } from '../src/lib/constants'
iniciarEstado(structuredClone(deslocarDatas(dadosSeed, 0)))
const amanha = somarDias(dataISO(), 1)
const agEnd = dadosAtuais().atendimentos.find((x) => x.status === 'AG')!
const donoAluno = dadosSeed.usuarios.find((u) => u.id === agEnd.alunoId)
ok('recepção pode remarcar agendado', podeRemarcar(recepcao, agEnd))
ok('ninguém remarca atendimento em cadeira', !podeRemarcar(admin, { ...agEnd, status: 'EM' }))
ok('remarcar para o passado é recusado', !executarAcao(2, 'editarAtendimento', [agEnd.id, { data: '2020-01-01', hora: '10:00', alunoId: agEnd.alunoId }]).ok)
ok('recepção remarca para amanhã', executarAcao(2, 'editarAtendimento', [agEnd.id, { data: amanha, hora: '07:00', alunoId: agEnd.alunoId }]).ok)
const remarcado = dadosAtuais().atendimentos.find((x) => x.id === agEnd.id)!
ok('data e hora atualizadas', remarcado.data === amanha && remarcado.hora === '07:00' && remarcado.status === 'AG')
ok('auditoria registra a remarcação', dadosAtuais().auditoria.some((e) => e.acao === 'agenda.remarcar' && e.entidadeId === agEnd.id))
// choque de horário com outro atendimento do mesmo responsável
const outro = dadosAtuais().atendimentos.find((x) => x.id !== agEnd.id && x.alunoId && x.status !== 'CA' && x.status !== 'FA' && x.data >= dataISO())
if (outro) {
  const ag2 = dadosAtuais().atendimentos.find((x) => x.status === 'AG' && x.id !== outro.id && x.especialidadeId === outro.especialidadeId)
  if (ag2) ok('conflito do responsável é recusado', !executarAcao(1, 'editarAtendimento', [ag2.id, { data: outro.data, hora: outro.hora, alunoId: outro.alunoId }]).ok)
}
if (donoAluno) {
  const outroAlunoEsp = dadosSeed.usuarios.find((u) => u.perfil === 'ALUNO' && u.id !== donoAluno.id && u.especialidadeIds.includes(agEnd.especialidadeId))
  if (outroAlunoEsp) ok('aluno não remarca atendimento de outro aluno', !executarAcao(outroAlunoEsp.id, 'editarAtendimento', [agEnd.id, { data: amanha, hora: '08:00' }]).ok)
}
ok('agendar sem paciente é recusado', !executarAcao(2, 'criarAtendimento', [{ pacienteId: 9999, especialidadeId: 1, data: amanha, hora: '09:00' }]).ok)

// --- recepção conclui e retorno
iniciarEstado(structuredClone(dadosSeed))
const emC = dadosAtuais().atendimentos.find((x) => x.status === 'EM' && x.alunoId)!
const procC = dadosSeed.procedimentos.find((p) => p.especialidadeId === emC.especialidadeId)!
executarAcao(emC.alunoId!, 'registrarProcedimento', [emC.id, procC.id])
const temEvoC = dadosAtuais().evolucoes.some((e) => e.atendimentoId === emC.id)
if (!temEvoC) executarAcao(emC.alunoId!, 'salvarEvolucao', [emC.pacienteId, 'Procedimento realizado.', emC.id])
ok('recepção pode concluir', pode(recepcao, 'atendimento.concluir'))
ok('recepção conclui atendimento pronto', executarAcao(2, 'moverStatus', [emC.id, 'CO']).ok)
ok('concluído pela recepção aguarda o professor', aguardaValidacao(dadosAtuais().atendimentos.find((x) => x.id === emC.id)!))
const emP = dadosAtuais().atendimentos.find((x) => x.status === 'EM' && x.id !== emC.id)!
const procP = dadosSeed.procedimentos.find((p) => p.especialidadeId === emP.especialidadeId)!
executarAcao(1, 'registrarProcedimento', [emP.id, procP.id])
if (!dadosAtuais().evolucoes.some((e) => e.atendimentoId === emP.id)) executarAcao(1, 'salvarEvolucao', [emP.pacienteId, 'Ok.', emP.id])
ok('admin conclui e já fica validado', executarAcao(1, 'moverStatus', [emP.id, 'CO']).ok && !aguardaValidacao(dadosAtuais().atendimentos.find((x) => x.id === emP.id)!))
const ret = { pacienteId: emC.pacienteId, especialidadeId: emC.especialidadeId, alunoId: emC.alunoId, data: somarDias(dataISO(), 7), hora: '07:30', retornoDeId: emC.id }
ok('retorno de outro paciente é recusado', !executarAcao(2, 'criarAtendimento', [{ ...ret, pacienteId: emC.pacienteId === 1 ? 2 : 1 }]).ok)
ok('recepção agenda o retorno', executarAcao(2, 'criarAtendimento', [ret]).ok)
ok('retorno fica vinculado ao atendimento', dadosAtuais().atendimentos.some((x) => x.retornoDeId === emC.id && x.status === 'AG'))

// --- admin chamando da fila vira responsável
iniciarEstado(structuredClone(dadosSeed))
const naFila = dadosAtuais().atendimentos.find((x) => x.status === 'FI' && !x.alunoId)
if (naFila) {
  ok('admin chama da fila', executarAcao(1, 'moverStatus', [naFila.id, 'EM']).ok)
  const emAdm = dadosAtuais().atendimentos.find((x) => x.id === naFila.id)!
  ok('admin fica como responsável', emAdm.alunoId === 1 && emAdm.supervisorId === 1)
  ok('sem procedimento o admin não conclui', !executarAcao(1, 'moverStatus', [naFila.id, 'CO']).ok)
}

// --- editar atendimento em andamento (trocar dentista)
import { podeEditarAtendimento } from '../src/domain/atendimento'
iniciarEstado(structuredClone(dadosSeed))
const emE = dadosAtuais().atendimentos.find((x) => x.status === 'EM' && x.alunoId)!
const colega = dadosSeed.usuarios.find(
  (u) => u.perfil === 'ALUNO' && u.ativo && u.id !== emE.alunoId && u.especialidadeIds.includes(emE.especialidadeId) &&
    !dadosSeed.atendimentos.some((x) => x.status === 'EM' && x.alunoId === u.id),
)
ok('recepção edita atendimento em cadeira', podeEditarAtendimento(recepcao, emE))
ok('aluno NÃO edita atendimento em cadeira', !podeEditarAtendimento(dadosSeed.usuarios.find((u) => u.id === emE.alunoId)!, emE))
ok('em cadeira não muda a data', !executarAcao(2, 'editarAtendimento', [emE.id, { data: '2030-01-01', hora: emE.hora, alunoId: emE.alunoId }]).ok)
ok('em cadeira não fica sem responsável', !executarAcao(2, 'editarAtendimento', [emE.id, { data: emE.data, hora: emE.hora }]).ok)
const forasteiro = dadosSeed.usuarios.find((u) => u.perfil === 'ALUNO' && !u.especialidadeIds.includes(emE.especialidadeId))!
ok('responsável de outra especialidade recusado', !executarAcao(2, 'editarAtendimento', [emE.id, { data: emE.data, hora: emE.hora, alunoId: forasteiro.id }]).ok)
if (colega) {
  ok('recepção troca o dentista', executarAcao(2, 'editarAtendimento', [emE.id, { data: emE.data, hora: emE.hora, alunoId: colega.id }]).ok)
  const trocado = dadosAtuais().atendimentos.find((x) => x.id === emE.id)!
  ok('novo responsável e supervisor gravados', trocado.alunoId === colega.id && trocado.supervisorId === (colega.supervisorId ?? emE.supervisorId))
}
const concluido = dadosAtuais().atendimentos.find((x) => x.status === 'CO')!
ok('atendimento concluído não é editável', !podeEditarAtendimento(admin, concluido))

// --- prontuário só-acréscimo (assinatura, adendo, trilha)
import { prontuarioDoPaciente } from '../src/lib/visibilidade'
import { exigirProntuarioIntacto } from '../server/repositorio'
iniciarEstado(structuredClone(dadosSeed))
const emPr = dadosAtuais().atendimentos.find((x) => x.status === 'EM' && x.alunoId)!
const autorPr = emPr.alunoId!
const supPr = dadosSeed.usuarios.find((u) => u.perfil === 'PROFESSOR' && u.especialidadeIds.includes(emPr.especialidadeId))!
ok('aluno assina evolução no atendimento em cadeira', executarAcao(autorPr, 'salvarEvolucao', [emPr.pacienteId, 'Texto original assinado.', emPr.id]).ok)
const evoPr = dadosAtuais().evolucoes.find((e) => e.texto === 'Texto original assinado.')!
const encerrado = dadosAtuais().atendimentos.find((x) => x.status === 'CO' && x.alunoId)
if (encerrado)
  ok('evolução nova em atendimento encerrado é recusada', !executarAcao(encerrado.alunoId!, 'salvarEvolucao', [encerrado.pacienteId, 'Depois.', encerrado.id]).ok)
ok('adendo sem motivo é recusado', !executarAcao(autorPr, 'retificarEvolucao', [evoPr.id, 'Correção', 'curto']).ok)
ok('autor registra adendo com motivo', executarAcao(autorPr, 'retificarEvolucao', [evoPr.id, 'Dente correto é o 36.', 'Dente informado errado na evolução']).ok)
const depoisAdendo = dadosAtuais().evolucoes
ok('original continua intacto', depoisAdendo.find((e) => e.id === evoPr.id)!.texto === 'Texto original assinado.')
const adendo = depoisAdendo.find((e) => e.adendoDeId === evoPr.id)!
ok('adendo aponta para o original e guarda o motivo', !!adendo && adendo.motivo === 'Dente informado errado na evolução')
ok('adendo de adendo aponta para o original', executarAcao(supPr.id, 'retificarEvolucao', [adendo.id, 'Complemento.', 'Faltou registrar o anestésico']).ok &&
  dadosAtuais().evolucoes.filter((e) => e.adendoDeId === evoPr.id).length === 2)
const intruso = dadosSeed.usuarios.find((u) => u.perfil === 'ALUNO' && u.ativo && u.id !== autorPr && u.especialidadeIds.includes(emPr.especialidadeId))
if (intruso) ok('outro aluno NÃO retifica evolução alheia', !executarAcao(intruso.id, 'retificarEvolucao', [evoPr.id, 'x', 'motivo qualquer longo']).ok)
ok('professor valida', executarAcao(supPr.id, 'validarEvolucao', [evoPr.id]).ok)
ok('validação não é sobrescrita', !executarAcao(1, 'validarEvolucao', [evoPr.id]).ok &&
  dadosAtuais().evolucoes.find((e) => e.id === evoPr.id)!.validadoPorId === supPr.id)

// odontograma: corrigir no mesmo atendimento exige motivo
ok('odontograma registra no atendimento em cadeira', executarAcao(autorPr, 'registrarCondicao', [emPr.pacienteId, 36, 'carie', 'Oclusal', { atendimentoId: emPr.id }]).ok)
ok('corrigir sem motivo é recusado', !executarAcao(autorPr, 'registrarCondicao', [emPr.pacienteId, 36, 'restauracao', 'Oclusal', { atendimentoId: emPr.id }]).ok)
ok('corrigir com motivo mantém o lançamento antigo', executarAcao(autorPr, 'registrarCondicao', [emPr.pacienteId, 36, 'restauracao', 'Oclusal', { atendimentoId: emPr.id, motivo: 'Era restauração antiga, não cárie' }]).ok &&
  dadosAtuais().registros.filter((r) => r.pacienteId === emPr.pacienteId && r.dente === 36 && r.face === 'Oclusal').length === 2)
if (encerrado)
  ok('odontograma em atendimento encerrado é recusado', !executarAcao(encerrado.alunoId!, 'registrarCondicao', [encerrado.pacienteId, 11, 'carie', 'Oclusal', { atendimentoId: encerrado.id }]).ok)

// documentos: retificação gera número novo e preserva o original
const docAlvo = dadosAtuais().documentos.find((d) => dentroDoEscopo(supPr, d.especialidadeId))
if (docAlvo) {
  const conteudoAntes = docAlvo.conteudo
  ok('retificação de documento sem motivo é recusada', !executarAcao(supPr.id, 'retificarDocumento', [docAlvo.id, 'Novo', 'x']).ok)
  ok('professor retifica documento', executarAcao(supPr.id, 'retificarDocumento', [docAlvo.id, 'Conteúdo corrigido', 'Posologia digitada errada']).ok)
  const novoDoc = dadosAtuais().documentos.find((d) => d.retificaId === docAlvo.id)!
  ok('documento original intacto e novo com outro número', dadosAtuais().documentos.find((d) => d.id === docAlvo.id)!.conteudo === conteudoAntes && novoDoc.numero !== docAlvo.numero)
  ok('não retifica duas vezes o mesmo original', !executarAcao(supPr.id, 'retificarDocumento', [docAlvo.id, 'Outro', 'Outra correção qualquer']).ok)
  ok('emitirDocumento não aceita se passar por retificação', (() => {
    executarAcao(supPr.id, 'emitirDocumento', [{ pacienteId: docAlvo.pacienteId, especialidadeId: docAlvo.especialidadeId, atendimentoId: docAlvo.atendimentoId, tipo: 'RELATORIO', titulo: 'T', conteudo: 'C', retificaId: 1, motivo: 'forjado aqui' }])
    return !dadosAtuais().documentos.some((d) => d.titulo === 'T' && d.retificaId)
  })())
}

// conteúdo clínico só sai sob demanda
const vEstado = dadosVisiveis(supPr, dadosAtuais())
ok('estado geral não leva texto de evolução', vEstado.evolucoes.every((e) => e.texto === ''))
ok('estado geral não leva odontograma', vEstado.registros.length === 0)
ok('estado geral não leva conteúdo de documento', vEstado.documentos.every((d) => d.conteudo === ''))
const pr = prontuarioDoPaciente(supPr, dadosAtuais(), emPr.pacienteId)
ok('prontuário aberto traz o conteúdo', !!pr && pr.evolucoes.some((e) => e.texto === 'Texto original assinado.'))
ok('recepção não abre prontuário', prontuarioDoPaciente(recepcao, dadosAtuais(), emPr.pacienteId) === null)
const pacForaTiago = dadosAtuais().pacientes.find((p) => p.nome === 'Lúcia Ferreira')!
ok('aluno não abre prontuário fora do escopo', prontuarioDoPaciente(alunoTiago, dadosAtuais(), pacForaTiago.id) === null)

// última barreira antes do banco
const antesG = dadosAtuais()
const lancou = (fn: () => void) => {
  try {
    fn()
    return false
  } catch {
    return true
  }
}
ok('banco recusa reescrever evolução', lancou(() =>
  exigirProntuarioIntacto(antesG, { ...antesG, evolucoes: antesG.evolucoes.map((e) => (e.id === evoPr.id ? { ...e, texto: 'adulterado' } : e)) })))
ok('banco recusa apagar evolução', lancou(() =>
  exigirProntuarioIntacto(antesG, { ...antesG, evolucoes: antesG.evolucoes.filter((e) => e.id !== evoPr.id) })))
ok('banco recusa trocar quem validou', lancou(() =>
  exigirProntuarioIntacto(antesG, { ...antesG, evolucoes: antesG.evolucoes.map((e) => (e.id === evoPr.id ? { ...e, validadoPorId: 1 } : e)) })))
ok('banco aceita preencher validação pela primeira vez', !lancou(() =>
  exigirProntuarioIntacto(antesG, { ...antesG, evolucoes: antesG.evolucoes.map((e) => (e.id === adendo.id ? { ...e, validadoPorId: supPr.id, validadoEm: '2026-12-06T10:00' } : e)) })))

// --- LGPD: arquivar em vez de apagar
iniciarEstado(structuredClone(deslocarDatas(dadosSeed, 0)))
const emUso = new Set(dadosAtuais().atendimentos.filter((x) => x.status === 'FI' || x.status === 'EM').map((x) => x.pacienteId))
const livre = dadosAtuais().atendimentos.find((x) => x.status === 'AG' && !emUso.has(x.pacienteId))
const pacAg = (livre ?? dadosAtuais().atendimentos[0]).pacienteId
const ocupado = !livre
ok('existe paciente agendado livre para o teste', !ocupado)
ok('recepção NÃO arquiva paciente', !executarAcao(2, 'arquivarPaciente', [pacAg, 'Pedido do titular via LGPD']).ok)
ok('arquivar exige motivo', !executarAcao(1, 'arquivarPaciente', [pacAg, 'curto']).ok)
if (!ocupado) {
  ok('admin arquiva paciente', executarAcao(1, 'arquivarPaciente', [pacAg, 'Pedido do titular via LGPD']).ok)
  ok('paciente continua no banco, inativo', dadosAtuais().pacientes.some((p) => p.id === pacAg && !p.ativo))
  ok('agendamentos futuros cancelados', !dadosAtuais().atendimentos.some((x) => x.pacienteId === pacAg && x.status === 'AG'))
  ok('paciente arquivado não é agendado', !executarAcao(1, 'criarAtendimento', [{ pacienteId: pacAg, especialidadeId: 1, data: somarDias(dataISO(), 3), hora: '09:00' }]).ok)
  ok('admin reativa', executarAcao(1, 'reativarPaciente', [pacAg]).ok)
}
const pacEd = dadosAtuais().pacientes[0]
executarAcao(2, 'editarPaciente', [pacEd.id, { ...pacEd, nascimento: pacEd.nascimento, alergias: 'Nenhuma', anamnese: '' } as unknown as Record<string, string>])
ok('trilha guarda alergia anterior ao editar', pacEd.alergias === 'Nenhuma' || dadosAtuais().auditoria.some((e) => e.acao === 'paciente.editar' && String(e.detalhe).includes(`"${pacEd.alergias}"`)))

console.log(`\n${falhas === 0 ? 'TODAS AS VERIFICAÇÕES PASSARAM' : `${falhas} FALHA(S)`}`)
process.exit(falhas === 0 ? 0 : 1)
