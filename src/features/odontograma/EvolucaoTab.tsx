import { useState } from 'react'
import { FileEdit, History, Send } from 'lucide-react'
import { salvarEvolucao } from '../../lib/api'
import { useStore } from '../../lib/store'
import type { Paciente } from '../../lib/types'
import { fmtData } from '../../lib/utils'

export default function EvolucaoTab({ paciente }: { paciente: Paciente }) {
  const evolucoes = useStore((s) => s.evolucoes)
  const [texto, setTexto] = useState('')
  const lista = evolucoes.filter((e) => e.pacienteId === paciente.id)

  return (
    <div className="two">
      <div className="box">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <FileEdit size={18} style={{ color: 'var(--ac)' }} />
          <h3 style={{ margin: 0 }}>Registrar Nova Evolução Clínica</h3>
        </div>
        <textarea
          rows={6}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Descreva detalhadamente o procedimento executado, queixas relatadas, materiais odontológicos utilizados e recomendações pós-consulta..."
        />
        <div className="acts" style={{ marginTop: 12 }}>
          <button
            className="p"
            onClick={() => {
              if (salvarEvolucao(paciente.id, texto)) setTexto('')
            }}
          >
            <Send size={14} /> Salvar no Prontuário
          </button>
        </div>
      </div>

      <div className="box">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <History size={18} style={{ color: 'var(--mut)' }} />
          <h3 style={{ margin: 0 }}>Evoluções Anteriores ({lista.length})</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {lista.map((e, i) => (
            <div
              key={i}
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
                }}
              >
                <b>{fmtData(e.data)}</b>
                <span className="mut" style={{ fontSize: 11 }}>
                  Dr(a). {e.dentista}
                </span>
              </div>
              <p style={{ margin: 0, whiteSpace: 'pre-line', fontSize: 13.5 }}>{e.texto}</p>
            </div>
          ))}
          {!lista.length && (
            <p className="mut">Nenhuma evolução registrada para este paciente.</p>
          )}
        </div>
      </div>
    </div>
  )
}
