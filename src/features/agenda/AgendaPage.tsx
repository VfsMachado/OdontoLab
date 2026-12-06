import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Stethoscope } from 'lucide-react'
import { dentroDoEscopo } from '../../domain/perfis'
import { HOJE, somarDias } from '../../lib/constants'
import { usePode, useStore, useUsuario } from '../../lib/store'
import AcessoNegado from '../../components/AcessoNegado'
import NovoAtendimentoModal from '../atendimentos/NovoAtendimentoModal'
import AgendamentoModal from '../atendimentos/AgendamentoModal'
import { podeEditarAtendimento } from '../../domain/atendimento'
import type { Atendimento } from '../../domain/types'

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const HORAS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17]
/** Segunda-feira da semana atual (no fuso da clínica); no domingo, já mostra a próxima semana. */
const SEGUNDA_BASE = (() => {
  const [a, m, d] = HOJE.split('-').map(Number)
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay() // 0 = domingo
  return somarDias(HOJE, diaSemana === 0 ? 1 : 1 - diaSemana)
})()

export default function AgendaPage() {
  const atendimentos = useStore((s) => s.atendimentos)
  const pacientes = useStore((s) => s.pacientes)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()
  const navigate = useNavigate()
  const [semana, setSemana] = useState(0)
  const [filtro, setFiltro] = useState(0)
  const [modal, setModal] = useState<{ data?: string; hora?: string } | null>(null)
  const [remarcar, setRemarcar] = useState<Atendimento | null>(null)

  if (!pode('agenda.ver')) return <AcessoNegado recurso="a agenda" />

  const dias = DIAS.map((_, i) => somarDias(SEGUNDA_BASE, 7 * semana + i))

  const visiveis = atendimentos.filter((a) => dentroDoEscopo(usuario, a.especialidadeId))
  const especialidadesOk = especialidades.filter(
    (e) => e.ativa && dentroDoEscopo(usuario, e.id),
  )

  return (
    <>
      <div className="top">
        <div>
          <span className="sobrelinha">Agenda</span>
          <h2>Semana da clínica</h2>
          <span className="mut">
            Grade por especialidade e aluno
            {usuario.perfil !== 'ADMIN' && usuario.perfil !== 'RECEPCAO'
              ? ' — apenas a sua especialidade'
              : ''}
          </span>
        </div>
        {pode('agenda.criar') && (
          <button className="p" onClick={() => setModal({})}>
            <Plus size={16} /> Novo agendamento
          </button>
        )}
      </div>

      <div className="bar">
        <div className="tabs">
          <button onClick={() => setSemana(semana - 1)} aria-label="Semana anterior">
            <ChevronLeft size={16} /> Anterior
          </button>
          <button className={semana === 0 ? 'on' : ''} onClick={() => setSemana(0)}>
            Esta Semana
          </button>
          <button onClick={() => setSemana(semana + 1)} aria-label="Próxima semana">
            Próxima <ChevronRight size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Stethoscope size={16} style={{ color: 'var(--mut)' }} />
          <select
            value={filtro}
            onChange={(e) => setFiltro(Number(e.target.value))}
            aria-label="Filtrar por especialidade"
          >
            <option value={0}>Todas as especialidades</option>
            {especialidadesOk.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome} ({e.sigla})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="wrap">
        <table style={{ minWidth: 820 }}>
          <thead>
            <tr>
              <th style={{ width: 80 }}>Horário</th>
              {dias.map((d, i) => {
                const isHoje = d === HOJE
                return (
                  <th
                    key={d}
                    style={{
                      background: isHoje ? 'var(--ac-light)' : undefined,
                      color: isHoje ? 'var(--ac)' : undefined,
                    }}
                  >
                    {DIAS[i]} {d.slice(8)}/{d.slice(5, 7)}
                    {isHoje && (
                      <span className="bd ok" style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px' }}>
                        Hoje
                      </span>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {HORAS.map((h) => (
              <tr key={h}>
                <th style={{ textAlign: 'center', fontWeight: 700, color: 'var(--mut)' }}>
                  {String(h).padStart(2, '0')}:00
                </th>
                {dias.map((d) => {
                  const ags = visiveis.filter(
                    (a) =>
                      a.data === d &&
                      Number(a.hora.slice(0, 2)) === h &&
                      a.status !== 'CA' &&
                      a.status !== 'FA' &&
                      (!filtro || a.especialidadeId === filtro),
                  )
                  return (
                    <td
                      key={d}
                      className="slot"
                      onClick={() =>
                        pode('agenda.criar') &&
                        setModal({ data: d, hora: `${String(h).padStart(2, '0')}:00` })
                      }
                      title={pode('agenda.criar') ? 'Clique para agendar neste horário' : undefined}
                    >
                      {ags.map((a) => {
                        const pac = pacientes.find((p) => p.id === a.pacienteId)?.nome.split(' ')[0]
                        const aluno = usuarios.find((u) => u.id === a.alunoId)?.nome.split(' ').slice(-1)[0]
                        const esp = especialidades.find((e) => e.id === a.especialidadeId)?.sigla
                        return (
                          <div
                            key={a.id}
                            className="chip"
                            onClick={(e) => {
                              e.stopPropagation()
                              if (podeEditarAtendimento(usuario, a)) setRemarcar(a)
                              else navigate(`/pacientes/${a.pacienteId}`)
                            }}
                            title={podeEditarAtendimento(usuario, a) ? 'Clique para editar/remarcar ou abrir o prontuário' : 'Abrir prontuário'}
                            style={{
                              display: 'block',
                              marginBottom: 4,
                              background: 'var(--col-hover)',
                              border: '1px solid var(--bd)',
                              lineHeight: 1.3,
                              cursor: 'pointer',
                            }}
                          >
                            <span style={{ fontWeight: 700, color: 'var(--ac)' }}>{a.hora}</span>{' '}
                            <b>{pac}</b>
                            <span className="mut" style={{ display: 'block', fontSize: 10 }}>
                              {esp} · {aluno ?? 'sem aluno'}
                            </span>
                          </div>
                        )
                      })}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mut" style={{ marginTop: 12 }}>
        Dica: clique em qualquer horário da grade para abrir o agendamento pré-preenchido. O aluno é
        vinculado ao puxar o paciente da fila.
      </p>

      {modal && <NovoAtendimentoModal inicial={modal} onClose={() => setModal(null)} />}
      {remarcar && <AgendamentoModal atendimento={remarcar} onClose={() => setRemarcar(null)} />}
    </>
  )
}
