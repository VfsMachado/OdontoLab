// Cadastro / edição de usuário da equipe — os campos mudam conforme o perfil.
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { Perfil, Usuario } from '../../domain/types'
import { PERFIL_DESCRICAO, PERFIL_LABEL, PERFIS } from '../../domain/perfis'
import { POLITICAS } from '../../domain/politicas'
import { RE_EMAIL, formatarTelefone, soDigitos, telefoneValido } from '../../domain/validacao'
import { SENHA_MIN, criarUsuario, editarUsuario } from '../../lib/acoes'
import { useStore, useUsuario } from '../../lib/store'
import Modal, { Campo, Secao, focarPrimeiroErro } from '../../components/Modal'

/** Senha provisória legível (sem 0/O, 1/l). */
export function senhaSugerida(): string {
  const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const v = new Uint32Array(10)
  crypto.getRandomValues(v)
  return Array.from(v, (n) => c[n % c.length]).join('')
}

interface Props {
  usuario?: Usuario
  onClose: () => void
}

export default function UsuarioForm({ usuario: u, onClose }: Props) {
  const eu = useUsuario()
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)

  const [perfil, setPerfil] = useState<Perfil>(u?.perfil ?? 'ALUNO')
  const [v, setV] = useState({
    nome: u?.nome ?? '',
    email: u?.email ?? '',
    telefone: u?.telefone ?? '',
    cro: u?.cro ?? '',
    matricula: u?.matricula ?? '',
    supervisorId: u?.supervisorId ? String(u.supervisorId) : '',
    senha: u ? '' : senhaSugerida(),
  })
  const [esps, setEsps] = useState<Set<number>>(new Set(u?.especialidadeIds ?? []))
  const [tentou, setTentou] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }))

  const clinico = perfil === 'ALUNO' || perfil === 'PROFESSOR'
  const aluno = perfil === 'ALUNO'
  const editandoASiMesmo = !!u && u.id === eu.id

  // Supervisores possíveis: professores ativos que atuam em alguma especialidade marcada.
  const professores = usuarios.filter(
    (p) => p.perfil === 'PROFESSOR' && p.ativo && (esps.size === 0 || p.especialidadeIds.some((e) => esps.has(e))),
  )
  const supervisorValido = professores.some((p) => String(p.id) === v.supervisorId)

  const erros = {
    nome: v.nome.trim().length < 3 ? 'Informe o nome completo.' : null,
    email: !RE_EMAIL.test(v.email.trim()) ? 'E-mail inválido.' : null,
    telefone: soDigitos(v.telefone) && !telefoneValido(v.telefone) ? 'Número incompleto.' : null,
    esps: clinico && esps.size === 0 ? 'Marque ao menos uma especialidade.' : null,
    supervisor:
      aluno && POLITICAS.validacaoSupervisor !== 'dispensada' && !supervisorValido
        ? 'Escolha o professor supervisor.'
        : null,
    senha: !u && v.senha.length < SENHA_MIN ? `Mínimo de ${SENHA_MIN} caracteres.` : null,
  }
  const mostra = (k: keyof typeof erros) => (tentou ? erros[k] : null)

  const salvar = () => {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return focarPrimeiroErro()
    const dados: Record<string, string> = {
      ...v,
      perfil,
      especialidades: [...esps].join(','),
      supervisorId: aluno ? v.supervisorId : '',
    }
    const ok = u ? editarUsuario(u.id, dados) : criarUsuario(dados)
    if (ok) onClose()
  }

  return (
    <Modal
      largo
      titulo={u ? `Editar — ${u.nome}` : 'Novo usuário da equipe'}
      subtitulo={u ? 'A senha é alterada pelo botão "Senha" na lista.' : 'Campos com * são obrigatórios.'}
      onClose={onClose}
      onSubmit={salvar}
      rodape={
        <>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="p" type="submit">
            {u ? 'Salvar alterações' : 'Criar usuário'}
          </button>
        </>
      }
    >
      <Secao titulo="Perfil de acesso">
        <div className="span-2 perfis">
          {PERFIS.map((p) => (
            <label
              key={p}
              className={`perfil-opcao${perfil === p ? ' on' : ''}${editandoASiMesmo && p !== u?.perfil ? ' off' : ''}`}
            >
              <input
                type="radio"
                name="perfil"
                checked={perfil === p}
                disabled={editandoASiMesmo && p !== u?.perfil}
                onChange={() => setPerfil(p)}
              />
              <b>{PERFIL_LABEL[p]}</b>
              <span>{PERFIL_DESCRICAO[p]}</span>
            </label>
          ))}
        </div>
      </Secao>

      <Secao titulo="Dados pessoais">
        <Campo rotulo="Nome completo" obrigatorio largo erro={mostra('nome')}>
          <input value={v.nome} onChange={set('nome')} autoFocus={!u} autoComplete="off" />
        </Campo>
        <Campo rotulo="E-mail (login)" obrigatorio erro={mostra('email')}>
          <input type="email" value={v.email} onChange={set('email')} autoComplete="off" />
        </Campo>
        <Campo rotulo="Telefone" erro={mostra('telefone')}>
          <input
            value={v.telefone}
            inputMode="tel"
            placeholder="(71) 98888-7777"
            onChange={(e) => setV((x) => ({ ...x, telefone: formatarTelefone(e.target.value) }))}
          />
        </Campo>
        {clinico && (
          <Campo rotulo="CRO" ajuda={aluno ? 'Se o aluno já tiver.' : undefined}>
            <input value={v.cro} onChange={set('cro')} placeholder="CRO-BA 12.345" />
          </Campo>
        )}
        {aluno && (
          <Campo rotulo="Matrícula">
            <input value={v.matricula} onChange={set('matricula')} placeholder="2026.1-0001" />
          </Campo>
        )}
      </Secao>

      {clinico && (
        <Secao titulo={aluno ? 'Especialidades e supervisão' : 'Especialidades'}>
          <div className="span-2">
            <div className="chips-check">
              {especialidades
                .filter((e) => e.ativa || esps.has(e.id))
                .map((e) => (
                  <label key={e.id} className={`chip-check${esps.has(e.id) ? ' on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={esps.has(e.id)}
                      onChange={(ev) =>
                        setEsps((s) => {
                          const n = new Set(s)
                          if (ev.target.checked) n.add(e.id)
                          else n.delete(e.id)
                          return n
                        })
                      }
                    />
                    <b>{e.sigla}</b> {e.nome}
                  </label>
                ))}
            </div>
            {mostra('esps') ? (
              <span className="campo-erro">{mostra('esps')}</span>
            ) : (
              <span className="campo-ajuda">Define o que a pessoa enxerga: pacientes, agenda e prontuário destas especialidades.</span>
            )}
          </div>
          {aluno && (
            <Campo rotulo="Professor supervisor" obrigatorio largo erro={mostra('supervisor')}>
              <select value={supervisorValido ? v.supervisorId : ''} onChange={set('supervisorId')}>
                <option value="">{professores.length ? 'Selecione…' : 'Nenhum professor nas especialidades marcadas'}</option>
                {professores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} ({p.cro ?? 'CRO —'})
                  </option>
                ))}
              </select>
            </Campo>
          )}
        </Secao>
      )}

      {!u && (
        <Secao titulo="Primeiro acesso">
          <Campo
            rotulo="Senha provisória"
            obrigatorio
            largo
            erro={mostra('senha')}
            ajuda="Repasse ao usuário. No primeiro login ele será obrigado a trocar."
          >
            <div className="campo-com-botao">
              <input value={v.senha} onChange={set('senha')} autoComplete="off" spellCheck={false} />
              <button type="button" className="sm" onClick={() => setV((x) => ({ ...x, senha: senhaSugerida() }))}>
                <RefreshCw size={13} /> Gerar
              </button>
            </div>
          </Campo>
        </Secao>
      )}
    </Modal>
  )
}
