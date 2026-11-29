import { useState } from 'react'
import { Check, FileText, Plus, X } from 'lucide-react'
import FormModal from '../../components/FormModal'
import { criarOrcamento, decidirOrcamento } from '../../lib/acoes'
import { usePode, useStore } from '../../lib/store'
import type { Paciente } from '../../domain/types'
import { brl } from '../../lib/utils'

const TOM = { Aprovado: 'ok', Recusado: 'bad', Pendente: 'warn' } as const

export default function OrcamentosTab({ paciente }: { paciente: Paciente }) {
  const orcamentos = useStore((s) => s.orcamentos)
  const procedimentos = useStore((s) => s.procedimentos)
  const especialidades = useStore((s) => s.especialidades)
  const pode = usePode()
  const [modal, setModal] = useState(false)
  const lista = orcamentos.filter((o) => o.pacienteId === paciente.id)
  const opera = pode('financeiro.operar')

  const nomeEsp = (id?: number) =>
    id ? especialidades.find((e) => e.id === id)?.sigla ?? '—' : '—'

  return (
    <>
      <div className="top">
        <div>
          <h3>Propostas e Orçamentos</h3>
          <span className="mut">Orçamentos aprovados geram parcelas financeiras automáticas</span>
        </div>
        {opera && (
          <button className="p" onClick={() => setModal(true)}>
            <Plus size={16} /> Novo orçamento
          </button>
        )}
      </div>

      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Orçamento</th>
              <th>Itens / Procedimentos</th>
              <th>Especialidade</th>
              <th>Valor Total</th>
              <th>Status</th>
              <th>Decisão</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((o) => (
              <tr key={o.id}>
                <td>
                  <b>#{String(o.id).padStart(3, '0')}</b>
                </td>
                <td>{o.itens.join(', ')}</td>
                <td>
                  <span className="bd">{nomeEsp(o.especialidadeId)}</span>
                </td>
                <td>
                  <b>{brl(o.valor)}</b>
                </td>
                <td>
                  <span className={`bd ${TOM[o.status]}`}>{o.status}</span>
                </td>
                <td>
                  {o.status === 'Pendente' && opera ? (
                    <div className="acts" style={{ marginTop: 0 }}>
                      <button className="sm p" onClick={() => decidirOrcamento(o.id, 'Aprovado')}>
                        <Check size={13} /> Aprovar
                      </button>
                      <button className="sm dg" onClick={() => decidirOrcamento(o.id, 'Recusado')}>
                        <X size={13} /> Recusar
                      </button>
                    </div>
                  ) : (
                    <span className="mut" style={{ fontSize: 12 }}>
                      {o.status === 'Aprovado' ? 'Parcelas emitidas' : 'Finalizado'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {!lista.length && (
              <tr>
                <td colSpan={6} className="empty">
                  <FileText size={24} style={{ opacity: 0.3 }} />
                  <span>Nenhum orçamento cadastrado. Crie o primeiro para este paciente.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <FormModal
          titulo="Novo orçamento odontológico"
          submitLabel="Criar orçamento"
          onClose={() => setModal(false)}
          campos={[
            {
              name: 'procedimentoId',
              label: 'Procedimento / Serviço',
              opcoes: procedimentos
                .filter((p) => p.ativo)
                .map((p) => ({
                  value: String(p.id),
                  label: `${p.nome} · ${nomeEsp(p.especialidadeId)} · ${brl(p.valor)}`,
                })),
            },
            {
              name: 'quantidade',
              label: 'Quantidade',
              type: 'number',
              min: 1,
              defaultValue: '1',
            },
          ]}
          onSubmit={(v) =>
            criarOrcamento(paciente.id, Number(v.procedimentoId), Math.max(1, Number(v.quantidade) || 1))
          }
        />
      )}
    </>
  )
}
