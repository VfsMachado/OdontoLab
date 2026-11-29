// ============================================================================
// Contrato-alvo do repositório (backend)
// ----------------------------------------------------------------------------
// Hoje `src/lib/api.ts` implementa estas operações de forma síncrona e em
// memória. Quando o backend existir, o adapter HTTP implementa esta interface
// (mesmos nomes e formatos) e as telas passam a usar `await`.
//
// Regra de ouro: TODA operação recebe o ator e devolve erro de domínio tipado —
// a autorização nunca pode depender apenas da tela.
// ============================================================================

import type {
  Anexo,
  Atendimento,
  Documento,
  Especialidade,
  Evolucao,
  Orcamento,
  Paciente,
  Parcela,
  Procedimento,
  RegistroOdonto,
  StatusAtendimento,
  TipoAnexo,
  TipoDocumento,
  Usuario,
} from './types'

export interface ErroDominio {
  codigo:
    | 'NAO_AUTORIZADO'
    | 'FORA_DO_ESCOPO'
    | 'TRANSICAO_INVALIDA'
    | 'REGRA_CLINICA'
    | 'VALIDACAO'
    | 'CONFLITO_AGENDA'
    | 'NAO_ENCONTRADO'
  mensagem: string
}

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: ErroDominio }

export interface NovoAtendimento {
  pacienteId: number
  especialidadeId: number
  alunoId?: number
  data: string
  hora: string
  procedimentoId?: number
}

export interface NovoUsuario {
  nome: string
  email: string
  perfil: Usuario['perfil']
  cro?: string
  matricula?: string
  especialidadeIds: number[]
  supervisorId?: number | null
  telefone?: string
}

export interface ContratoRepositorio {
  // Sessão
  usuarioAtual(): Promise<Resultado<Usuario>>

  // Cadastros
  criarPaciente(ator: Usuario, dados: Partial<Paciente>): Promise<Resultado<Paciente>>
  criarUsuario(ator: Usuario, dados: NovoUsuario): Promise<Resultado<Usuario>>
  listarEspecialidades(): Promise<Especialidade[]>
  criarEspecialidade(ator: Usuario, dados: Omit<Especialidade, 'id'>): Promise<Resultado<Especialidade>>
  criarProcedimento(ator: Usuario, dados: Omit<Procedimento, 'id'>): Promise<Resultado<Procedimento>>

  // Fluxo
  criarAtendimento(ator: Usuario, dados: NovoAtendimento): Promise<Resultado<Atendimento>>
  moverStatus(ator: Usuario, atendimentoId: number, para: StatusAtendimento): Promise<Resultado<Atendimento>>

  // Prontuário
  registrarEvolucao(
    ator: Usuario,
    dados: { pacienteId: number; atendimentoId?: number; especialidadeId: number; texto: string },
  ): Promise<Resultado<Evolucao>>
  validarEvolucao(ator: Usuario, evolucaoId: number): Promise<Resultado<Evolucao>>
  registrarCondicao(
    ator: Usuario,
    dados: {
      pacienteId: number
      atendimentoId?: number
      especialidadeId: number
      dente: number
      face: RegistroOdonto['face']
      condicao: RegistroOdonto['condicao']
    },
  ): Promise<Resultado<RegistroOdonto>>

  // Anexos (upload direto no storage privado + confirmação de metadados)
  criarAnexo(
    ator: Usuario,
    dados: {
      pacienteId: number
      atendimentoId?: number
      especialidadeId: number
      tipo: TipoAnexo
      arquivo: { nome: string; mime: string; tamanhoBytes: number }
    },
  ): Promise<Resultado<{ anexo: Anexo; urlAssinada: string }>>

  // Documentos
  emitirDocumento(
    ator: Usuario,
    dados: {
      pacienteId: number
      atendimentoId?: number
      especialidadeId: number
      tipo: TipoDocumento
      titulo: string
      conteudo: string
    },
  ): Promise<Resultado<Documento>>
  validarDocumento(ator: Usuario, documentoId: number): Promise<Resultado<Documento>>

  // Financeiro
  criarOrcamento(
    ator: Usuario,
    dados: { pacienteId: number; procedimentoId: number; quantidade: number },
  ): Promise<Resultado<Orcamento>>
  decidirOrcamento(
    ator: Usuario,
    orcamentoId: number,
    decisao: 'Aprovado' | 'Recusado',
  ): Promise<Resultado<{ orcamento: Orcamento; parcelas: Parcela[] }>>
  baixarParcela(ator: Usuario, parcelaId: number): Promise<Resultado<Parcela>>
}
