// ============================================================================
// Políticas configuráveis — decisões que dependem do cliente/curso
// ----------------------------------------------------------------------------
// Cada item corresponde a uma pergunta aberta do documento de refinamento.
// Trocar o valor aqui muda o comportamento do sistema SEM tocar nas regras.
// Detalhes e justificativas: docs/DOMINIO.md (seção "Decisões abertas").
// ============================================================================

export const POLITICAS = {
  /**
   * Q1 — Existe perfil de professor/supervisor? Ele precisa validar a evolução
   * antes do atendimento ser considerado "fechado"?
   * 'obrigatoria' = aluno conclui, mas fica pendente de validação do supervisor.
   * 'opcional'    = aluno conclui direto; professor pode validar depois.
   * 'dispensada'  = validação não se aplica (curso sem supervisão formal).
   */
  validacaoSupervisor: 'obrigatoria' as 'obrigatoria' | 'opcional' | 'dispensada',

  /**
   * Q3 — O aluno vê que o paciente tem histórico em OUTRA especialidade?
   * 'indicador' = apenas um aviso, sem conteúdo clínico.
   * 'nada'      = não vê absolutamente nada.
   */
  visaoOutrasEspecialidades: 'indicador' as 'indicador' | 'nada',

  /** Q4 — O aluno vê os valores dos procedimentos que realiza? */
  alunoPodeVerValores: false,

  /** Q5 — Paciente pertence ao curso (atendido por várias especialidades). */
  pacientePertenceAoCurso: true,

  /** Q6 — O aluno agenda o retorno dentro do próprio atendimento. */
  alunoAgendaRetornoNoAtendimento: true,

  /** Conclusão só é liberada com evolução e procedimento registrados. */
  exigirEvolucaoParaConcluir: true,
  exigirProcedimentoParaConcluir: true,

  /**
   * LGPD + guarda de prontuário: paciente nunca é apagado. "Remover" vira
   * arquivar (some das listas e da agenda), e o prontuário fica guardado por
   * este prazo a partir do último registro (Lei 13.787/2018: mínimo de 20 anos).
   */
  retencaoProntuarioAnos: 20,

  /** Q7 — Anexos: limite e tipos aceitos (DICOM de tomografia é binário). */
  anexos: {
    limiteMb: 25,
    /** MIME aceitos no MVP. DICOM entra apenas como referência, sem preview. */
    aceitos: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      'application/dicom',
    ] as string[],
    aceitaDicom: true,
  },
} as const

export type Politicas = typeof POLITICAS
