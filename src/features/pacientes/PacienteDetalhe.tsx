import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  FileCheck2,
  FileText,
  HeartPulse,
  Pill,
  Printer,
  ShieldAlert,
  User,
} from 'lucide-react'
import { STATUS_LABEL } from '../../lib/constants'
import { useCan, useStore } from '../../lib/store'
import { fmtData, idade } from '../../lib/utils'
import FinanceiroTab from '../financeiro/FinanceiroTab'
import OrcamentosTab from '../financeiro/OrcamentosTab'
import EvolucaoTab from '../odontograma/EvolucaoTab'
import OdontogramaTab from '../odontograma/OdontogramaTab'

const ABAS = [
  { k: 'dados', n: 'Prontuário & Anamnese', icon: User },
  { k: 'odonto', n: 'Odontograma', icon: ClipboardList, need: 'clin' },
  { k: 'evo', n: 'Evolução Clínica', icon: FileText, need: 'clin' },
  { k: 'presc', n: 'Prescrição & Receitas', icon: Pill, need: 'clin' },
  { k: 'fin', n: 'Financeiro & Parcelas', icon: CircleDollarSign, need: 'fin' },
  { k: 'orc', n: 'Orçamentos', icon: Calendar, need: 'fin' },
]

const RECEITAS_PADRAO = [
  {
    nome: 'Pós-operatório Cirúrgico Básico',
    medicamentos: [
      'Amoxicilina 500mg — Tomar 1 comprimido de 8 em 8 horas por 7 dias.',
      'Ibuprofeno 600mg — Tomar 1 comprimido de 8 em 8 horas se houver dor ou edema.',
      'Dipirona Sódica 500mg — Tomar 1 comprimido até de 6 em 6 horas em caso de dor intensa.',
      'Cloridrato de Clorexidina 0,12% — Bochechar 15ml após escovação por 1 minuto, 2x ao dia por 5 dias.',
    ],
  },
  {
    nome: 'Alívio de Dor Aguda (Pulpite / Odontalgia)',
    medicamentos: [
      'Cetoprofeno 100mg — Tomar 1 comprimido de 12 em 12 horas por 3 dias.',
      'Paracetamol 750mg — Tomar 1 comprimido de 6 em 6 horas se persistir dor.',
    ],
  },
  {
    nome: 'Profilaxia Antibiótica (Risco de Endocardite)',
    medicamentos: [
      'Amoxicilina 500mg — Tomar 4 comprimidos (2g no total) 1 hora antes do procedimento invasivo.',
    ],
  },
]

