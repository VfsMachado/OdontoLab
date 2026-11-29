// Testes das regras de domínio: permissões, escopo por especialidade, fluxo de
// atendimento e integridade dos dados de demonstração. Roda com `npm test`.
// (Sem Vitest de propósito: zero dependência nova enquanto o backend não existe.)
import { aguardaValidacao, validarTransicao } from '../src/domain/atendimento'
import { pacientesVisiveis, temHistoricoForaDoEscopo } from '../src/domain/consultas'
import { dentroDoEscopo, escopoDe, pode } from '../src/domain/perfis'
import type { Atendimento, Usuario } from '../src/domain/types'
import * as seed from '../src/lib/seed'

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

console.log(`\n${falhas === 0 ? 'TODAS AS VERIFICAÇÕES PASSARAM' : `${falhas} FALHA(S)`}`)
process.exit(falhas === 0 ? 0 : 1)
