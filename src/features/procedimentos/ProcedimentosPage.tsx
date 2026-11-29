import { useState } from 'react'
import { Clock, FileSpreadsheet, Plus, Tag } from 'lucide-react'
import FormModal from '../../components/FormModal'
import { criarProcedimento } from '../../lib/api'
import { useCan, useStore } from '../../lib/store'
import { brl } from '../../lib/utils'

const ESPECIALIDADES = [
  'Clínica geral',
  'Endodontia',
  'Ortodontia',
  'Periodontia',
  'Odontopediatria',
  'Cirurgia e Implantodontia',
  'Estética / Clareamento',
]

export default function ProcedimentosPage() {
  const procedimentos = useStore((s) => s.procedimentos)
  const can = useCan()
  const [modal, setModal] = useState(false)
  const [espFiltro, setEspFiltro] = useState<string>('all')

  const filtrados = procedimentos.filter(
    (p) => espFiltro === 'all' || p.especialidade === espFiltro,
  )
  const ordenados = [...filtrados].sort((a, b) =>
    a.especialidade.localeCompare(b.especialidade) || a.nome.localeCompare(b.nome),
  )

  const especialidadesPresentes = Array.from(
    new Set(procedimentos.map((p) => p.especialidade)),
  )

  return (
    <>
      <div className="top">
        <div>
          <h2>Tabela de Procedimentos</h2>
          <span className="mut">Catálogo de serviços clínicos, códigos TUSS e tabela de preços</span>
        </div>
        {can('ed') && (
          <button className="p" onClick={() => setModal(true)}>
            <Plus size={16} /> Novo procedimento
          </button>
        )}
      </div>

      <div className="bar">
        <div className="tabs">
          <button
            className={espFiltro === 'all' ? 'on' : ''}
            onClick={() => setEspFiltro('all')}
          >
            Todas as especialidades ({procedimentos.length})
          </button>
          {especialidadesPresentes.map((esp) => (
            <button
              key={esp}
              className={espFiltro === esp ? 'on' : ''}
              onClick={() => setEspFiltro(esp)}
            >
              {esp}
            </button>
          ))}
        </div>
      </div>

      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Procedimento</th>
              <th>Código</th>
              <th>Especialidade</th>
              <th>Valor Padrão</th>
              <th>Duração Média</th>
            </tr>
          </thead>
          <tbody>
            {ordenados.map((p) => (
              <tr key={p.codigo + p.nome}>
                <td>
                  <b>{p.nome}</b>
                </td>
                <td>
                  <span className="chip" style={{ fontFamily: 'monospace' }}>
                    {p.codigo}
                  </span>
                </td>
                <td>
                  <span className="bd">{p.especialidade}</span>
                </td>
                <td>
                  <b>{brl(p.valor)}</b>
                </td>
                <td>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      color: 'var(--mut)',
                    }}
                  >
                    <Clock size={13} /> {p.duracaoMin} min
                  </span>
                </td>
              </tr>
            ))}
            {!ordenados.length && (
              <tr>
                <td colSpan={5} className="empty">
                  <FileSpreadsheet size={24} style={{ opacity: 0.3 }} />
                  <span>Nenhum procedimento encontrado nesta categoria.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <FormModal
          titulo="Cadastrar Novo Procedimento"
          submitLabel="Salvar Procedimento"
          onClose={() => setModal(false)}
          campos={[
            { name: 'nome', label: 'Nome do procedimento', required: true, placeholder: 'Ex: Profilaxia Dental' },
            { name: 'codigo', label: 'Código interno / TUSS', placeholder: 'Ex: TUSS-8100' },
            { name: 'especialidade', label: 'Especialidade odontológica', opcoes: ESPECIALIDADES },
            { name: 'valor', label: 'Valor padrão sugerido (R$)', type: 'number', min: 0, step: '0.01', required: true, placeholder: '150.00' },
            { name: 'duracaoMin', label: 'Duração estimada em minutos', type: 'number', min: 5, defaultValue: '30' },
          ]}
          onSubmit={(v) => {
            criarProcedimento(v)
          }}
        />
      )}
    </>
  )
}
