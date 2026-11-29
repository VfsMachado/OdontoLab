import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Plus, Search, Users } from 'lucide-react'
import FormModal from '../../components/FormModal'
import AcessoNegado from '../../components/AcessoNegado'
import { criarPaciente } from '../../lib/acoes'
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

  if (!pode('paciente.ver')) return <AcessoNegado recurso="os pacientes" />

  const visiveis = pacientesVisiveis(usuario, todos, atendimentos)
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
          <h2>Pacientes</h2>
          <span className="mut">
            {visiveis.length} paciente(s) no seu escopo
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

      {modal && (
        <FormModal
          titulo="Novo Paciente"
          onClose={() => setModal(false)}
          campos={[
            { name: 'nome', label: 'Nome completo', required: true },
            { name: 'cpf', label: 'CPF', placeholder: '000.000.000-00' },
            { name: 'rg', label: 'RG' },
            { name: 'nascimento', label: 'Data de Nascimento', type: 'date', required: true },
            { name: 'sexo', label: 'Sexo', opcoes: ['Feminino', 'Masculino', 'Outro'] },
            { name: 'telefone', label: 'Telefone Principal', placeholder: '(00) 00000-0000' },
            { name: 'whatsapp', label: 'WhatsApp' },
            { name: 'cep', label: 'CEP', placeholder: '00000-000' },
            { name: 'endereco', label: 'Endereço Completo' },
            { name: 'responsavel', label: 'Responsável legal (obrigatório se menor de 18 anos)' },
            { name: 'alergias', label: 'Alergias conhecidas (ex: Penicilina, Látex)' },
            { name: 'observacoes', label: 'Histórico médico relevante / Comorbidades' },
          ]}
          onSubmit={criarPaciente}
        />
      )}
    </>
  )
}
