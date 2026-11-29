import { useState } from 'react'
import {
  Activity,
  Check,
  ClipboardList,
  Filter,
  Info,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { CONDICOES, FACES } from '../../lib/constants'
import { registrarCondicao } from '../../lib/api'
import { useStore } from '../../lib/store'
import type { Paciente } from '../../lib/types'
import { fmtData } from '../../lib/utils'

const PERMANENTES = [
  [[18, 17, 16, 15, 14, 13, 12, 11], [21, 22, 23, 24, 25, 26, 27, 28]],
  [[48, 47, 46, 45, 44, 43, 42, 41], [31, 32, 33, 34, 35, 36, 37, 38]],
]
const DECIDUOS = [
  [[55, 54, 53, 52, 51], [61, 62, 63, 64, 65]],
  [[85, 84, 83, 82, 81], [71, 72, 73, 74, 75]],
]

export default function OdontogramaTab({ paciente }: { paciente: Paciente }) {
  const mapa = useStore((s) => s.odonto[paciente.id]) ?? {}
  const registros = useStore((s) => s.registros)
  const [deciduos, setDeciduos] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const [cond, setCond] = useState('carie')
  const [face, setFace] = useState(FACES[0])
  const [filtroCondicao, setFiltroCondicao] = useState<string>('all')

  const historico = registros.filter((r) => r.pacienteId === paciente.id)

  // Estatísticas dos dentes do paciente
  const totaisCondicoes: Record<string, number> = {}
  Object.values(mapa).forEach((c) => {
    totaisCondicoes[c] = (totaisCondicoes[c] || 0) + 1
  })

  const contagemCarie = totaisCondicoes['carie'] || 0
  const contagemCanal = totaisCondicoes['canal'] || 0
  const contagemRestauracao = totaisCondicoes['restauracao'] || 0
  const contagemImplante = totaisCondicoes['implante'] || 0
  const contagemAusente = totaisCondicoes['ausente'] || 0

  return (
    <div className="two">
      <div className="box">
        {/* Sumário Clínico Dental */}
        <div className="stats-grid" style={{ marginBottom: 14 }}>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Cáries Ativas</span>
              <span className="stat-val" style={{ color: contagemCarie ? 'var(--bad)' : 'inherit', fontSize: 18 }}>
                {contagemCarie}
              </span>
            </div>
          </div>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Endodontia (Canal)</span>
              <span className="stat-val" style={{ color: contagemCanal ? 'var(--warn)' : 'inherit', fontSize: 18 }}>
                {contagemCanal}
              </span>
            </div>
          </div>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Restaurações</span>
              <span className="stat-val" style={{ color: 'var(--info)', fontSize: 18 }}>
                {contagemRestauracao}
              </span>
            </div>
          </div>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Implantes / Ausentes</span>
              <span className="stat-val" style={{ color: 'var(--ok)', fontSize: 18 }}>
                {contagemImplante + contagemAusente}
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div className="tabs">
            <button
              className={deciduos ? '' : 'on'}
              onClick={() => {
                setDeciduos(false)
                setSel(null)
              }}
            >
              Permanentes (32 dentes)
            </button>
            <button
              className={deciduos ? 'on' : ''}
              onClick={() => {
                setDeciduos(true)
                setSel(null)
              }}
            >
              Decíduos / Infantil (20 dentes)
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Filter size={14} style={{ color: 'var(--mut)' }} />
            <select
              value={filtroCondicao}
              onChange={(e) => setFiltroCondicao(e.target.value)}
              style={{ fontSize: 12, padding: '4px 8px' }}
              aria-label="Filtrar dentes por condição"
            >
              <option value="all">Todas as condições</option>
              {Object.entries(CONDICOES).map(([k, [nome]]) => (
                <option key={k} value={k}>
                  {nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ textAlign: 'center', margin: '6px 0', fontSize: 11, color: 'var(--mut)', fontWeight: 700, letterSpacing: '0.05em' }}>
          ARCADA SUPERIOR (MAXILA) — VISTA VESTIBULAR
        </div>

        <div className="arch">
          {(deciduos ? DECIDUOS[0] : PERMANENTES[0]).map((lado, j) => (
            <div className="half" key={`sup-${j}`}>
              {lado.map((n) => {
                const c = mapa[n] ?? 'higido'
                const cor = CONDICOES[c][1]
                const destacado = filtroCondicao === 'all' || c === filtroCondicao

                return (
                  <button
                    key={n}
                    className={`tooth ${sel === n ? 'sel' : ''}`}
                    aria-label={`Dente ${n}, ${CONDICOES[c][0]}`}
                    style={{
                      borderColor: cor,
                      background: c !== 'higido' ? `${cor}33` : undefined,
                      opacity: destacado ? 1 : 0.25,
                      boxShadow: c !== 'higido' ? `0 0 8px ${cor}40` : undefined,
                    }}
                    onClick={() => {
                      setSel(n)
                      setCond(mapa[n] ?? 'higido')
                    }}
                  >
                    <span>{n}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', margin: '14px 0 6px', fontSize: 11, color: 'var(--mut)', fontWeight: 700, letterSpacing: '0.05em' }}>
          ARCADA INFERIOR (MANDÍBULA) — VISTA VESTIBULAR
        </div>

        <div className="arch">
          {(deciduos ? DECIDUOS[1] : PERMANENTES[1]).map((lado, j) => (
            <div className="half" key={`inf-${j}`}>
              {lado.map((n) => {
                const c = mapa[n] ?? 'higido'
                const cor = CONDICOES[c][1]
                const destacado = filtroCondicao === 'all' || c === filtroCondicao

                return (
                  <button
                    key={n}
                    className={`tooth ${sel === n ? 'sel' : ''}`}
                    aria-label={`Dente ${n}, ${CONDICOES[c][0]}`}
                    style={{
                      borderColor: cor,
                      background: c !== 'higido' ? `${cor}33` : undefined,
                      borderRadius: '16px 16px 10px 10px',
                      alignItems: 'flex-start',
                      padding: '4px 0 0',
                      opacity: destacado ? 1 : 0.25,
                      boxShadow: c !== 'higido' ? `0 0 8px ${cor}40` : undefined,
                    }}
                    onClick={() => {
                      setSel(n)
                      setCond(mapa[n] ?? 'higido')
                    }}
                  >
                    <span>{n}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <div className="leg">
          {Object.values(CONDICOES).map(([nome, cor]) => (
            <span key={nome} style={{ display: 'inline-flex', alignItems: 'center' }}>
              <i className="dot" style={{ background: cor }} />
              {nome}
            </span>
          ))}
        </div>

        {sel ? (
          <div
            className="box"
            style={{
              marginTop: 14,
              background: 'var(--col)',
              borderColor: 'var(--ac)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <ClipboardList size={16} style={{ color: 'var(--ac)' }} />
              <h3 style={{ margin: 0 }}>Registrar Condição no Dente {sel}</h3>
            </div>
            <div className="acts">
              <select
                value={cond}
                onChange={(e) => setCond(e.target.value)}
                aria-label="Condição"
                style={{ flex: 1 }}
              >
                {Object.entries(CONDICOES).map(([k, [nome]]) => (
                  <option key={k} value={k}>
                    {nome}
                  </option>
                ))}
              </select>
              <select
                value={face}
                onChange={(e) => setFace(e.target.value)}
                aria-label="Face"
                style={{ flex: 1 }}
              >
                {FACES.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <button
                className="p"
                onClick={() => registrarCondicao(paciente.id, sel, cond, face)}
              >
                <Check size={14} /> Salvar no Dente {sel}
              </button>
            </div>
          </div>
        ) : (
          <p className="mut" style={{ textAlign: 'center', margin: '14px 0 0' }}>
            Selecione qualquer elemento dental na arcada para registrar cárie, canal, restauração ou ausência.
          </p>
        )}
      </div>

      <div className="box">
        <h3>Histórico Odontológico Detalhado</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {historico.map((r, i) => (
            <div
              key={i}
              style={{
                padding: 12,
                background: 'var(--col)',
                borderRadius: 10,
                border: '1px solid var(--bd)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b>Dente #{r.dente}</b>
                <span className="bd" style={{ fontSize: 11 }}>
                  {r.face ?? 'Dente inteiro'}
                </span>
              </div>
              <div style={{ margin: '6px 0', fontSize: 13.5 }}>
                {r.anterior ? `${CONDICOES[r.anterior][0]} → ` : ''}
                <b style={{ color: CONDICOES[r.condicao]?.[1] ?? 'inherit' }}>
                  {CONDICOES[r.condicao][0]}
                </b>
              </div>
              <span className="mut" style={{ fontSize: 11 }}>
                {fmtData(r.data)} {r.dentista ? `· Dr(a). ${r.dentista}` : ''}
              </span>
            </div>
          ))}
          {!historico.length && (
            <p className="mut">Nenhuma anotação odontográfica registrada.</p>
          )}
        </div>
      </div>
    </div>
  )
}
