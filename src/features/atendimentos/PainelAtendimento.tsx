// ============================================================================
// Painel do atendimento em cadeira — tudo o que é preciso para concluir:
// procedimentos realizados, evolução clínica e os botões de encerramento.
// ============================================================================

import { useState } from 'react'
import { CheckCircle2, Circle, ClipboardList, Plus, RotateCcw, ShieldCheck, UserCog, X } from 'lucide-react'
import type { Atendimento } from '../../domain/types'
import { pendenciasConclusao, podeEditarAtendimento, validarTransicao } from '../../domain/atendimento'
import { POLITICAS } from '../../domain/politicas'
import { moverStatus, registrarProcedimento, removerProcedimento } from '../../lib/acoes'
import { usePode, useStore, useUsuario } from '../../lib/store'

interface Props {
  atendimento: Atendimento
  /** Leva o usuário à aba de evolução clínica. */
  onIrParaEvolucao: () => void
  /** Chamado depois de concluir (para abrir o agendamento do retorno). */
  onConcluido?: (a: Atendimento) => void
  /** Abre a edição (trocar responsável). */
  onEditar?: (a: Atendimento) => void
}

export default function PainelAtendimento({ atendimento: a, onIrParaEvolucao, onConcluido, onEditar }: Props) {
  const usuario = useUsuario()
  const pode = usePode()
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const procedimentos = useStore((s) => s.procedimentos)
  const evolucoes = useStore((s) => s.evolucoes)
  const atendimentos = useStore((s) => s.atendimentos)
  const [procSel, setProcSel] = useState('')

  const especialidade = especialidades.find((e) => e.id === a.especialidadeId)
  const aluno = usuarios.find((u) => u.id === a.alunoId)
  const opcoes = procedimentos.filter((p) => p.ativo && p.especialidadeId === a.especialidadeId)

  const temEvolucao = evolucoes.some((e) => e.atendimentoId === a.id)
  const temProcedimento = a.procedimentos.length > 0
  const pendencias = pendenciasConclusao({ temEvolucao, temProcedimento })
  const atorOcupado = atendimentos.some(
    (x) => x.id !== a.id && x.status === 'EM' && (x.alunoId === usuario.id || x.supervisorId === usuario.id),
  )
  const ctx = { ator: usuario, temEvolucao, temProcedimento, atorOcupado }
  const concluir = validarTransicao(a, 'CO', ctx)
  const devolver = validarTransicao(a, 'FI', ctx)
  const editaClinico =
    pode('clinica.editar') && (usuario.perfil !== 'ALUNO' || a.alunoId === undefined || a.alunoId === usuario.id)
  const ficaPendente =
    usuario.perfil === 'ALUNO' && POLITICAS.validacaoSupervisor === 'obrigatoria'

  return (
    <div className="painel-atendimento">
      <div className="painel-cab">
        <ClipboardList size={18} />
        <div>
          <b>Atendimento em curso</b>
          <span className="mut">
            {especialidade?.nome ?? '—'} · {a.hora} · {aluno?.nome ?? 'sem responsável'}
          </span>
        </div>
        {onEditar && podeEditarAtendimento(usuario, a) && (
          <button type="button" className="sm" style={{ marginLeft: 'auto' }} onClick={() => onEditar(a)}>
            <UserCog size={13} /> Trocar responsável
          </button>
        )}
      </div>

      <div className="painel-corpo">
        <div className="painel-item">
          <div className="painel-titulo">
            {temProcedimento ? <CheckCircle2 size={16} className="ok-ic" /> : <Circle size={16} className="pend-ic" />}
            <span>Procedimentos realizados</span>
          </div>
          <div className="chips" style={{ margin: '6px 0' }}>
            {a.procedimentos.map((nome, i) => (
              <span key={`${nome}-${i}`} className="chip chip-acao">
                {nome}
                {editaClinico && (
                  <button
                    type="button"
                    aria-label={`Remover ${nome}`}
                    onClick={() => removerProcedimento(a.id, i)}
                  >
                    <X size={12} />
                  </button>
                )}
              </span>
            ))}
            {!temProcedimento && <span className="mut" style={{ fontSize: 12 }}>Nenhum procedimento registrado.</span>}
          </div>
          {editaClinico && (
            <div className="painel-add">
              <select value={procSel} onChange={(e) => setProcSel(e.target.value)} aria-label="Procedimento">
                <option value="">Selecione o procedimento…</option>
                {opcoes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} · {p.nome}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="sm"
                disabled={!procSel}
                onClick={() => {
                  if (registrarProcedimento(a.id, Number(procSel))) setProcSel('')
                }}
              >
                <Plus size={13} /> Adicionar
              </button>
            </div>
          )}
        </div>

        <div className="painel-item">
          <div className="painel-titulo">
            {temEvolucao ? <CheckCircle2 size={16} className="ok-ic" /> : <Circle size={16} className="pend-ic" />}
            <span>Evolução clínica</span>
          </div>
          <span className="mut" style={{ fontSize: 12 }}>
            {temEvolucao ? 'Registrada neste atendimento.' : 'Ainda não registrada neste atendimento.'}
          </span>
          {!temEvolucao && pode('clinica.editar') && (
            <button type="button" className="sm" style={{ marginTop: 6 }} onClick={onIrParaEvolucao}>
              Registrar evolução
            </button>
          )}
        </div>
      </div>

      <div className="painel-rodape">
        <div className="mut" style={{ fontSize: 12, flex: 1 }}>
          {pendencias.length > 0 ? (
            <>
              Para concluir, falta: <b>{pendencias.join(' e ')}</b>.
            </>
          ) : !concluir.ok ? (
            concluir.motivo
          ) : ficaPendente ? (
            <>
              <ShieldCheck size={12} /> Ao concluir, o atendimento fica aguardando a validação do professor.
            </>
          ) : (
            'Tudo pronto para concluir.'
          )}
        </div>
        {devolver.ok && (
          <button type="button" className="sm" onClick={() => moverStatus(a.id, 'FI')}>
            <RotateCcw size={13} /> Devolver à fila
          </button>
        )}
        <button
          type="button"
          className="p"
          disabled={!concluir.ok}
          title={concluir.ok ? 'Concluir atendimento' : concluir.motivo}
          onClick={() => {
            if (moverStatus(a.id, 'CO')) onConcluido?.(a)
          }}
        >
          <CheckCircle2 size={15} /> Concluir atendimento
        </button>
      </div>
    </div>
  )
}
