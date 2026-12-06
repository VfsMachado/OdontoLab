import { useState } from 'react'
import { Plus, Stethoscope } from 'lucide-react'
import FormModal from '../../components/FormModal'
import AcessoNegado from '../../components/AcessoNegado'
import { alternarEspecialidadeAtiva, criarEspecialidade } from '../../lib/acoes'
import { usePode, useStore } from '../../lib/store'

export default function EspecialidadesPage() {
  const especialidades = useStore((s) => s.especialidades)
  const usuarios = useStore((s) => s.usuarios)
  const procedimentos = useStore((s) => s.procedimentos)
  const atendimentos = useStore((s) => s.atendimentos)
  const pode = usePode()
  const [modal, setModal] = useState(false)

  if (!pode('especialidade.gerenciar')) return <AcessoNegado recurso="o cadastro de especialidades" />

  return (
    <>
      <div className="top">
        <div>
          <span className="sobrelinha">Gestão</span>
          <h2>Especialidades</h2>
          <span className="mut">
            Eixo de permissão do sistema: define escopo de aluno, agenda, prontuário e anexos
          </span>
        </div>
        <button className="p" onClick={() => setModal(true)}>
          <Plus size={16} /> Nova especialidade
        </button>
      </div>

      <div className="grid">
        {especialidades.map((e) => {
          const alunos = usuarios.filter(
            (u) => (u.perfil === 'ALUNO' || u.perfil === 'PROFESSOR') && u.especialidadeIds.includes(e.id),
          )
          const procs = procedimentos.filter((p) => p.especialidadeId === e.id)
          const ats = atendimentos.filter((a) => a.especialidadeId === e.id)

          return (
            <div key={e.id} className="box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: 'var(--col)',
                      color: 'var(--ac)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Stethoscope size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0 }}>{e.nome}</h3>
                    <span className="mut" style={{ fontSize: 11 }}>
                      {e.sigla}
                    </span>
                  </div>
                </div>
                {e.ativa ? <span className="bd ok">Ativa</span> : <span className="bd bad">Inativa</span>}
              </div>

              <div className="chips" style={{ marginTop: 12 }}>
                <span className="chip">{alunos.length} aluno(s)/prof.</span>
                <span className="chip">{procs.length} procedimento(s)</span>
                <span className="chip">{ats.length} atendimento(s)</span>
              </div>

              <div className="acts" style={{ marginTop: 10 }}>
                <button className="sm" onClick={() => alternarEspecialidadeAtiva(e.id)}>
                  {e.ativa ? 'Desativar' : 'Ativar'}
                </button>
              </div>

              {alunos.length > 0 && (
                <p className="mut" style={{ fontSize: 11, margin: '8px 0 0' }}>
                  {alunos.map((u) => u.nome.split(' ')[0]).join(', ')}
                </p>
              )}
            </div>
          )
        })}
      </div>

      {modal && (
        <FormModal
          titulo="Nova especialidade"
          submitLabel="Criar especialidade"
          onClose={() => setModal(false)}
          campos={[
            { name: 'nome', label: 'Nome', required: true, placeholder: 'Ex.: Endodontia' },
            { name: 'sigla', label: 'Sigla', required: true, placeholder: 'Ex.: END' },
          ]}
          onSubmit={criarEspecialidade}
        />
      )}
    </>
  )
}
