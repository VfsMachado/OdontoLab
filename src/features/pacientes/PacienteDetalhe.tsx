import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Archive,
  Download,
  Calendar,
  CircleDollarSign,
  ClipboardList,
  Eye,
  FileText,
  Lock,
  HeartPulse,
  Pencil,
  Image as ImageIcon,
  Pill,
  Printer,
  ShieldCheck,
  User,
} from 'lucide-react'
import type { Atendimento } from '../../domain/types'
import type { Acao } from '../../domain/perfis'
import { STATUS_LABEL, aguardaValidacao, podeEditarAtendimento } from '../../domain/atendimento'
import { pacientesVisiveis, temHistoricoForaDoEscopo } from '../../domain/consultas'
import { dentroDoEscopo } from '../../domain/perfis'
import { MOTIVO_MIN, arquivarPaciente, reativarPaciente, validarAtendimento } from '../../lib/acoes'
import { abrirProntuario, baixarDadosPaciente, fecharProntuario } from '../../lib/servidor'
import Modal from '../../components/Modal'
import { POLITICAS } from '../../domain/politicas'
import { usePode, useStore, useUsuario } from '../../lib/store'
import { fmtData, idade } from '../../lib/utils'
import AcessoNegado from '../../components/AcessoNegado'
import PainelAtendimento from '../atendimentos/PainelAtendimento'
import PacienteForm from './PacienteForm'
import AgendamentoModal from '../atendimentos/AgendamentoModal'
import FinanceiroTab from '../financeiro/FinanceiroTab'
import OrcamentosTab from '../financeiro/OrcamentosTab'
import AnexosTab from '../anexos/AnexosTab'
import DocumentosTab from '../documentos/DocumentosTab'
import EvolucaoTab from '../odontograma/EvolucaoTab'
import OdontogramaTab from '../odontograma/OdontogramaTab'
import TrilhaProntuario from './TrilhaProntuario'

const ABAS = [
  { k: 'dados', n: 'Ficha e anamnese', icon: User },
  { k: 'odonto', n: 'Odontograma', icon: ClipboardList, need: 'clinica.ver' },
  { k: 'evo', n: 'Evolução clínica', icon: FileText, need: 'clinica.ver' },
  { k: 'docs', n: 'Documentos', icon: Pill, need: 'documento.ver' },
  { k: 'anexos', n: 'Anexos', icon: ImageIcon, need: 'anexo.ver' },
  { k: 'fin', n: 'Financeiro', icon: CircleDollarSign, need: 'financeiro.ver' },
  { k: 'orc', n: 'Orçamentos', icon: Calendar, need: 'financeiro.ver' },
  { k: 'trilha', n: 'Trilha de acesso', icon: Eye, need: 'auditoria.ver' },
] as const

const ABAS_CLINICAS = new Set(['odonto', 'evo', 'docs', 'anexos'])

