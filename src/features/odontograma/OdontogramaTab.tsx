import { useMemo, useState } from 'react'
import {
  Check,
  ClipboardList,
  Filter,
  Info,
  ShieldCheck,
} from 'lucide-react'
import type { Atendimento, Condicao, Paciente } from '../../domain/types'
import { dentroDoEscopo } from '../../domain/perfis'
import { CONDICOES, FACES } from '../../lib/constants'
import { registrarCondicao } from '../../lib/acoes'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { fmtData } from '../../lib/utils'

const PERMANENTES = [
  [[18, 17, 16, 15, 14, 13, 12, 11], [21, 22, 23, 24, 25, 26, 27, 28]],
  [[48, 47, 46, 45, 44, 43, 42, 41], [31, 32, 33, 34, 35, 36, 37, 38]],
]
const DECIDUOS = [
  [[55, 54, 53, 52, 51], [61, 62, 63, 64, 65]],
  [[85, 84, 83, 82, 81], [71, 72, 73, 74, 75]],
]

export default function OdontogramaTab({
  paciente,
  atendimento,
}: {
  paciente: Paciente
  atendimento?: Atendimento
}) {
  const registros = useStore((s) => s.registros)
  const atendimentos = useStore((s) => s.atendimentos)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()

  const especs = especialidades.filter((e) => dentroDoEscopo(usuario, e.id))
  const [espSel, setEspSel] = useState<number | undefined>(
    atendimento?.especialidadeId ?? especs[0]?.id,
  )
  const [deciduos, setDeciduos] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const [cond, setCond] = useState<Condicao>('carie')
  const [face, setFace] = useState(FACES[0])
  const [filtroCondicao, setFiltroCondicao] = useState<'all' | Condicao>('all')

  const especialidadeId =
    espSel ?? atendimento?.especialidadeId ?? especs[0]?.id ?? especialidades[0]?.id ?? 1

  // Registro só no atendimento em cadeira desta especialidade (regra também no servidor).
  const atendimentoVinculo = useMemo(() => {
    if (atendimento && atendimento.especialidadeId === especialidadeId && atendimento.status === 'EM') return atendimento
    return atendimentos.find(
      (a) => a.pacienteId === paciente.id && a.especialidadeId === especialidadeId && a.status === 'EM',
    )
  }, [atendimentos, atendimento, paciente.id, especialidadeId])
  const [motivo, setMotivo] = useState('')

  const doEscopo = registros.filter(
    (r) => r.pacienteId === paciente.id && r.especialidadeId === especialidadeId,
  )

  // Mapa dente → condição mais recente (a lista vem do mais novo para o mais antigo).
  const mapa: Record<number, Condicao> = {}
  for (const r of [...doEscopo].reverse()) mapa[r.dente] = r.condicao

  const historico = doEscopo
  const ultimoNaFace =
    sel === null ? undefined : doEscopo.find((r) => r.dente === sel && r.face === face)
  const corrigindo =
    !!ultimoNaFace && ultimoNaFace.atendimentoId === atendimentoVinculo?.id && ultimoNaFace.condicao !== cond
  const nomeDe = (uid: number) => usuarios.find((u) => u.id === uid)?.nome.split(' ').slice(-1)[0] ?? '—'

  const contagem = (c: Condicao) => Object.values(mapa).filter((x) => x === c).length

  const renderTooth = (n: number, superior: boolean) => {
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
          borderRadius: superior ? undefined : '16px 16px 10px 10px',
          alignItems: superior ? undefined : 'flex-start',
          padding: superior ? undefined : '4px 0 0',
          opacity: destacado ? 1 : 0.25,
        }}
        onClick={() => {
          if (!pode('clinica.editar') || !atendimentoVinculo) return
          setMotivo('')
          setSel(n)
          setCond(mapa[n] ?? 'higido')
        }}
      >
        <span>{n}</span>
      </button>
    )
  }

  return (
    <div className="two">
      <div className="box">
        <div className="stats-grid" style={{ marginBottom: 14 }}>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Cáries ativas</span>
              <span className="stat-val" style={{ color: contagem('carie') ? 'var(--bad)' : 'inherit', fontSize: 18 }}>
                {contagem('carie')}
              </span>
            </div>
          </div>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Canal</span>
              <span className="stat-val" style={{ color: contagem('canal') ? 'var(--warn)' : 'inherit', fontSize: 18 }}>
                {contagem('canal')}
              </span>
            </div>
          </div>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Restaurações</span>
              <span className="stat-val" style={{ color: 'var(--info)', fontSize: 18 }}>
                {contagem('restauracao')}
              </span>
            </div>
          </div>
          <div className="stat-card" style={{ padding: 12 }}>
            <div className="stat-info">
              <span className="stat-label">Implantes e ausentes</span>
              <span className="stat-val" style={{ color: 'var(--ok)', fontSize: 18 }}>
                {contagem('implante') + contagem('ausente')}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div className="tabs">
            <button
              className={deciduos ? '' : 'on'}
              onClick={() => {
                setDeciduos(false)
                setSel(null)
              }}
            >
              Permanentes (32)
            </button>
            <button
              className={deciduos ? 'on' : ''}
              onClick={() => {
                setDeciduos(true)
                setSel(null)
              }}
            >
              Decíduos (20)
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={especialidadeId}
              onChange={(e) => {
                setEspSel(Number(e.target.value))
                setSel(null)
              }}
              aria-label="Especialidade do odontograma"
              style={{ fontSize: 12, padding: '4px 8px' }}
            >
              {especs.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Filter size={14} style={{ color: 'var(--mut)' }} />
              <select
                value={filtroCondicao}
                onChange={(e) => setFiltroCondicao(e.target.value as 'all' | Condicao)}
                style={{ fontSize: 12, padding: '4px 8px' }}
                aria-label="Filtrar dentes por condição"
              >
                <option value="all">Todas as condições</option>
                {(Object.keys(CONDICOES) as Condicao[]).map((k) => (
                  <option key={k} value={k}>
                    {CONDICOES[k][0]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', margin: '6px 0', fontSize: 11, color: 'var(--mut)', fontWeight: 700, letterSpacing: '0.05em' }}>
          Arcada superior · vista vestibular
        </div>

        <div className="arch">
          {(deciduos ? DECIDUOS[0] : PERMANENTES[0]).map((lado, j) => (
            <div className="half" key={`sup-${j}`}>
              {lado.map((n) => renderTooth(n, true))}
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', margin: '14px 0 6px', fontSize: 11, color: 'var(--mut)', fontWeight: 700, letterSpacing: '0.05em' }}>
          Arcada inferior · vista vestibular
        </div>

        <div className="arch">
          {(deciduos ? DECIDUOS[1] : PERMANENTES[1]).map((lado, j) => (
            <div className="half" key={`inf-${j}`}>
              {lado.map((n) => renderTooth(n, false))}
            </div>
          ))}
        </div>

        <div className="leg">
          {(Object.keys(CONDICOES) as Condicao[]).map((k) => (
            <span key={k} style={{ display: 'inline-flex', alignItems: 'center' }}>
              <i className="dot" style={{ background: CONDICOES[k][1] }} />
              {CONDICOES[k][0]}
            </span>
          ))}
        </div>

        {sel !== null ? (
          <div className="box" style={{ marginTop: 14, background: 'var(--col)', borderColor: 'var(--ac)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <ClipboardList size={16} style={{ color: 'var(--ac)' }} />
              <h3 style={{ margin: 0 }}>Registrar condição no dente {sel}</h3>
            </div>
            <div className="acts">
              <select
                value={cond}
                onChange={(e) => setCond(e.target.value as Condicao)}
                aria-label="Condição"
                style={{ flex: 1 }}
              >
                {(Object.keys(CONDICOES) as Condicao[]).map((k) => (
                  <option key={k} value={k}>
                    {CONDICOES[k][0]}
                  </option>
                ))}
              </select>
              <select
                value={face}
                onChange={(e) => setFace(e.target.value as (typeof FACES)[number])}
                aria-label="Face"
                style={{ flex: 1 }}
              >
                {FACES.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <button
                className="p"
                onClick={() => {
                  if (
                    registrarCondicao(paciente.id, sel, cond, face, {
                      atendimentoId: atendimentoVinculo?.id,
                      especialidadeId,
                      motivo,
                    })
                  )
                    setMotivo('')
                }}
              >
                <Check size={14} /> Salvar no dente {sel}
              </button>
            </div>
            {corrigindo && (
              <label className="campo" style={{ marginTop: 10 }}>
                <span>Este dente e face já foram lançados neste atendimento. Motivo da correção</span>
                <input
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  maxLength={300}
                  placeholder="Ex.: face lançada errada"
                />
              </label>
            )}
            <span className="nota">
              Vinculado ao atendimento de {fmtData(atendimentoVinculo?.data ?? '')}. O histórico nunca é apagado:
              um lançamento novo fica por cima do anterior.
            </span>
          </div>
        ) : (
          <p className="mut" style={{ textAlign: 'center', margin: '14px 0 0' }}>
            {!pode('clinica.editar')
              ? 'Somente o aluno ou professor da especialidade registra condições.'
              : atendimentoVinculo
                ? 'Selecione um dente para registrar cárie, canal, restauração ou ausência.'
                : 'Registro no odontograma só com o paciente em atendimento nesta especialidade.'}
          </p>
        )}

        <div className="aviso" style={{ marginTop: 14 }}>
          <ShieldCheck size={15} />
          <span>
            Odontograma exibido apenas para <b>{especialidades.find((e) => e.id === especialidadeId)?.nome}</b>.
            Registros de outras especialidades não são carregados.
          </span>
        </div>
      </div>

      <div className="box">
        <h3>Histórico odontológico — {especialidades.find((e) => e.id === especialidadeId)?.sigla}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {historico.map((r) => (
            <div
              key={r.id}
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
                  {r.face}
                </span>
              </div>
              <div style={{ margin: '6px 0', fontSize: 13.5 }}>
                {r.anterior ? `${CONDICOES[r.anterior][0]} → ` : ''}
                <b style={{ color: CONDICOES[r.condicao][1] }}>{CONDICOES[r.condicao][0]}</b>
              </div>
              {r.motivo && <p className="motivo">Correção · {r.motivo}</p>}
              <span className="mut" style={{ fontSize: 11 }}>
                {fmtData(r.criadoEm.slice(0, 10))} · {nomeDe(r.autorId)}
              </span>
            </div>
          ))}
          {!historico.length && (
            <p className="mut">
              <Info size={14} style={{ verticalAlign: -2 }} /> Nenhuma anotação odontográfica nesta
              especialidade.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
