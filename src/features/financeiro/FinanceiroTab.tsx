import { AlertTriangle, CheckCircle2, Clock, DollarSign } from 'lucide-react'
import { pagarParcela } from '../../lib/acoes'
import { HOJE } from '../../lib/constants'
import { usePode, useStore } from '../../lib/store'
import type { Paciente } from '../../domain/types'
import { brl, fmtData, statusParcela } from '../../lib/utils'

export default function FinanceiroTab({ paciente }: { paciente: Paciente }) {
  const todas = useStore((s) => s.parcelas)
  const pode = usePode()
  const parcelas = todas.filter((p) => p.pacienteId === paciente.id)
  const abertas = parcelas.filter((p) => !p.pago)
  const atrasadas = abertas.filter((p) => p.vencimento < HOJE)
  const pagas = parcelas.filter((p) => p.pago)
  const soma = (a: typeof parcelas) => a.reduce((s, p) => s + p.valor, 0)

  return (
    <>
      <div className="stats-grid" style={{ marginBottom: 18 }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--info-bg)', color: 'var(--info)' }}>
            <Clock size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Total em Aberto</span>
            <span className="stat-val">{brl(soma(abertas))}</span>
          </div>
        </div>

        <div className="stat-card">
          <div
            className="stat-icon"
            style={{
              background: atrasadas.length ? 'var(--bad-bg)' : 'var(--col)',
              color: atrasadas.length ? 'var(--bad)' : 'var(--mut)',
            }}
          >
            <AlertTriangle size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Em Atraso</span>
            <span className="stat-val" style={{ color: atrasadas.length ? 'var(--bad)' : 'inherit' }}>
              {brl(soma(atrasadas))}
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--ok-bg)', color: 'var(--ok)' }}>
            <CheckCircle2 size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Total Liquidado</span>
            <span className="stat-val">{brl(soma(pagas))}</span>
          </div>
        </div>
      </div>

      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Origem</th>
              <th>Parcela</th>
              <th>Valor</th>
              <th>Vencimento</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {parcelas.map((p) => {
              const [rotulo, tom] = statusParcela(p)
              return (
                <tr key={p.id}>
                  <td>
                    <b>{p.descricao}</b>
                  </td>
                  <td>
                    {p.numero}/{p.total}
                  </td>
                  <td>{brl(p.valor)}</td>
                  <td>{fmtData(p.vencimento)}</td>
                  <td>
                    <span className={`bd ${tom}`}>{rotulo}</span>
                  </td>
                  <td>
                    {!p.pago && pode('financeiro.operar') && (
                      <button className="sm p" onClick={() => pagarParcela(p.id)}>
                        <CheckCircle2 size={13} /> Baixar pagamento
                      </button>
                    )}
                    {p.pago && <span className="mut" style={{ fontSize: 11 }}>Baixado</span>}
                  </td>
                </tr>
              )
            })}
            {!parcelas.length && (
              <tr>
                <td colSpan={6} className="empty">
                  <DollarSign size={24} style={{ opacity: 0.3 }} />
                  <span>Nenhuma cobrança ou parcela gerada para este paciente.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