export default function PacienteDetalhe() {
  const { id } = useParams()
  const todos = useStore((s) => s.pacientes)
  const atendimentos = useStore((s) => s.atendimentos)
  const usuarios = useStore((s) => s.usuarios)
  const especialidades = useStore((s) => s.especialidades)
  const usuario = useUsuario()
  const pode = usePode()
  const [aba, setAba] = useState<string>('dados')
  const [editando, setEditando] = useState(false)
  const [remarcar, setRemarcar] = useState<Atendimento | null>(null)
  const [retornoDe, setRetornoDe] = useState<Atendimento | null>(null)
  const [arquivando, setArquivando] = useState(false)
  const [motivoArq, setMotivoArq] = useState('')

  // Conteúdo clínico só chega ao abrir a ficha — e o servidor registra quem abriu.
  const pacId = Number(id)
  const temClinico = pode('clinica.ver') || pode('documento.ver') || pode('anexo.ver')
  useEffect(() => {
    if (!temClinico || !Number.isInteger(pacId)) return
    abrirProntuario(pacId)
    return () => fecharProntuario(pacId)
  }, [pacId, temClinico])

  const paciente = todos.find((p) => p.id === Number(id))

  if (!paciente) {
    return (
      <div className="box" style={{ textAlign: 'center', padding: 40 }}>
        <p>Paciente não encontrado no sistema.</p>
        <Link to="/pacientes">
          <button className="p">
            <ArrowLeft size={16} /> Voltar à lista de pacientes
          </button>
        </Link>
      </div>
    )
  }

  const noEscopo = pacientesVisiveis(usuario, [paciente], atendimentos).length > 0
  if (!noEscopo) return <AcessoNegado recurso="este paciente (fora da sua especialidade)" />

  const visiveis = atendimentos
    .filter((a) => a.pacienteId === paciente.id && dentroDoEscopo(usuario, a.especialidadeId))
    .sort((a, b) => `${b.data}${b.hora}`.localeCompare(`${a.data}${a.hora}`))

  // Atendimento em cadeira: o do próprio usuário; professor/admin enxergam o da especialidade.
  const emCurso =
    visiveis.find((a) => a.status === 'EM' && (a.alunoId === usuario.id || a.supervisorId === usuario.id)) ??
    (usuario.perfil === 'PROFESSOR' || usuario.perfil === 'ADMIN'
      ? visiveis.find((a) => a.status === 'EM')
      : undefined)
  const pendentes = visiveis.filter(aguardaValidacao)
  const foraDoEscopo = temHistoricoForaDoEscopo(usuario, paciente.id, atendimentos)

  const visiveisAbas = ABAS.filter((a) => !('need' in a) || pode(a.need as Acao))
  const atual = visiveisAbas.some((a) => a.k === aba) ? aba : 'dados'
  const p = paciente
  const an = p.anamnese

  const nomeDe = (uid?: number) => usuarios.find((u) => u.id === uid)?.nome ?? '—'
  const siglas = especialidades.filter((e) =>
    visiveis.some((a) => a.especialidadeId === e.id),
  )

  return (
    <>
      <div className="top">
        <div>
          <Link to="/pacientes" style={{ textDecoration: 'none' }}>
            <button className="sm" style={{ marginBottom: 10 }}>
              <ArrowLeft size={14} /> Pacientes
            </button>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className="sobrelinha" style={{ width: '100%' }}>Prontuário</span>
            <h2>{p.nome}</h2>
            <span className="bd">{idade(p.nascimento)} anos</span>
            {siglas.map((e) => (
              <span key={e.id} className="chip" title={e.nome}>
                {e.sigla}
              </span>
            ))}
            {p.alergias && p.alergias !== 'Nenhuma' && (
              <span className="bd bad">
                <AlertTriangle size={12} /> Alergia: {p.alergias}
              </span>
            )}
            {an?.gestante && <span className="bd purple">Gestante</span>}
            {an?.hipertenso && <span className="bd warn">Hipertenso(a)</span>}
            {an?.diabetico && <span className="bd warn">Diabético(a)</span>}
            {an?.anticoagulante && <span className="bd bad">Uso de Anticoagulante</span>}
          </div>
          <span className="mut">CPF: {p.cpf} · Tel: {p.telefone}</span>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {pode('paciente.editar') && (
            <button className="sm" onClick={() => setEditando(true)}>
              <Pencil size={14} /> Editar cadastro
            </button>
          )}
          <button className="sm" onClick={() => window.print()} title="Imprimir ficha clínica">
            <Printer size={14} /> Imprimir
          </button>
          {pode('paciente.exportar') && (
            <button className="sm" onClick={() => void baixarDadosPaciente(p.id, p.nome)} title="LGPD: tudo o que o sistema guarda sobre o paciente">
              <Download size={14} /> Baixar dados
            </button>
          )}
          {pode('paciente.arquivar') &&
            (p.ativo ? (
              <button className="sm" onClick={() => setArquivando(true)}>
                <Archive size={14} /> Arquivar
              </button>
            ) : (
              <button className="sm" onClick={() => reativarPaciente(p.id)}>
                <Archive size={14} /> Reativar
              </button>
            ))}
        </div>
      </div>

      {!p.ativo && (
        <div className="aviso">
          <Archive size={16} />
          <span>
            Paciente arquivado. Não aparece nas listas nem na agenda; o prontuário fica guardado por{' '}
            {POLITICAS.retencaoProntuarioAnos} anos.
          </span>
        </div>
      )}

      {arquivando && (
        <Modal
          titulo="Arquivar paciente"
          subtitulo="O cadastro e o prontuário não são apagados. Agendamentos futuros são cancelados."
          onClose={() => setArquivando(false)}
          onSubmit={() => {
            if (arquivarPaciente(p.id, motivoArq)) {
              setArquivando(false)
              setMotivoArq('')
            }
          }}
          rodape={
            <>
              <button type="button" onClick={() => setArquivando(false)}>
                Cancelar
              </button>
              <button type="submit" className="p" disabled={motivoArq.trim().length < MOTIVO_MIN}>
                <Archive size={14} /> Arquivar
              </button>
            </>
          }
        >
          <label className="campo">
            <span>Motivo</span>
            <input
              autoFocus
              value={motivoArq}
              onChange={(e) => setMotivoArq(e.target.value)}
              maxLength={300}
              placeholder="Ex.: pedido do titular pela LGPD, mudou de cidade"
            />
          </label>
        </Modal>
      )}

      {emCurso && pode('clinica.ver') && (
        <PainelAtendimento
          atendimento={emCurso}
          onIrParaEvolucao={() => setAba('evo')}
          onConcluido={(a) => setRetornoDe(a)}
          onEditar={(a) => setRemarcar(a)}
        />
      )}

      {pendentes.length > 0 && (
        <div className="aviso warn">
          <ShieldCheck size={16} />
          <span>
            <b>{pendentes.length} atendimento(s) aguardando validação do professor.</b>{' '}
            {pode('clinica.validar') &&
              pendentes.map((a) => (
                <button
                  key={a.id}
                  className="sm"
                  style={{ marginLeft: 8 }}
                  onClick={() => validarAtendimento(a.id)}
                >
                  Validar {fmtData(a.data)}
                </button>
              ))}
          </span>
        </div>
      )}

      {foraDoEscopo && (
        <div className="aviso">
          <AlertTriangle size={16} />
          <span>
            Este paciente possui atendimento em outra especialidade. O conteúdo clínico dessas
            especialidades não é exibido para o seu perfil.
          </span>
        </div>
      )}

      <div className="tabs" style={{ marginBottom: 18 }}>
        {visiveisAbas.map((a) => {
          const Icon = a.icon
          return (
            <button key={a.k} className={atual === a.k ? 'on' : ''} onClick={() => setAba(a.k)}>
              <Icon size={14} /> {a.n}
            </button>
          )
        })}
      </div>

      {atual === 'dados' && (
        <div className="two">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <HeartPulse size={18} style={{ color: 'var(--ac)' }} />
                <h3 style={{ margin: 0 }}>Anamnese e alertas</h3>
              </div>
              <div className="chips">
                <span className={`bd ${an?.hipertenso ? 'warn' : ''}`}>
                  {an?.hipertenso ? 'Hipertenso(a)' : 'Pressão normal'}
                </span>
                <span className={`bd ${an?.diabetico ? 'warn' : ''}`}>
                  {an?.diabetico ? 'Diabético(a)' : 'Não diabético(a)'}
                </span>
                <span className={`bd ${an?.gestante ? 'purple' : ''}`}>
                  {an?.gestante ? 'Gestante' : 'Não gestante'}
                </span>
                <span className={`bd ${an?.cardiopata ? 'bad' : ''}`}>
                  {an?.cardiopata ? 'Cardiopatia relatada' : 'Sem cardiopatia'}
                </span>
                <span className={`bd ${an?.anticoagulante ? 'bad' : ''}`}>
                  {an?.anticoagulante ? 'Risco hemorrágico (anticoagulante)' : 'Coagulação normal'}
                </span>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--ink)' }}>
                <b>Observações clínicas:</b> {p.observacoes || 'Nenhuma restrição registrada'}
              </p>
            </div>

            <div className="box">
              <h3>Dados cadastrais</h3>
              <dl className="kv">
                <dt>Nome completo</dt>
                <dd>
                  <b>{p.nome}</b>
                </dd>
                <dt>CPF</dt>
                <dd>{p.cpf}</dd>
                <dt>RG</dt>
                <dd>{p.rg || '—'}</dd>
                <dt>Nascimento</dt>
                <dd>
                  {fmtData(p.nascimento)} ({idade(p.nascimento)} anos)
                </dd>
                <dt>Gênero</dt>
                <dd>{p.sexo || 'Não informado'}</dd>
                <dt>Telefone / Celular</dt>
                <dd>{p.telefone}</dd>
                <dt>WhatsApp</dt>
                <dd>{p.whatsapp || p.telefone}</dd>
                <dt>Endereço</dt>
                <dd>{p.endereco}</dd>
                {p.responsavel && (
                  <>
                    <dt>Responsável Legal</dt>
                    <dd>
                      <b style={{ color: 'var(--ac)' }}>{p.responsavel}</b>
                    </dd>
                  </>
                )}
                <dt>Alergias</dt>
                <dd>
                  {p.alergias && p.alergias !== 'Nenhuma' ? (
                    <span className="bd bad">{p.alergias}</span>
                  ) : (
                    'Nenhuma conhecida'
                  )}
                </dd>
              </dl>
            </div>
          </div>

          <div className="box">
            <h3>Atendimentos no seu escopo</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {visiveis.map((a: Atendimento) => (
                <div
                  key={a.id}
                  style={{
                    padding: 12,
                    background: 'var(--col)',
                    borderRadius: 10,
                    border: '1px solid var(--bd)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <b>
                      {fmtData(a.data)} às {a.hora}
                    </b>
                    <span>
                      {a.retornoDeId && <span className="bd" style={{ marginRight: 6 }}>Retorno</span>}
                      <span className="bd">{STATUS_LABEL[a.status]}</span>
                    </span>
                  </div>
                  <div className="chips" style={{ margin: '6px 0 4px' }}>
                    <span className="chip" style={{ fontWeight: 700 }}>
                      {especialidades.find((e) => e.id === a.especialidadeId)?.sigla}
                    </span>
                    {a.procedimentos.map((pr) => (
                      <span key={pr} className="chip">
                        {pr}
                      </span>
                    ))}
                  </div>
                  <span className="mut" style={{ fontSize: 11 }}>
                    Aluno: {nomeDe(a.alunoId)} · Supervisor: {nomeDe(a.supervisorId)}
                    {aguardaValidacao(a) && ' · aguardando validação'}
                    {a.status === 'CA' && a.motivoCancelamento && ` · motivo: ${a.motivoCancelamento}`}
                  </span>
                  {podeEditarAtendimento(usuario, a) && (
                    <button className="sm" style={{ marginTop: 8 }} onClick={() => setRemarcar(a)}>
                      <Pencil size={12} /> Editar
                    </button>
                  )}
                </div>
              ))}
              {!visiveis.length && (
                <p className="mut">Nenhum atendimento no seu escopo até o momento.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {ABAS_CLINICAS.has(atual) && (
        <p className="regra-prontuario">
          <Lock size={13} /> Registro assinado não se edita nem se apaga. Correção entra como adendo, com motivo, e
          cada abertura deste prontuário fica registrada.
        </p>
      )}

      {editando && <PacienteForm paciente={p} onClose={() => setEditando(false)} />}
      {remarcar && <AgendamentoModal atendimento={remarcar} onClose={() => setRemarcar(null)} />}
      {retornoDe && <AgendamentoModal retornoDe={retornoDe} onClose={() => setRetornoDe(null)} />}

      {atual === 'odonto' && <OdontogramaTab paciente={p} atendimento={emCurso} />}
      {atual === 'evo' && <EvolucaoTab paciente={p} atendimento={emCurso} />}
      {atual === 'docs' && <DocumentosTab paciente={p} atendimento={emCurso} />}
      {atual === 'anexos' && <AnexosTab paciente={p} atendimento={emCurso} />}
      {atual === 'fin' && <FinanceiroTab paciente={p} />}
      {atual === 'orc' && <OrcamentosTab paciente={p} />}
      {atual === 'trilha' && <TrilhaProntuario pacienteId={p.id} />}
    </>
  )
}
