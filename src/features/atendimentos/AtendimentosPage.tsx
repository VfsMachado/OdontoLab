import { useState } from 'react'
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  List,
  Plus,
  Timer,
  UserCheck,
  Users,
} from 'lucide-react'
import { moverStatus } from '../../lib/api'
import { COLUNAS, HOJE, PROXIMO, STATUS_LABEL, TRANSICOES } from '../../lib/constants'
import { useStore } from '../../lib/store'
import type { Atendimento, Status } from '../../lib/types'
import NovoAtendimentoModal from './NovoAtendimentoModal'

function useNomes() {
  const pacientes = useStore((s) => s.pacientes)
  const dentistas = useStore((s) => s.dentistas)
  return {
    paciente: (id: number) => pacientes.find((p) => p.id === id)?.nome ?? '—',
    dentista: (id: number) => dentistas.find((d) => d.id === id)?.nome ?? '—',
  }
}

const STATUS_BORDER_COLOR: Record<Status, string> = {
  AG: '#0d9488',
  FI: '#d97706',
  EM: '#2563eb',
  CO: '#059669',
  CA: '#e11d48',
  FA: '#64748b',
}

function Cartao({ a }: { a: Atendimento }) {
  const nomes = useNomes()
  const prox = PROXIMO[a.status]
  const trans = TRANSICOES[a.status]

  return (
    <div
      className="card"
      draggable
      style={{ borderLeftColor: STATUS_BORDER_COLOR[a.status] }}
      onDragStart={(e) => e.dataTransfer.setData('text/plain', String(a.id))}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <b>{nomes.paciente(a.pacienteId)}</b>
        <span className="mut" style={{ fontSize: 11, fontWeight: 700 }}>
          {a.hora}
        </span>
      </div>
      <span className="mut" style={{ display: 'block', marginTop: 2 }}>
        {nomes.dentista(a.dentistaId)}
      </span>
      <div className="chips">
        {a.procedimentos.map((p) => (
          <span className="chip" key={p}>
            {p}
          </span>
        ))}
      </div>
      <div className="acts">
        {prox && (
          <button className="sm p" onClick={() => moverStatus(a.id, prox[0])}>
            {prox[1]}
          </button>
        )}
        {trans.includes('FA') && (
          <button className="sm" onClick={() => moverStatus(a.id, 'FA')}>
            Faltou
          </button>
        )}
        {trans.includes('CA') && (
          <button className="sm dg" onClick={() => moverStatus(a.id, 'CA')}>
            Cancelar
          </button>
        )}
      </div>
    </div>
  )
}

export default function AtendimentosPage() {
  const atendimentos = useStore((s) => s.atendimentos)
  const nomes = useNomes()
  const [view, setView] = useState<'kanban' | 'lista'>('kanban')
  const [tab, setTab] = useState<'all' | Status>('all')
  const [modal, setModal] = useState(false)
  const [sobre, setSobre] = useState<Status | null>(null)

  const doDia = atendimentos.filter((a) => (a.data ?? HOJE) === HOJE)
  const lista = doDia
    .filter((a) => tab === 'all' || a.status === tab)
    .sort((a, b) => a.hora.localeCompare(b.hora))
  const conta = (s: 'all' | Status) => doDia.filter((a) => s === 'all' || a.status === s).length
  const extras = doDia.filter((a) => a.status === 'CA' || a.status === 'FA').length

  const stats = [
    { label: 'Hoje Total', val: doDia.length, icon: CalendarClock, color: '#0d9488', bg: 'var(--col)' },
    { label: 'Fila de Espera', val: conta('FI'), icon: Users, color: '#d97706', bg: 'var(--warn-bg)' },
    { label: 'Em Atendimento', val: conta('EM'), icon: Timer, color: '#2563eb', bg: 'var(--info-bg)' },
    { label: 'Concluídos', val: conta('CO'), icon: CheckCircle2, color: '#059669', bg: 'var(--ok-bg)' },
  ]

  return (
    <>
      <div className="top">
        <div>
          <h2>Painel de Atendimentos</h2>
          <span className="mut">Acompanhamento em tempo real do fluxo clínico diário</span>
        </div>
        <button className="p" onClick={() => setModal(true)}>
          <Plus size={16} /> Novo atendimento
        </button>
      </div>

      <div className="stats-grid">
        {stats.map((st) => {
          const Icon = st.icon
          return (
            <div key={st.label} className="stat-card">
              <div className="stat-icon" style={{ background: st.bg, color: st.color }}>
                <Icon size={22} />
              </div>
              <div className="stat-info">
                <span className="stat-label">{st.label}</span>
                <span className="stat-val">{st.val}</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="bar">
        <div className="tabs">
          {(['all', ...COLUNAS] as const).map((s) => (
            <button key={s} className={tab === s ? 'on' : ''} onClick={() => setTab(s)}>
              {s === 'all' ? 'Todos' : STATUS_LABEL[s]} ({conta(s)})
            </button>
          ))}
        </div>
        <div className="tabs">
          <button className={view === 'kanban' ? 'on' : ''} onClick={() => setView('kanban')}>
            <Layers size={14} /> Kanban
          </button>
          <button className={view === 'lista' ? 'on' : ''} onClick={() => setView('lista')}>
            <List size={14} /> Lista
          </button>
        </div>
      </div>

      {view === 'kanban' ? (
        <div className="kan">
          {COLUNAS.map((s) => {
            const itens = lista.filter((a) => a.status === s)
            return (
              <div
                key={s}
                className={`colm ${sobre === s ? 'over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setSobre(s)
                }}
                onDragLeave={() => setSobre(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  setSobre(null)
                  moverStatus(Number(e.dataTransfer.getData('text/plain')), s)
                }}
              >
                <h3>
                  <span>{STATUS_LABEL[s]}</span>
                  <span>{itens.length}</span>
                </h3>
                {itens.map((a) => (
                  <Cartao key={a.id} a={a} />
                ))}
                {!itens.length && (
                  <div className="empty">
                    <Clock size={24} style={{ opacity: 0.3 }} />
                    <span>Nenhum atendimento nesta coluna</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="wrap">
          <table>
            <thead>
              <tr>
                <th>Hora</th>
                <th>Paciente</th>
                <th>Dentista</th>
                <th>Procedimentos</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((a) => {
                const prox = PROXIMO[a.status]
                return (
                  <tr key={a.id}>
                    <td>
                      <b>{a.hora}</b>
                    </td>
                    <td>{nomes.paciente(a.pacienteId)}</td>
                    <td>{nomes.dentista(a.dentistaId)}</td>
                    <td>
                      <div className="chips" style={{ margin: 0 }}>
                        {a.procedimentos.map((p) => (
                          <span key={p} className="chip">
                            {p}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className="bd">{STATUS_LABEL[a.status]}</span>
                    </td>
                    <td>
                      {prox && (
                        <button className="sm p" onClick={() => moverStatus(a.id, prox[0])}>
                          {prox[1]}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {!lista.length && (
                <tr>
                  <td colSpan={6} className="empty">
                    Nenhum atendimento encontrado para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {extras > 0 && (
        <p className="mut" style={{ marginTop: 12 }}>
          Obs: {extras} atendimento(s) do dia foram cancelados ou marcados como falta (registrados no histórico do paciente).
        </p>
      )}

      {modal && <NovoAtendimentoModal onClose={() => setModal(false)} />}
    </>
  )
}
