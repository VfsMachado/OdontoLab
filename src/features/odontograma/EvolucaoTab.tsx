import { useState } from 'react'
import { FileEdit, History, Send, ShieldCheck } from 'lucide-react'
import type { Atendimento, Paciente } from '../../domain/types'
import { dentroDoEscopo } from '../../domain/perfis'
import { salvarEvolucao, validarEvolucao } from '../../lib/acoes'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { fmtData } from '../../lib/utils'

export default function EvolucaoTab({
  paciente,
  atendimento,
}: {
  paciente: Paciente
  atendimento?: Atendimento
}) {
  const evolucoes = useStore((s) => s.evolucoes)
  const atendimentos = useStore((s) => s.atendimentos)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()

  const [texto, setTexto] = useState('')
  const [espSel, setEspSel] = useState<number | undefined>(
    atendimento?.especialidadeId ?? undefined,
  )

  const atendimentosPac = atendimentos
    .filter((a) => a.pacienteId === paciente.id && dentroDoEscopo(usuario, a.especialidadeId))
    .sort((a, b) => `${b.data}${b.hora}`.localeCompare(`${a.data}${a.hora}`))

  const [atSel, setAtSel] = useState<number | undefined>(
    atendimento?.id ?? atendimentosPac[0]?.id,
  )

  const visiveis = evolucoes.filter(
    (e) => e.pacienteId === paciente.id && dentroDoEscopo(usuario, e.especialidadeId),
  )

  const escolhido = atendimentosPac.find((a) => a.id === atSel)
  const especialidadeId =
    escolhido?.especialidadeId ?? espSel ?? atendimento?.especialidadeId ?? undefined

  const nomeDe = (uid?: number) => usuarios.find((u) => u.id === uid)?.nome ?? '—'
  const pendentes = visiveis.filter((e) => !e.validadoPorId)

  return (
    <div className="two">
      <div className="box">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <FileEdit size={18} style={{ color: 'var(--ac)' }} />
          <h3 style={{ margin: 0 }}>Registrar nova evolução clínica</h3>
        </div>

        <label style={{ display: 'block', marginBottom: 10 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700 }}>Atendimento</span>
          <select
            value={atSel ?? ''}
            onChange={(e) => {
              setAtSel(e.target.value ? Number(e.target.value) : undefined)
              setEspSel(undefined)
            }}
            style={{ width: '100%', marginTop: 4 }}
          >
            {atendimentosPac.map((a) => (
              <option key={a.id} value={a.id}>
                {fmtData(a.data)} {a.hora} · {especialidades.find((e) => e.id === a.especialidadeId)?.sigla} ·{' '}
                {a.status}
              </option>
            ))}
            {!atendimentosPac.length && <option value="">Sem atendimento na sua especialidade</option>}
          </select>
        </label>

        <textarea
          rows={7}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Descreva o procedimento executado, queixas, materiais, intercorrências e recomendações pós-consulta..."
          disabled={!pode('clinica.editar')}
        />
        <div className="acts" style={{ marginTop: 12 }}>
          <button
            className="p"
            disabled={!pode('clinica.editar')}
            onClick={() => {
              if (salvarEvolucao(paciente.id, texto, atSel, especialidadeId)) setTexto('')
            }}
          >
            <Send size={14} /> Salvar no prontuário
          </button>
          {!atSel && (
            <span className="mut" style={{ fontSize: 11 }}>
              Selecione um atendimento para vincular a evolução.
            </span>
          )}
        </div>
        {atendimento && (
          <p className="mut" style={{ fontSize: 11, marginTop: 10 }}>
            Atendimento em curso: {fmtData(atendimento.data)} ·{' '}
            {especialidades.find((e) => e.id === atendimento.especialidadeId)?.nome}
          </p>
        )}
      </div>

      <div className="box">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <History size={18} style={{ color: 'var(--mut)' }} />
          <h3 style={{ margin: 0 }}>Evoluções ({visiveis.length})</h3>
          {pendentes.length > 0 && <span className="bd warn">{pendentes.length} sem validação</span>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {visiveis.map((e) => (
            <div
              key={e.id}
              style={{
                padding: 12,
                background: 'var(--col)',
                borderRadius: 10,
                border: '1px solid var(--bd)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <b>{fmtData(e.criadoEm.slice(0, 10))}</b>
                <div className="chips" style={{ margin: 0 }}>
                  <span className="chip">
                    {especialidades.find((x) => x.id === e.especialidadeId)?.sigla}
                  </span>
                  {e.validadoPorId ? (
                    <span className="bd ok">
                      <ShieldCheck size={11} /> validado
                    </span>
                  ) : (
                    <span className="bd warn">aguardando validação</span>
                  )}
                </div>
              </div>
              <p style={{ margin: 0, whiteSpace: 'pre-line', fontSize: 13.5 }}>{e.texto}</p>
              <div
                style={{
                  marginTop: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span className="mut" style={{ fontSize: 11 }}>
                  Aluno: {nomeDe(e.autorId)}
                  {e.validadoPorId ? ` · Validado por ${nomeDe(e.validadoPorId)}` : ''}
                </span>
                {!e.validadoPorId && pode('clinica.validar') && (
                  <button className="sm" onClick={() => validarEvolucao(e.id)}>
                    <ShieldCheck size={12} /> Validar
                  </button>
                )}
              </div>
            </div>
          ))}
          {!visiveis.length && (
            <p className="mut">Nenhuma evolução registrada na sua especialidade.</p>
          )}
        </div>
      </div>
    </div>
  )
}
