import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Pencil,
  Clock,
  Layers,
  List,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import type { Atendimento, StatusAtendimento } from '../../domain/types'
import {
  COLUNAS,
  STATUS_LABEL,
  aguardaValidacao,
  pendenciasConclusao,
  podeEditarAtendimento,
  proximaAcao,
  validarTransicao,
} from '../../domain/atendimento'
import FormModal from '../../components/FormModal'
import { dentroDoEscopo, pode } from '../../domain/perfis'
import { moverStatus, validarAtendimento } from '../../lib/acoes'
import { HOJE } from '../../lib/constants'
import { usePode, useStore, useUsuario } from '../../lib/store'
import AcessoNegado from '../../components/AcessoNegado'
import NovoAtendimentoModal from './NovoAtendimentoModal'
import AgendamentoModal from './AgendamentoModal'

/** Executa a próxima ação; ao concluir, avisa a página para abrir o agendamento do retorno. */
function executar(a: Atendimento, para: Atendimento['status'], onConcluido?: (a: Atendimento) => void) {
  if (moverStatus(a.id, para) && para === 'CO') onConcluido?.(a)
}

function Cartao({ a, onConcluido }: { a: Atendimento; onConcluido: (a: Atendimento) => void }) {
  const navigate = useNavigate()
  const usuario = useUsuario()
  const pacientes = useStore((s) => s.pacientes)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const evolucoes = useStore((s) => s.evolucoes)
  const atendimentos = useStore((s) => s.atendimentos)

  const paciente = pacientes.find((p) => p.id === a.pacienteId)
  const aluno = usuarios.find((u) => u.id === a.alunoId)
  const especialidade = especialidades.find((e) => e.id === a.especialidadeId)
  const prox = proximaAcao(a)
  const temEvolucao = evolucoes.some((e) => e.atendimentoId === a.id)
  const pendente = aguardaValidacao(a)
  const atorOcupado = atendimentos.some(
    (x) => x.id !== a.id && x.status === 'EM' && (x.alunoId === usuario.id || x.supervisorId === usuario.id),
  )

  const resProx = prox
    ? validarTransicao(a, prox.para, {
        ator: usuario,
        temEvolucao,
        temProcedimento: a.procedimentos.length > 0,
        atorOcupado,
      })
    : null
  const podeProx = !!resProx?.ok
  // Em cadeira e envolvido, mas ainda faltam requisitos: mostra o que falta em vez de esconder o botão.
  const envolvido =
    a.alunoId === usuario.id ||
    a.supervisorId === usuario.id ||
    usuario.perfil === 'ADMIN' ||
    usuario.perfil === 'RECEPCAO'
  const faltaParaConcluir =
    a.status === 'EM' && envolvido && pode(usuario, 'atendimento.concluir')
      ? pendenciasConclusao({ temEvolucao, temProcedimento: a.procedimentos.length > 0 })
      : []
  const [cancelando, setCancelando] = useState(false)
  const [remarcando, setRemarcando] = useState(false)

  return (
    <div
      className="card"
      draggable
      style={{ cursor: 'pointer' }}
      onDragStart={(e) => e.dataTransfer.setData('text/plain', String(a.id))}
      onClick={() => navigate(`/pacientes/${a.pacienteId}`)}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
        <b>{paciente?.nome ?? '—'}</b>
        <span className="mut" style={{ fontSize: 11, fontWeight: 700 }}>
          {a.hora}
        </span>
      </div>

      <div className="chips" style={{ marginTop: 6 }}>
        <span className="chip" style={{ fontWeight: 700 }}>
          {especialidade?.sigla ?? '—'}
        </span>
        {a.retornoDeId && (
          <span className="bd" style={{ fontSize: 10 }} title="Retorno de um atendimento anterior">
            Retorno
          </span>
        )}
        {pendente && (
          <span className="bd warn" style={{ fontSize: 10 }} title="Conclusão aguardando o professor">
            <ShieldCheck size={11} /> {pode(usuario, 'clinica.validar') ? 'Validar' : 'Aguardando validação'}
          </span>
        )}
      </div>

      <span className="mut" style={{ display: 'block', marginTop: 4, fontSize: 12 }}>
        {a.status === 'FI' && !aluno ? 'Aguardando aluno da especialidade' : aluno?.nome ?? 'Sem aluno definido'}
      </span>

      <div className="chips">
        {a.procedimentos.map((p) => (
          <span className="chip" key={p}>
            {p}
          </span>
        ))}
        {!a.procedimentos.length && <span className="mut" style={{ fontSize: 11 }}>Sem procedimento</span>}
      </div>

      <div className="acts" onClick={(e) => e.stopPropagation()}>
        {prox && podeProx && (
          <button className="sm p" onClick={() => executar(a, prox.para, onConcluido)}>
            {prox.rotulo}
          </button>
        )}
        {prox?.para === 'CO' && !podeProx && faltaParaConcluir.length > 0 && usuario.perfil === 'RECEPCAO' && (
          <span className="mut" style={{ fontSize: 11 }} title="O aluno precisa registrar antes da conclusão">
            Aguardando aluno: {faltaParaConcluir.join(' e ')}
          </span>
        )}
        {prox?.para === 'CO' && !podeProx && faltaParaConcluir.length > 0 && usuario.perfil !== 'RECEPCAO' && (
          <button
            className="sm"
            title="Abrir o prontuário para registrar"
            onClick={() => navigate(`/pacientes/${a.pacienteId}`)}
          >
            Falta: {faltaParaConcluir.join(' e ')}
          </button>
        )}
        {pendente && pode(usuario, 'clinica.validar') && (
          <button className="sm" onClick={() => validarAtendimento(a.id)}>
            <ShieldCheck size={12} /> Validar
          </button>
        )}
        {podeEditarAtendimento(usuario, a) && (
          <button className="sm" onClick={() => setRemarcando(true)}>
            <Pencil size={12} /> Editar
          </button>
        )}
        {(a.status === 'AG' || a.status === 'FI') && pode(usuario, 'atendimento.cancelar') && (
          <button className="sm" onClick={() => moverStatus(a.id, 'FA')}>
            Faltou
          </button>
        )}
        {(a.status === 'AG' || a.status === 'FI') && pode(usuario, 'atendimento.cancelar') && (
          <button className="sm dg" onClick={() => setCancelando(true)}>
            Cancelar
          </button>
        )}
      </div>

      {remarcando && (
        <div onClick={(e) => e.stopPropagation()}>
          <AgendamentoModal atendimento={a} onClose={() => setRemarcando(false)} />
        </div>
      )}

      {cancelando && (
        <div onClick={(e) => e.stopPropagation()}>
          <FormModal
            titulo={`Cancelar atendimento — ${paciente?.nome ?? ''}`}
            submitLabel="Confirmar cancelamento"
            onClose={() => setCancelando(false)}
            campos={[
              {
                name: 'motivo',
                label: 'Motivo do cancelamento',
                type: 'textarea',
                rows: 3,
                required: true,
                placeholder: 'Ex.: paciente remarcou por telefone',
              },
            ]}
            onSubmit={(v) => moverStatus(a.id, 'CA', v.motivo)}
          />
        </div>
      )}
    </div>
  )
}

