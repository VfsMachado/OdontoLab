import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Plus, Search, Users } from 'lucide-react'
import AcessoNegado from '../../components/AcessoNegado'
import PacienteForm from './PacienteForm'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { idade } from '../../lib/utils'
import { pacientesVisiveis } from '../../domain/consultas'

export default function PacientesPage() {
  const todos = useStore((s) => s.pacientes)
  const atendimentos = useStore((s) => s.atendimentos)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [modal, setModal] = useState(false)
  const [arquivados, setArquivados] = useState(false)

  if (!pode('paciente.ver')) return <AcessoNegado recurso="os pacientes" />

  const noEscopo = pacientesVisiveis(usuario, todos, atendimentos)
  const nArquivados = noEscopo.filter((p) => !p.ativo).length
  const visiveis = noEscopo.filter((p) => p.ativo !== arquivados)
  const filtrados = visiveis.filter((p) =>
    (p.nome + p.cpf + p.telefone).toLowerCase().includes(q.toLowerCase()),
  )

  const siglasDoPaciente = (id: number) => {
    const ids = new Set(
      atendimentos
        .filter((a) => a.pacienteId === id)
        .map((a) => a.especialidadeId),
    )
    return especialidades.filter((e) => ids.has(e.id))
  }

  return (
    <>
      <div className="top">
        <div>
          <span className="sobrelinha">Cadastro</span>
          <h2>Pacientes</h2>
          <span className="mut">
            {visiveis.length} {arquivados ? 'arquivado(s)' : 'paciente(s)'} no seu escopo
            {usuario.perfil === 'ALUNO' || usuario.perfil === 'PROFESSOR'
              ? ' — apenas pacientes com atendimento na sua especialidade'
              : ''}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 10,
                color: 'var(--mut)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              placeholder="Buscar por nome, CPF ou telefone..."
              aria-label="Buscar paciente"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ paddingLeft: 34 }}
            />
          </div>
          {nArquivados > 0 && (
            <button className="sm" onClick={() => setArquivados((v) => !v)}>
              {arquivados ? 'Ver ativos' : `Arquivados (${nArquivados})`}
            </button>
          )}
          {pode('paciente.criar') && (
            <button className="p" onClick={() => setModal(true)}>
              <Plus size={16} /> Novo paciente
            </button>
          )}
        </div>
      </div>

      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Paciente</th>
              <th>CPF</th>
              <th>Idade</th>
              <th>Contato</th>
              <th>Especialidades com atendimento</th>
              <th>Alergias</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((p) => {
              const temAlergia = p.alergias && p.alergias !== 'Nenhuma'
              return (
                <tr
                  key={p.id}
                  className="lk"
                  tabIndex={0}
                  onClick={() => navigate(`/pacientes/${p.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') navigate(`/pacientes/${p.id}`)
                  }}
                >
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          background: 'var(--col)',
                          color: 'var(--ac)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: 13,
                        }}
                      >
                        {p.nome.charAt(0)}
                      </div>
                      <div>
                        <b>{p.nome}</b>
                        {p.responsavel && (
                          <span className="mut" style={{ display: 'block', fontSize: 11 }}>
                            Resp: {p.responsavel}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>{p.cpf}</td>
                  <td>{idade(p.nascimento)} anos</td>
                  <td>{p.telefone}</td>
                  <td>
                    <div className="chips" style={{ margin: 0 }}>
                      {siglasDoPaciente(p.id).map((e) => (
                        <span key={e.id} className="chip" title={e.nome}>
                          {e.sigla}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    {temAlergia ? (
                      <span className="bd warn">
                        <AlertCircle size={12} /> {p.alergias}
                      </span>
                    ) : (
                      <span className="mut">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
            {!filtrados.length && (
              <tr>
                <td colSpan={6} className="empty">
                  <Users size={28} style={{ opacity: 0.3 }} />
                  <span>Nenhum paciente encontrado para "{q}".</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && <PacienteForm onClose={() => setModal(false)} />}
    </>
  )
}
