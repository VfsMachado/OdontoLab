import { useState } from 'react'
import { Clock, FileSpreadsheet, Plus } from 'lucide-react'
import FormModal from '../../components/FormModal'
import AcessoNegado from '../../components/AcessoNegado'
import { POLITICAS } from '../../domain/politicas'
import { criarProcedimento } from '../../lib/acoes'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { brl } from '../../lib/utils'

export default function ProcedimentosPage() {
  const procedimentos = useStore((s) => s.procedimentos)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()
  const [modal, setModal] = useState(false)
  const [espFiltro, setEspFiltro] = useState<string>('all')

  if (!pode('procedimento.ver')) return <AcessoNegado recurso="a tabela de procedimentos" />

  const nomeEsp = (id: number) => especialidades.find((e) => e.id === id)?.nome ?? '—'

  const filtrados = procedimentos.filter((p) => espFiltro === 'all' || String(p.especialidadeId) === espFiltro)
  const ordenados = [...filtrados].sort(
    (a, b) => nomeEsp(a.especialidadeId).localeCompare(nomeEsp(b.especialidadeId)) || a.nome.localeCompare(b.nome),
  )

  const visiveis = especialidades.filter((e) => filtrados.some((p) => p.especialidadeId === e.id))
  const mostraValor = usuario.perfil !== 'ALUNO' || POLITICAS.alunoPodeVerValores

  return (
    <>
      <div className="top">
        <div>
          <span className="sobrelinha">Catálogo</span>
          <h2>Procedimentos</h2>
          <span className="mut">Catálogo de serviços por especialidade, códigos TUSS e valores</span>
        </div>
        {pode('procedimento.gerenciar') && (
          <button className="p" onClick={() => setModal(true)}>
            <Plus size={16} /> Novo procedimento
          </button>
        )}
      </div>

      <div className="bar">
        <div className="tabs">
          <button className={espFiltro === 'all' ? 'on' : ''} onClick={() => setEspFiltro('all')}>
            Todas ({procedimentos.length})
          </button>
          {especialidades.map((e) => (
            <button key={e.id} className={espFiltro === String(e.id) ? 'on' : ''} onClick={() => setEspFiltro(String(e.id))}>
              {e.sigla}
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
              {mostraValor && <th>Valor padrão</th>}
              <th>Duração</th>
            </tr>
          </thead>
          <tbody>
            {ordenados.map((p) => (
              <tr key={p.id}>
                <td>
                  <b>{p.nome}</b>
                </td>
                <td>
                  <span className="chip" style={{ fontFamily: 'monospace' }}>
                    {p.codigo}
                  </span>
                </td>
                <td>
                  <span className="bd">{nomeEsp(p.especialidadeId)}</span>
                </td>
                {mostraValor && (
                  <td>
                    <b>{brl(p.valor)}</b>
                  </td>
                )}
                <td>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--mut)' }}>
                    <Clock size={13} /> {p.duracaoMin} min
                  </span>
                </td>
              </tr>
            ))}
            {!ordenados.length && (
              <tr>
                <td colSpan={mostraValor ? 5 : 4} className="empty">
                  <FileSpreadsheet size={24} style={{ opacity: 0.3 }} />
                  <span>Nenhum procedimento nesta especialidade.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!mostraValor && (
        <p className="mut" style={{ fontSize: 12, marginTop: 10 }}>
          Valores financeiros não são exibidos para o perfil aluno (política configurável).
        </p>
      )}

      {modal && (
        <FormModal
          titulo="Cadastrar novo procedimento"
          submitLabel="Salvar procedimento"
          onClose={() => setModal(false)}
          campos={[
            { name: 'nome', label: 'Nome do procedimento', required: true, placeholder: 'Ex.: Profilaxia dental' },
            { name: 'codigo', label: 'Código interno / TUSS', placeholder: 'Ex.: TUSS-8100' },
            {
              name: 'especialidadeId',
              label: 'Especialidade',
              opcoes: especialidades.filter((e) => e.ativa).map((e) => ({ value: String(e.id), label: e.nome })),
            },
            { name: 'valor', label: 'Valor padrão sugerido (R$)', type: 'number', min: 0, step: '0.01', required: true },
            { name: 'duracaoMin', label: 'Duração estimada (min)', type: 'number', min: 5, defaultValue: '30' },
          ]}
          onSubmit={criarProcedimento}
        />
      )}

      {visiveis.length > 0 && (
        <p className="mut" style={{ fontSize: 11, marginTop: 6 }}>
          Procedimentos disponíveis em: {visiveis.map((e) => e.sigla).join(', ')}.
        </p>
      )}
    </>
  )
}
