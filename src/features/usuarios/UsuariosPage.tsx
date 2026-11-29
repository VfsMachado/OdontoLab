import { useState } from 'react'
import { KeyRound, Plus, ShieldCheck, ShieldOff, UserPlus, Users } from 'lucide-react'
import type { Perfil } from '../../domain/types'
import { PERFIL_DESCRICAO, PERFIL_LABEL, PERFIS } from '../../domain/perfis'
import FormModal from '../../components/FormModal'
import AcessoNegado from '../../components/AcessoNegado'
import { alternarAtivoUsuario, criarUsuario, redefinirSenha, SENHA_MIN } from '../../lib/acoes'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { fmtData } from '../../lib/utils'

export default function UsuariosPage() {
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const pode = usePode()
  const [filtro, setFiltro] = useState<'all' | Perfil>('all')
  const [modal, setModal] = useState(false)
  const [senhaDe, setSenhaDe] = useState<number | null>(null)
  const eu = useUsuario()

  if (!pode('usuario.gerenciar')) return <AcessoNegado recurso="a gestão de usuários" />

  const lista = usuarios
    .filter((u) => filtro === 'all' || u.perfil === filtro)
    .sort((a, b) => a.nome.localeCompare(b.nome))

  const professores = usuarios.filter((u) => u.perfil === 'PROFESSOR' && u.ativo)
  const nomeEsp = (id: number) => especialidades.find((e) => e.id === id)?.sigla ?? '—'
  const nomeUsuario = (id?: number | null) => usuarios.find((u) => u.id === id)?.nome ?? '—'

  return (
    <>
      <div className="top">
        <div>
          <h2>Equipe & Acessos</h2>
          <span className="mut">
            {usuarios.length} usuário(s) · perfis, especialidades e supervisão acadêmica
          </span>
        </div>
        <button className="p" onClick={() => setModal(true)}>
          <UserPlus size={16} /> Novo usuário
        </button>
      </div>

      <div className="bar">
        <div className="tabs">
          <button className={filtro === 'all' ? 'on' : ''} onClick={() => setFiltro('all')}>
            Todos ({usuarios.length})
          </button>
          {PERFIS.map((p) => (
            <button key={p} className={filtro === p ? 'on' : ''} onClick={() => setFiltro(p)}>
              {PERFIL_LABEL[p]} ({usuarios.filter((u) => u.perfil === p).length})
            </button>
          ))}
        </div>
      </div>

      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Usuário</th>
              <th>Perfil</th>
              <th>Especialidades</th>
              <th>Supervisor</th>
              <th>Registro</th>
              <th>Status</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((u) => (
              <tr key={u.id}>
                <td>
                  <b>{u.nome}</b>
                  <span className="mut" style={{ display: 'block', fontSize: 11 }}>
                    {u.email}
                  </span>
                </td>
                <td>
                  <div className="chips" style={{ margin: 0 }}>
                    <span className="bd">{PERFIL_LABEL[u.perfil]}</span>
                  </div>
                  <span className="mut" style={{ fontSize: 10 }}>
                    {PERFIL_DESCRICAO[u.perfil]}
                  </span>
                </td>
                <td>
                  <div className="chips" style={{ margin: 0 }}>
                    {u.especialidadeIds.length
                      ? u.especialidadeIds.map((id) => (
                          <span key={id} className="chip">
                            {nomeEsp(id)}
                          </span>
                        ))
                      : <span className="mut">Todas</span>}
                  </div>
                </td>
                <td>{u.perfil === 'ALUNO' ? nomeUsuario(u.supervisorId) : '—'}</td>
                <td>
                  <span className="mut" style={{ fontSize: 12 }}>
                    {u.cro ?? (u.matricula ? `Mat. ${u.matricula}` : '—')}
                  </span>
                </td>
                <td>
                  {u.ativo ? (
                    <span className="bd ok">
                      <ShieldCheck size={11} /> Ativo
                    </span>
                  ) : (
                    <span className="bd bad">
                      <ShieldOff size={11} /> Inativo
                    </span>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="sm" onClick={() => alternarAtivoUsuario(u.id)} disabled={u.id === eu.id}>
                      {u.ativo ? 'Desativar' : 'Ativar'}
                    </button>
                    {u.id !== eu.id && (
                      <button className="sm" onClick={() => setSenhaDe(u.id)} title="Definir senha provisória">
                        <KeyRound size={12} /> Senha
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!lista.length && (
              <tr>
                <td colSpan={7} className="empty">
                  <Users size={24} style={{ opacity: 0.3 }} />
                  <span>Nenhum usuário neste perfil.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mut" style={{ marginTop: 12, fontSize: 12 }}>
        Regra: todo usuário aluno/professor precisa de ao menos uma especialidade. O aluno herda o
        supervisor definido aqui — ele assina evoluções, documentos e conclui a validação.
      </p>

      {modal && (
        <FormModal
          titulo="Novo usuário"
          submitLabel="Criar usuário"
          onClose={() => setModal(false)}
          campos={[
            { name: 'nome', label: 'Nome completo', required: true },
            { name: 'email', label: 'E-mail institucional (login)', type: 'email', required: true },
            {
              name: 'senha',
              label: 'Senha provisória',
              type: 'text',
              required: true,
              defaultValue: senhaSugerida(),
              ajuda: `Mín. ${SENHA_MIN} caracteres. Repasse ao usuário — ele será obrigado a trocar no primeiro acesso.`,
            },
            {
              name: 'perfil',
              label: 'Perfil de acesso',
              opcoes: PERFIS.map((p) => ({ value: p, label: `${PERFIL_LABEL[p]} — ${PERFIL_DESCRICAO[p]}` })),
              defaultValue: 'ALUNO',
            },
            { name: 'cro', label: 'CRO (aluno/professor)', placeholder: 'CRO-BA 11.842' },
            { name: 'matricula', label: 'Matrícula (aluno)', placeholder: '2024.2-0117' },
            { name: 'telefone', label: 'Telefone' },
            {
              name: 'especialidades',
              label: 'Especialidades (escopo de acesso)',
              multiplo: especialidades
                .filter((e) => e.ativa)
                .map((e) => ({ value: String(e.id), label: `${e.sigla} · ${e.nome}` })),
              ajuda: 'O aluno/professor só enxerga pacientes, agenda e prontuário destas especialidades.',
            },
            {
              name: 'supervisorId',
              label: 'Professor supervisor (aluno)',
              opcoes: [
                { value: '', label: '— Não se aplica —' },
                ...professores.map((p) => ({ value: String(p.id), label: `${p.nome} (${p.cro ?? 'CRO —'})` })),
              ],
            },
          ]}
          onSubmit={criarUsuario}
        />
      )}

      {senhaDe !== null && (
        <FormModal
          titulo={`Redefinir senha — ${nomeUsuario(senhaDe)}`}
          submitLabel="Definir senha provisória"
          onClose={() => setSenhaDe(null)}
          campos={[
            {
              name: 'senha',
              label: 'Nova senha provisória',
              type: 'text',
              required: true,
              defaultValue: senhaSugerida(),
              ajuda: 'As sessões abertas deste usuário serão encerradas e ele deverá trocar a senha ao entrar.',
            },
          ]}
          onSubmit={(v) => redefinirSenha(senhaDe, v.senha)}
        />
      )}
    </>
  )
}

/** Sugestão de senha provisória legível (sem 0/O, 1/l). */
function senhaSugerida(): string {
  const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const v = new Uint32Array(10)
  crypto.getRandomValues(v)
  return Array.from(v, (n) => c[n % c.length]).join('')
}
