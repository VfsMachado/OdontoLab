import { useState } from 'react'
import { Calendar, Plus, Stethoscope, UserSquare2 } from 'lucide-react'
import FormModal from '../../components/FormModal'
import { criarDentista } from '../../lib/api'
import { useCan, useStore } from '../../lib/store'

export default function DentistasPage() {
  const dentistas = useStore((s) => s.dentistas)
  const can = useCan()
  const [modal, setModal] = useState(false)

  return (
    <>
      <div className="top">
        <div>
          <h2>Corpo Clínico</h2>
          <span className="mut">Dentistas, cirurgiões e especialistas credenciados</span>
        </div>
        {can('ed') && (
          <button className="p" onClick={() => setModal(true)}>
            <Plus size={16} /> Novo dentista
          </button>
        )}
      </div>

      <div className="grid">
        {dentistas.map((d) => (
          <div className="box" key={d.id} style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: 'var(--col)',
                  color: 'var(--ac)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: 16,
                  flexShrink: 0,
                }}
              >
                <Stethoscope size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0 }}>{d.nome}</h3>
                <span className="mut" style={{ fontSize: 12 }}>
                  {d.cro} · <b style={{ color: 'var(--ink)' }}>{d.vinculo}</b>
                </span>
              </div>
            </div>

            <div style={{ flex: 1 }}>
              <div className="chips">
                {d.especialidades.map((e) => (
                  <span className="chip" key={e}>
                    {e}
                  </span>
                ))}
              </div>
            </div>

            <div
              style={{
                marginTop: 12,
                paddingTop: 10,
                borderTop: '1px solid var(--bd)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: 'var(--mut)',
              }}
            >
              <Calendar size={14} />
              <span>{d.horarios}</span>
            </div>
          </div>
        ))}
      </div>

      {modal && (
        <FormModal
          titulo="Cadastrar Novo Profissional"
          submitLabel="Salvar Dentista"
          onClose={() => setModal(false)}
          campos={[
            { name: 'nome', label: 'Nome completo com titulação', required: true, placeholder: 'Dr(a). Nome Sobrenome' },
            { name: 'cro', label: 'Registro CRO (UF e número)', required: true, placeholder: 'CRO-SP 12345' },
            { name: 'especialidades', label: 'Especialidades (separadas por vírgula)', placeholder: 'Ortodontia, Implante' },
            { name: 'vinculo', label: 'Modalidade de Vínculo', opcoes: ['CLT', 'Autônomo', 'Parceiro', 'PJ'] },
            { name: 'horarios', label: 'Disponibilidade / Horários', placeholder: 'Segunda a Sexta, 08h às 18h' },
          ]}
          onSubmit={(v) => {
            criarDentista(v)
          }}
        />
      )}
    </>
  )
}