export default function PacienteDetalhe() {
  const { id } = useParams()
  const paciente = useStore((s) => s.pacientes).find((p) => p.id === Number(id))
  const atendimentos = useStore((s) => s.atendimentos)
  const dentistas = useStore((s) => s.dentistas)
  const can = useCan()
  const [aba, setAba] = useState('dados')
  const [receitaEmitida, setReceitaEmitida] = useState<string | null>(null)

  if (!paciente) {
    return (
      <div className="box" style={{ textAlign: 'center', padding: 40 }}>
        <p>Paciente não encontrado no sistema.</p>
        <Link to="/pacientes">
          <button className="p">
            <ArrowLeft size={16} /> Voltar à lista de pacientes
          </button>
        </Link>
      </div>
    )
  }

  const visiveis = ABAS.filter((a) => !a.need || can(a.need))
  const atual = visiveis.some((a) => a.k === aba) ? aba : 'dados'
  const p = paciente
  const an = p.anamnese

  return (
    <>
      <div className="top">
        <div>
          <Link to="/pacientes" style={{ textDecoration: 'none' }}>
            <button className="sm" style={{ marginBottom: 10 }}>
              <ArrowLeft size={14} /> Voltar aos Pacientes
            </button>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2>{p.nome}</h2>
            <span className="bd ok">{idade(p.nascimento)} anos</span>
            {p.alergias && p.alergias !== 'Nenhuma' && (
              <span className="bd bad">
                <AlertTriangle size={12} /> ALERGIA: {p.alergias}
              </span>
            )}
            {an?.gestante && <span className="bd purple">Gestante</span>}
            {an?.hipertenso && <span className="bd warn">Hipertenso(a)</span>}
            {an?.diabetico && <span className="bd warn">Diabético(a)</span>}
            {an?.anticoagulante && <span className="bd bad">Uso de Anticoagulante</span>}
          </div>
          <span className="mut">CPF: {p.cpf} · Tel: {p.telefone}</span>
        </div>

        <button className="sm" onClick={() => window.print()} title="Imprimir ficha clínica">
          <Printer size={14} /> Imprimir Prontuário
        </button>
      </div>

      <div className="tabs" style={{ marginBottom: 18 }}>
        {visiveis.map((a) => {
          const Icon = a.icon
          return (
            <button
              key={a.k}
              className={atual === a.k ? 'on' : ''}
              onClick={() => setAba(a.k)}
            >
              <Icon size={14} /> {a.n}
            </button>
          )
        })}
      </div>

      {atual === 'dados' && (
        <div className="two">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Box Anamnese Clínica */}
            <div className="box" style={{ borderLeft: '4px solid var(--ac)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <HeartPulse size={18} style={{ color: 'var(--ac)' }} />
                <h3 style={{ margin: 0 }}>Anamnese & Alertas Médicos</h3>
              </div>
              <div className="chips">
                <span className={`bd ${an?.hipertenso ? 'warn' : ''}`}>
                  {an?.hipertenso ? '⚠️ Hipertenso(a)' : '✓ Pressão Normal'}
                </span>
                <span className={`bd ${an?.diabetico ? 'warn' : ''}`}>
                  {an?.diabetico ? '⚠️ Diabético(a)' : '✓ Não Diabético(a)'}
                </span>
                <span className={`bd ${an?.gestante ? 'purple' : ''}`}>
                  {an?.gestante ? '🤰 Gestante' : 'Não gestante'}
                </span>
                <span className={`bd ${an?.cardiopata ? 'bad' : ''}`}>
                  {an?.cardiopata ? '⚠️ Cardiopatia Relatada' : 'Sem cardiopatia'}
                </span>
                <span className={`bd ${an?.anticoagulante ? 'bad' : ''}`}>
                  {an?.anticoagulante ? '⚠️ Risco Hemorrágico (Anticoagulante)' : 'Coagulação normal'}
                </span>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--ink)' }}>
                <b>Observações Clínicas:</b> {p.observacoes || 'Nenhuma restrição registrada'}
              </p>
            </div>

            {/* Informações Gerais */}
            <div className="box">
              <h3>Dados Cadastrais</h3>
              <dl className="kv">
                <dt>Nome completo</dt>
                <dd><b>{p.nome}</b></dd>
                <dt>CPF</dt>
                <dd>{p.cpf}</dd>
                <dt>RG</dt>
                <dd>{p.rg || '—'}</dd>
                <dt>Nascimento</dt>
                <dd>
                  {fmtData(p.nascimento)} ({idade(p.nascimento)} anos)
                </dd>
                <dt>Gênero</dt>
                <dd>{p.sexo || 'Não informado'}</dd>
                <dt>Telefone / Celular</dt>
                <dd>{p.telefone}</dd>
                <dt>WhatsApp</dt>
                <dd>{p.whatsapp || p.telefone}</dd>
                <dt>Endereço</dt>
                <dd>{p.endereco}</dd>
                {p.responsavel && (
                  <>
                    <dt>Responsável Legal</dt>
                    <dd><b style={{ color: 'var(--ac)' }}>{p.responsavel}</b></dd>
                  </>
                )}
                <dt>Alergias</dt>
                <dd>
                  {p.alergias && p.alergias !== 'Nenhuma' ? (
                    <span className="bd bad">{p.alergias}</span>
                  ) : (
                    'Nenhuma conhecida'
                  )}
                </dd>
              </dl>
            </div>
          </div>

          <div className="box">
            <h3>Histórico de Consultas</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {atendimentos
                .filter((a) => a.pacienteId === p.id)
                .map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: 12,
                      background: 'var(--col)',
                      borderRadius: 10,
                      border: '1px solid var(--bd)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <b>
                        {a.data ? `${fmtData(a.data)} às ` : ''}
                        {a.hora}
                      </b>
                      <span className="bd">{STATUS_LABEL[a.status]}</span>
                    </div>
                    <div className="chips" style={{ margin: '6px 0 4px' }}>
                      {a.procedimentos.map((pr) => (
                        <span key={pr} className="chip">
                          {pr}
                        </span>
                      ))}
                    </div>
                    <span className="mut" style={{ fontSize: 11 }}>
                      Profissional: {dentistas.find((d) => d.id === a.dentistaId)?.nome}
                    </span>
                  </div>
                ))}
              {!atendimentos.some((a) => a.pacienteId === p.id) && (
                <p className="mut">Nenhum atendimento realizado até o momento.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {atual === 'odonto' && <OdontogramaTab paciente={p} />}
      {atual === 'evo' && <EvolucaoTab paciente={p} />}

      {atual === 'presc' && (
        <div className="two">
          <div className="box">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Pill size={18} style={{ color: 'var(--ac)' }} />
              <h3 style={{ margin: 0 }}>Modelos de Receituário Odontológico</h3>
            </div>
            <p className="mut" style={{ marginBottom: 14 }}>
              Selecione um protocolo farmacológico para emitir e anexar ao prontuário do paciente:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {RECEITAS_PADRAO.map((rec) => (
                <div
                  key={rec.nome}
                  style={{
                    padding: 12,
                    background: 'var(--col)',
                    border: '1px solid var(--bd)',
                    borderRadius: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <b>{rec.nome}</b>
                    <button
                      className="sm p"
                      onClick={() => setReceitaEmitida(rec.nome)}
                    >
                      <FileCheck2 size={13} /> Emitir Receita
                    </button>
                  </div>
                  <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--mut)' }}>
                    {rec.medicamentos.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="box">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <FileText size={18} style={{ color: 'var(--mut)' }} />
              <h3 style={{ margin: 0 }}>Receituário em Visualização</h3>
            </div>
            {receitaEmitida ? (
              <div
                style={{
                  background: 'var(--col)',
                  border: '1px solid var(--bd)',
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <div style={{ textAlign: 'center', borderBottom: '1px solid var(--bd)', paddingBottom: 10, marginBottom: 12 }}>
                  <b style={{ fontSize: 16, color: 'var(--ac)' }}>ODONTOLAB CLÍNICA DENTÁRIA</b>
                  <p className="mut" style={{ margin: '2px 0 0', fontSize: 11 }}>
                    Receituário de Uso Odontológico
                  </p>
                </div>
                <p style={{ fontSize: 13 }}>
                  <b>Paciente:</b> {p.nome} — CPF: {p.cpf}
                </p>
                <p style={{ fontSize: 13, color: 'var(--ac)', fontWeight: 700 }}>
                  Protocolo: {receitaEmitida}
                </p>
                <div style={{ margin: '14px 0', fontSize: 13, lineHeight: 1.6 }}>
                  {RECEITAS_PADRAO.find((r) => r.nome === receitaEmitida)?.medicamentos.map((m, i) => (
                    <div key={i} style={{ marginBottom: 6 }}>
                      <b>{i + 1}.</b> {m}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 20, textAlign: 'center', borderTop: '1px dashed var(--bd)', paddingTop: 14 }}>
                  <span className="mut" style={{ fontSize: 11 }}>
                    Assinatura e carimbo do profissional / CRO
                  </span>
                </div>
                <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button className="sm p" onClick={() => window.print()}>
                    <Printer size={13} /> Imprimir Receita
                  </button>
                </div>
              </div>
            ) : (
              <p className="mut">Selecione um dos modelos ao lado para visualizar a receita formatada para impressão.</p>
            )}
          </div>
        </div>
      )}

      {atual === 'fin' && <FinanceiroTab paciente={p} />}
      {atual === 'orc' && <OrcamentosTab paciente={p} />}
    </>
  )
}
