// ============================================================================
// Agendar (novo) ou remarcar/editar (existente) um atendimento.
// Na edição, paciente e especialidade ficam fixos; o resto pode mudar.
// ============================================================================

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, ExternalLink } from 'lucide-react'
import type { Atendimento } from '../../domain/types'
import { pacientesVisiveis } from '../../domain/consultas'
import { dentroDoEscopo } from '../../domain/perfis'
import { criarAtendimento, editarAtendimento } from '../../lib/acoes'
import { HOJE, somarDias } from '../../lib/constants'
import { useStore, useUsuario } from '../../lib/store'
import { fmtData, minutos } from '../../lib/utils'
import Modal, { Campo, Secao, focarPrimeiroErro } from '../../components/Modal'

interface Props {
  /** Atendimento a remarcar; sem ele, é um novo agendamento. */
  atendimento?: Atendimento
  /** Atendimento recém-concluído: abre já como "agendar retorno" dele. */
  retornoDe?: Atendimento
  inicial?: { data?: string; hora?: string }
  onClose: () => void
}

const SUGESTOES_RETORNO = [7, 15, 30]

export default function AgendamentoModal({ atendimento: a, retornoDe: r, inicial, onClose }: Props) {
  const usuario = useUsuario()
  const pacientes = useStore((s) => s.pacientes)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const procedimentos = useStore((s) => s.procedimentos)
  const atendimentos = useStore((s) => s.atendimentos)

  const pacientesOk = pacientesVisiveis(usuario, pacientes, atendimentos)
    .filter((p) => p.ativo)
    .sort((x, y) => x.nome.localeCompare(y.nome))
  const especialidadesOk = especialidades.filter((e) => e.ativa && dentroDoEscopo(usuario, e.id))

  const procAtual = a ? procedimentos.find((p) => p.nome === a.procedimentos[0] && p.especialidadeId === a.especialidadeId) : undefined
  const base = a ?? r
  // Paciente já chegou (fila) ou está em cadeira: só responsável e observação mudam.
  const emAndamento = !!a && (a.status === 'FI' || a.status === 'EM')
  const [v, setV] = useState({
    pacienteId: base ? String(base.pacienteId) : '',
    especialidadeId: String(base?.especialidadeId ?? especialidadesOk[0]?.id ?? ''),
    alunoId:
      usuario.perfil === 'ALUNO' ? String(usuario.id) : base?.alunoId ? String(base.alunoId) : '',
    data: a?.data ?? inicial?.data ?? (r ? somarDias(HOJE, 7) : HOJE),
    hora: a?.hora ?? inicial?.hora ?? '14:00',
    procedimentoId: procAtual ? String(procAtual.id) : '',
    observacoes: a?.observacoes ?? '',
  })
  const [filtroPac, setFiltroPac] = useState('')
  const [tentou, setTentou] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }))

  const espId = Number(v.especialidadeId)
  const responsaveis = usuarios.filter(
    (u) =>
      (u.ativo && (u.perfil === 'ALUNO' || u.perfil === 'PROFESSOR') && u.especialidadeIds.includes(espId)) ||
      u.id === a?.alunoId, // mantém visível o responsável atual (ex.: admin)
  )
  const ocupado = (uid: number) =>
    atendimentos.some((x) => x.id !== a?.id && x.status === 'EM' && (x.alunoId === uid || x.supervisorId === uid))
  const procsDaEsp = procedimentos.filter((p) => p.ativo && p.especialidadeId === espId)
  const proc = procsDaEsp.find((p) => String(p.id) === v.procedimentoId)
  const duracao = proc?.duracaoMin ?? a?.duracaoMin ?? 30

  // Aviso antecipado de choque de horário (a regra definitiva é do servidor).
  const conflito = useMemo(() => {
    if (emAndamento || !v.data || !/^\d{2}:\d{2}$/.test(v.hora)) return null
    const ini = minutos(v.hora)
    return atendimentos.find(
      (x) =>
        x.id !== a?.id &&
        x.data === v.data &&
        x.status !== 'CA' &&
        x.status !== 'FA' &&
        (x.pacienteId === Number(v.pacienteId) || (!!v.alunoId && x.alunoId === Number(v.alunoId))) &&
        minutos(x.hora) < ini + duracao &&
        ini < minutos(x.hora) + x.duracaoMin,
    )
  }, [emAndamento, atendimentos, a?.id, v.data, v.hora, v.pacienteId, v.alunoId, duracao])

  const erros = {
    pacienteId: !base && !v.pacienteId ? 'Escolha o paciente.' : null,
    especialidadeId: !base && !v.especialidadeId ? 'Escolha a especialidade.' : null,
    data: emAndamento
      ? null
      : !v.data
        ? 'Informe a data.'
        : (a || r) && v.data < HOJE
          ? 'Escolha uma data a partir de hoje.'
          : null,
    alunoId: a?.status === 'EM' && !v.alunoId ? 'Atendimento em cadeira precisa de um responsável.' : null,
    hora: !/^\d{2}:\d{2}$/.test(v.hora) ? 'Informe o horário.' : null,
  }
  const mostra = (k: keyof typeof erros) => (tentou ? erros[k] : null)

  const salvar = () => {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return focarPrimeiroErro()
    const comum = {
      data: v.data,
      hora: v.hora,
      alunoId: v.alunoId ? Number(v.alunoId) : undefined,
      procedimentoId: v.procedimentoId ? Number(v.procedimentoId) : undefined,
    }
    const ok = a
      ? editarAtendimento(a.id, { ...comum, observacoes: v.observacoes })
      : criarAtendimento({ ...comum, pacienteId: Number(v.pacienteId), especialidadeId: espId, retornoDeId: r?.id })
    if (ok) onClose()
  }

  const paciente = pacientes.find((p) => p.id === Number(v.pacienteId))
  const listaPac = filtroPac
    ? pacientesOk.filter((p) => `${p.nome} ${p.cpf}`.toLowerCase().includes(filtroPac.toLowerCase()))
    : pacientesOk

  return (
    <Modal
      largo
      titulo={
        emAndamento
          ? `Editar atendimento — ${a!.status === 'EM' ? 'em atendimento' : 'na fila'}`
          : a
            ? 'Editar / remarcar agendamento'
            : r
              ? 'Atendimento concluído — agendar retorno'
              : 'Agendar atendimento'
      }
      subtitulo={
        emAndamento
          ? 'O paciente já chegou: dá para trocar o responsável (dentista) e a observação. Os registros clínicos já feitos continuam com quem os fez.'
          : a
          ? `Agendado para ${fmtData(a.data)} às ${a.hora}. Paciente e especialidade não mudam — para isso, cancele e agende de novo.`
          : r
            ? 'Combine a data com o paciente antes de ele sair. Se não houver retorno, clique em "Sem retorno".'
            : 'Campos com * são obrigatórios.'
      }
      onClose={onClose}
      onSubmit={salvar}
      rodape={
        <>
          {a && (
            <Link to={`/pacientes/${a.pacienteId}`} onClick={onClose} className="mdl-link">
              <ExternalLink size={13} /> Abrir prontuário
            </Link>
          )}
          <button type="button" onClick={onClose}>
            {r ? 'Sem retorno' : 'Cancelar'}
          </button>
          <button className="p" type="submit">
            <CalendarClock size={15} />{' '}
            {emAndamento ? 'Salvar alterações' : a ? 'Salvar' : r ? 'Agendar retorno' : 'Confirmar agendamento'}
          </button>
        </>
      }
    >
      <Secao titulo="Paciente e especialidade">
        {base ? (
          <>
            <Campo rotulo="Paciente">
              <input value={paciente?.nome ?? '—'} disabled />
            </Campo>
            <Campo rotulo="Especialidade">
              <input value={especialidades.find((e) => e.id === base.especialidadeId)?.nome ?? '—'} disabled />
            </Campo>
          </>
        ) : (
          <>
            <Campo rotulo="Paciente" obrigatorio largo erro={mostra('pacienteId')}>
              <div className="campo-com-busca">
                <input
                  type="search"
                  placeholder="Buscar por nome ou CPF…"
                  value={filtroPac}
                  onChange={(e) => setFiltroPac(e.target.value)}
                />
                <select value={v.pacienteId} onChange={set('pacienteId')} size={Math.min(5, Math.max(2, listaPac.length + 1))}>
                  <option value="">{listaPac.length ? 'Selecione…' : 'Nenhum paciente encontrado'}</option>
                  {listaPac.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                      {p.cpf !== '—' ? ` · CPF ${p.cpf}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </Campo>
            <Campo
              rotulo="Especialidade"
              obrigatorio
              largo
              erro={mostra('especialidadeId')}
              ajuda="Agenda, prontuário e anexos ficam vinculados a esta especialidade."
            >
              <select
                value={v.especialidadeId}
                onChange={(e) => setV((x) => ({ ...x, especialidadeId: e.target.value, alunoId: usuario.perfil === 'ALUNO' ? x.alunoId : '', procedimentoId: '' }))}
              >
                {especialidadesOk.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome} ({e.sigla})
                  </option>
                ))}
              </select>
            </Campo>
          </>
        )}
      </Secao>

      <Secao titulo="Quando e com quem">
        <Campo
          rotulo="Data"
          obrigatorio
          erro={mostra('data')}
          ajuda={
            r ? (
              <span className="atalhos-data">
                Retorno em:
                {SUGESTOES_RETORNO.map((dias) => (
                  <button
                    key={dias}
                    type="button"
                    className={`sm${v.data === somarDias(HOJE, dias) ? ' on' : ''}`}
                    onClick={() => setV((x) => ({ ...x, data: somarDias(HOJE, dias) }))}
                  >
                    {dias} dias
                  </button>
                ))}
              </span>
            ) : undefined
          }
        >
          <input
            type="date"
            value={v.data}
            min={(a && !emAndamento) || r ? HOJE : undefined}
            disabled={emAndamento}
            onChange={set('data')}
          />
        </Campo>
        <Campo rotulo="Horário" obrigatorio erro={mostra('hora')} ajuda={`Duração prevista: ${duracao} min`}>
          <input type="time" value={v.hora} step={900} disabled={emAndamento} onChange={set('hora')} />
        </Campo>
        <Campo
          rotulo={emAndamento ? 'Dentista responsável (aluno / professor)' : 'Aluno / professor responsável'}
          obrigatorio={a?.status === 'EM'}
          largo
          erro={mostra('alunoId')}
          ajuda={
            usuario.perfil === 'ALUNO'
              ? 'O atendimento fica no seu nome.'
              : a?.status === 'EM'
                ? 'Quem estiver com outro paciente em cadeira não pode assumir.'
                : 'Deixe em branco para o aluno se vincular ao chamar o paciente da fila.'
          }
        >
          <select value={v.alunoId} onChange={set('alunoId')} disabled={usuario.perfil === 'ALUNO'}>
            <option value="" disabled={a?.status === 'EM'}>
              — Definir quando chamar da fila —
            </option>
            {responsaveis.map((u) => {
              const busy = a?.status === 'EM' && u.id !== a.alunoId && ocupado(u.id)
              return (
                <option key={u.id} value={u.id} disabled={busy}>
                  {u.nome} · {u.perfil === 'ALUNO' ? 'Aluno(a)' : u.perfil === 'ADMIN' ? 'Admin' : 'Professor(a)'}
                  {busy ? ' — em atendimento' : ''}
                </option>
              )
            })}
          </select>
        </Campo>
        {!emAndamento && (
        <Campo rotulo="Procedimento previsto" largo>
          <select value={v.procedimentoId} onChange={set('procedimentoId')}>
            <option value="">{a?.procedimentos.length ? `Manter: ${a.procedimentos.join(', ')}` : '— Definir durante o atendimento —'}</option>
            {procsDaEsp.map((p) => (
              <option key={p.id} value={p.id}>
                {p.codigo} · {p.nome} · {p.duracaoMin} min
              </option>
            ))}
          </select>
        </Campo>
        )}
        {a && (
          <Campo rotulo="Observação" largo ajuda="Ex.: remarcado a pedido do paciente.">
            <textarea rows={2} value={v.observacoes} onChange={set('observacoes')} />
          </Campo>
        )}
        {conflito && (
          <div className="span-2 aviso warn" style={{ margin: 0 }}>
            <CalendarClock size={16} />
            <span>
              Já existe atendimento às <b>{conflito.hora}</b> neste dia para{' '}
              {conflito.pacienteId === Number(v.pacienteId) ? 'este paciente' : 'este responsável'}. Escolha outro horário.
            </span>
          </div>
        )}
      </Secao>
    </Modal>
  )
}
