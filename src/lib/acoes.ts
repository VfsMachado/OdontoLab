// ============================================================================
// Ações usadas pelas telas
// ----------------------------------------------------------------------------
// Cada ação roda a regra de `api.ts` aqui mesmo (feedback imediato e mesma
// mensagem de erro) e, se passar, é enviada ao servidor, que a executa de novo
// como autoridade e devolve o estado oficial.
// ============================================================================

import * as regras from './api'
import type { ArquivoInfo } from './api'
import { enviarAcao, enviarAnexo } from './servidor'

type Fn = (...args: never[]) => unknown

/** Envolve a regra local: se ela aceitar, a mesma chamada vai para o servidor. */
function sincronizada<F extends Fn>(nome: string, regra: F): F {
  return ((...args: Parameters<F>) => {
    const r = regra(...args)
    if (r !== false && r !== null) enviarAcao(nome, args)
    return r
  }) as F
}

export const moverStatus = sincronizada('moverStatus', regras.moverStatus)
export const validarAtendimento = sincronizada('validarAtendimento', regras.validarAtendimento)
export const criarAtendimento = sincronizada('criarAtendimento', regras.criarAtendimento)
export const editarAtendimento = sincronizada('editarAtendimento', regras.editarAtendimento)
export const criarPaciente = sincronizada('criarPaciente', regras.criarPaciente)
export const editarPaciente = sincronizada('editarPaciente', regras.editarPaciente)
export const arquivarPaciente = sincronizada('arquivarPaciente', regras.arquivarPaciente)
export const reativarPaciente = sincronizada('reativarPaciente', regras.reativarPaciente)
export const editarUsuario = sincronizada('editarUsuario', regras.editarUsuario)
export const registrarProcedimento = sincronizada('registrarProcedimento', regras.registrarProcedimento)
export const removerProcedimento = sincronizada('removerProcedimento', regras.removerProcedimento)
export const criarUsuario = sincronizada('criarUsuario', regras.criarUsuario)
export const alternarAtivoUsuario = sincronizada('alternarAtivoUsuario', regras.alternarAtivoUsuario)
export const redefinirSenha = sincronizada('redefinirSenha', regras.redefinirSenha)
export const criarEspecialidade = sincronizada('criarEspecialidade', regras.criarEspecialidade)
export const alternarEspecialidadeAtiva = sincronizada('alternarEspecialidadeAtiva', regras.alternarEspecialidadeAtiva)
export const criarProcedimento = sincronizada('criarProcedimento', regras.criarProcedimento)
export const registrarCondicao = sincronizada('registrarCondicao', regras.registrarCondicao)
export const salvarEvolucao = sincronizada('salvarEvolucao', regras.salvarEvolucao)
export const validarEvolucao = sincronizada('validarEvolucao', regras.validarEvolucao)
export const retificarEvolucao = sincronizada('retificarEvolucao', regras.retificarEvolucao)
export const emitirDocumento = sincronizada('emitirDocumento', regras.emitirDocumento)
export const validarDocumento = sincronizada('validarDocumento', regras.validarDocumento)
export const retificarDocumento = sincronizada('retificarDocumento', regras.retificarDocumento)
export const criarOrcamento = sincronizada('criarOrcamento', regras.criarOrcamento)
export const decidirOrcamento = sincronizada('decidirOrcamento', regras.decidirOrcamento)
export const pagarParcela = sincronizada('pagarParcela', regras.pagarParcela)

/** Anexo: prévia local imediata (blob) e upload do binário para o servidor. */
export function anexarArquivo(d: {
  pacienteId: number
  atendimentoId?: number
  tipo: Parameters<typeof regras.anexarArquivo>[0]['tipo']
  file: File
  descricao?: string
}): boolean {
  const info: ArquivoInfo = { name: d.file.name, size: d.file.size, type: d.file.type }
  const ok = regras.anexarArquivo({ ...d, file: info, url: URL.createObjectURL(d.file) })
  if (ok)
    enviarAnexo(d.file, {
      pacienteId: d.pacienteId,
      atendimentoId: d.atendimentoId,
      tipo: d.tipo,
      descricao: d.descricao,
    })
  return ok
}

export { atendimentoEmCursoDo, especialidadeDoContexto, MOTIVO_MIN, SENHA_MIN } from './api'
