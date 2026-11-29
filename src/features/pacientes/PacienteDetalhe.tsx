import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  CircleDollarSign,
  ClipboardList,
  FileText,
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
  { k: 'dados', n: 'Dados Cadastrais', icon: User },
  { k: 'odonto', n: 'Odontograma', icon: ClipboardList, need: 'clin' },
  { k: 'evo', n: 'Evolução Clínica', icon: FileText, need: 'clin' },
  { k: 'fin', n: 'Financeiro & Parcelas', icon: CircleDollarSign, need: 'fin' },
  { k: 'orc', n: 'Orçamentos', icon: Calendar, need: 'fin' },
]

export default function PacienteDetalhe() {
  const { id } = useParams()
  const paciente = useStore((s) => s.pacientes).find((p) => p.id === Number(id))
  const atendimentos = useStore((s) => s.atendimentos)
  const dentistas = useStore((s) => s.dentistas)
  const can = useCan()
  const [aba, setAba] = useState('dados')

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

  return (
    <>
      <div className="top">
        <div>
          <Link to="/pacientes" style={{ textDecoration: 'none' }}>
            <button className="sm" style={{ marginBottom: 10 }}>
              <ArrowLeft size={14} /> Voltar aos Pacientes
            </button>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h2>{p.nome}</h2>
            <span className="bd ok">
              {idade(p.nascimento)} anos
            </span>
          </div>
          <span className="mut">CPF: {p.cpf} · Tel: {p.telefone}</span>
        </div>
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
          <div className="box">
            <h3>Informações Gerais</h3>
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
              <dt>CEP</dt>
              <dd>{p.cep || '—'}</dd>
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
                  <span className="bd warn">{p.alergias}</span>
                ) : (
                  'Nenhuma conhecida'
                )}
              </dd>
              <dt>Observações Clínicas</dt>
              <dd>{p.observacoes || 'Nenhuma restrição registrada'}</dd>
            </dl>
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
                      padding: 10,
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
      {atual === 'fin' && <FinanceiroTab paciente={p} />}
      {atual === 'orc' && <OrcamentosTab paciente={p} />}
    </>
  )
}