export default function AtendimentosPage() {
  const atendimentos = useStore((s) => s.atendimentos)
  const pacientes = useStore((s) => s.pacientes)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const evolucoes = useStore((s) => s.evolucoes)
  const usuario = useUsuario()
  const pode = usePode()
  const [view, setView] = useState<'kanban' | 'lista'>('kanban')
  const [tab, setTab] = useState<'all' | StatusAtendimento>('all')
  const [modal, setModal] = useState(false)
  const [remarcar, setRemarcar] = useState<Atendimento | null>(null)
  const [retornoDe, setRetornoDe] = useState<Atendimento | null>(null)
  const [sobre, setSobre] = useState<StatusAtendimento | null>(null)

  if (!pode('agenda.ver')) return <AcessoNegado recurso="os atendimentos" />

  const visiveis = atendimentos.filter((a) => dentroDoEscopo(usuario, a.especialidadeId))
  const doDia = visiveis.filter((a) => a.data === HOJE)
  const lista = doDia
    .filter((a) => tab === 'all' || a.status === tab)
    .sort((a, b) => a.hora.localeCompare(b.hora))
  const conta = (s: 'all' | StatusAtendimento) => doDia.filter((a) => s === 'all' || a.status === s).length
  const pendentes = doDia.filter(aguardaValidacao).length
  const extras = doDia.filter((a) => a.status === 'CA' || a.status === 'FA').length

  // Um único bloco cheio por tela: a fila, que é o que alguém precisa chamar agora.
  const stats = [
    { label: 'Na fila agora', val: conta('FI'), destaque: true },
    { label: 'Em cadeira', val: conta('EM') },
    { label: 'Agendados hoje', val: doDia.length },
    { label: 'Aguardando professor', val: pendentes },
    { label: 'Concluídos', val: conta('CO') },
  ]
  const hojeExtenso = new Date(`${HOJE}T12:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <>
      <div className="top">
        <div>
          <span className="sobrelinha">{hojeExtenso.charAt(0).toUpperCase() + hojeExtenso.slice(1)}</span>
          <h2>Atendimentos do dia</h2>
          <span className="mut">
            {usuario.perfil !== 'ADMIN' && usuario.perfil !== 'RECEPCAO'
              ? 'Só a sua especialidade'
              : 'Todas as especialidades'}
          </span>
        </div>
        {pode('agenda.criar') && (
          <button className="p" onClick={() => setModal(true)}>
            <Plus size={16} /> Novo atendimento
          </button>
        )}
      </div>

      <div className="stats-grid">
        {stats.map((st) => (
          <div key={st.label} className={`stat-card${st.destaque ? ' destaque' : ''}`}>
            <div className="stat-info">
              <span className="stat-label">{st.label}</span>
              <span className="stat-val">{st.val}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="bar">
        <div className="tabs">
          {(['all', ...COLUNAS] as const).map((s) => (
            <button key={s} className={tab === s ? 'on' : ''} onClick={() => setTab(s)}>
              {s === 'all' ? 'Todos' : STATUS_LABEL[s]} ({conta(s)})
            </button>
          ))}
        </div>
        <div className="tabs">
          <button className={view === 'kanban' ? 'on' : ''} onClick={() => setView('kanban')}>
            <Layers size={14} /> Kanban
          </button>
          <button className={view === 'lista' ? 'on' : ''} onClick={() => setView('lista')}>
            <List size={14} /> Lista
          </button>
        </div>
      </div>

      {view === 'kanban' ? (
        <div className="kan">
          {COLUNAS.map((s) => {
            const itens = lista.filter((a) => a.status === s)
            return (
              <div
                key={s}
                className={`colm ${sobre === s ? 'over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setSobre(s)
                }}
                onDragLeave={() => setSobre(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  setSobre(null)
                  const arrastado = atendimentos.find((x) => x.id === Number(e.dataTransfer.getData('text/plain')))
                  if (arrastado) executar(arrastado, s, setRetornoDe)
                }}
              >
                <h3>
                  <span>{STATUS_LABEL[s]}</span>
                  <span>{itens.length}</span>
                </h3>
                {itens.map((a) => (
                  <Cartao key={a.id} a={a} onConcluido={setRetornoDe} />
                ))}
                {!itens.length && (
                  <div className="empty">
                    <Clock size={24} style={{ opacity: 0.3 }} />
                    <span>Nenhum atendimento nesta coluna</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="wrap">
          <table>
            <thead>
              <tr>
                <th>Hora</th>
                <th>Paciente</th>
                <th>Especialidade</th>
                <th>Aluno</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((a) => {
                const prox = proximaAcao(a)
                const aluno = usuarios.find((u) => u.id === a.alunoId)?.nome ?? '—'
                const esp = especialidades.find((e) => e.id === a.especialidadeId)?.sigla ?? '—'
                const executavel =
                  prox &&
                  validarTransicao(a, prox.para, {
                    ator: usuario,
                    temEvolucao: evolucoes.some((e) => e.atendimentoId === a.id),
                    temProcedimento: a.procedimentos.length > 0,
                    atorOcupado: atendimentos.some(
                      (x) =>
                        x.id !== a.id &&
                        x.status === 'EM' &&
                        (x.alunoId === usuario.id || x.supervisorId === usuario.id),
                    ),
                  }).ok
                return (
                  <tr key={a.id}>
                    <td>
                      <b>{a.hora}</b>
                    </td>
                    <td>{pacientes.find((p) => p.id === a.pacienteId)?.nome ?? '—'}</td>
                    <td>{esp}</td>
                    <td>{aluno}</td>
                    <td>
                      <span className="bd">{STATUS_LABEL[a.status]}</span>{' '}
                      {aguardaValidacao(a) && (
                        <span className="bd warn">
                          {pode('clinica.validar') ? 'Validar' : 'Aguardando validação'}
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {prox && executavel && (
                          <button className="sm p" onClick={() => executar(a, prox.para, setRetornoDe)}>
                            {prox.rotulo}
                          </button>
                        )}
                        {podeEditarAtendimento(usuario, a) && (
                          <button className="sm" onClick={() => setRemarcar(a)}>
                            <Pencil size={12} /> Editar
                          </button>
                        )}
                        {!(prox && executavel) && !podeEditarAtendimento(usuario, a) && <span className="mut">—</span>}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {!lista.length && (
                <tr>
                  <td colSpan={6} className="empty">
                    Nenhum atendimento encontrado para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {extras > 0 && (
        <p className="mut" style={{ marginTop: 12 }}>
          Obs: {extras} atendimento(s) do dia foram cancelados ou marcados como falta (registrados no histórico do paciente).
        </p>
      )}

      {modal && <NovoAtendimentoModal onClose={() => setModal(false)} />}
      {remarcar && <AgendamentoModal atendimento={remarcar} onClose={() => setRemarcar(null)} />}
      {retornoDe && <AgendamentoModal retornoDe={retornoDe} onClose={() => setRetornoDe(null)} />}
    </>
  )
}
