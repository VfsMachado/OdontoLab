import { useCallback, useEffect, useState } from 'react'
import { History, RefreshCw, ShieldCheck } from 'lucide-react'
import type { EventoAuditoria } from '../../domain/types'
import AcessoNegado from '../../components/AcessoNegado'
import { buscarAuditoria } from '../../lib/servidor'
import { usePode, useStore } from '../../lib/store'

const POR_PAGINA = 100

export const ACAO_LABEL: Record<string, string> = {
  'prontuario.acesso': 'Prontuário aberto',
  'clinica.adendo': 'Adendo de retificação',
  'clinica.odontograma.correcao': 'Correção no odontograma',
  'documento.retificar': 'Documento retificado',
  'paciente.exportar': 'Dados do paciente exportados (LGPD)',
  'paciente.arquivar': 'Paciente arquivado',
  'paciente.reativar': 'Paciente reativado',
  'atendimento.status': 'Mudança de status',
  'atendimento.reabrir': 'Reabertura de atendimento',
  'clinica.validar': 'Validação clínica',
  'clinica.evolucao': 'Evolução registrada',
  'clinica.odontograma': 'Odontograma atualizado',
  'anexo.enviar': 'Anexo enviado',
  'documento.emitir': 'Documento emitido',
  'documento.validar': 'Documento validado',
  'paciente.criar': 'Paciente criado',
  'usuario.criar': 'Usuário criado',
  'usuario.status': 'Status de usuário',
  'especialidade.criar': 'Especialidade criada',
  'especialidade.status': 'Status de especialidade',
  'procedimento.criar': 'Procedimento criado',
  'agenda.criar': 'Agendamento criado',
  'agenda.remarcar': 'Agendamento remarcado/editado',
  'atendimento.editar': 'Atendimento editado (responsável)',
  'atendimento.procedimento': 'Procedimento no atendimento',
  'paciente.editar': 'Paciente editado',
  'usuario.editar': 'Usuário editado',
  'usuario.senha': 'Senha redefinida pelo admin',
  'auth.login': 'Login',
  'auth.logout': 'Logout',
  'auth.falha': 'Tentativa de login com senha errada',
  'auth.senha': 'Troca de senha',
  'anexo.acesso': 'Anexo visualizado',
  'financeiro.orcamento': 'Orçamento criado',
  'financeiro.decisao': 'Decisão de orçamento',
  'financeiro.baixa': 'Baixa de parcela',
}

export default function AuditoriaPage() {
  const usuarios = useStore((s) => s.usuarios)
  const pode = usePode()
  const [eventos, setEventos] = useState<EventoAuditoria[]>([])
  const [carregando, setCarregando] = useState(false)
  const [fim, setFim] = useState(false)
  const [erroCarga, setErroCarga] = useState<string | null>(null)
  const permitido = pode('auditoria.ver')

  const carregar = useCallback(async (antesDe?: number) => {
    setCarregando(true)
    setErroCarga(null)
    try {
      const lote = await buscarAuditoria(antesDe, POR_PAGINA)
      setEventos((atual) => (antesDe === undefined ? lote : [...atual, ...lote]))
      setFim(lote.length < POR_PAGINA)
    } catch (e) {
      setErroCarga(e instanceof Error ? e.message : 'Não foi possível carregar.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    if (permitido) void carregar()
  }, [permitido, carregar])

  if (!permitido) return <AcessoNegado recurso="a trilha de auditoria" />

  const nomeDe = (id: number) => usuarios.find((u) => u.id === id)?.nome ?? `#${id}`

  return (
    <>
      <div className="top">
        <div>
          <span className="sobrelinha">Gestão</span>
          <h2>Trilha de auditoria</h2>
          <span className="mut">
            Registro de acesso e alteração em dado de saúde — exigência de LGPD e de clínica-escola
          </span>
        </div>
        <button onClick={() => void carregar()} disabled={carregando}>
          <RefreshCw size={15} /> Atualizar
        </button>
      </div>

      <div className="aviso info">
        <ShieldCheck size={16} />
        <span>
          Cada ação sensível (prontuário, anexo, documento, validação, login) registra autor,
          entidade e horário. A trilha fica numa tabela própria, só de acréscimo — ninguém edita.
          {erroCarga && <b style={{ display: 'block', color: 'var(--bad)' }}>{erroCarga}</b>}
        </span>
      </div>

      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Data / Hora</th>
              <th>Usuário</th>
              <th>Ação</th>
              <th>Entidade</th>
              <th>Detalhe</th>
            </tr>
          </thead>
          <tbody>
            {eventos.map((e) => (
              <tr key={e.id}>
                <td>
                  <b>{e.em.replace('T', ' ')}</b>
                </td>
                <td>{nomeDe(e.usuarioId)}</td>
                <td>
                  <span className="bd">{ACAO_LABEL[e.acao] ?? e.acao}</span>
                  <span className="mut" style={{ display: 'block', fontSize: 10 }}>
                    {e.acao}
                  </span>
                </td>
                <td>
                  {e.entidade} #{e.entidadeId}
                </td>
                <td>
                  <span className="mut" style={{ fontSize: 12 }}>
                    {e.detalhe ?? '—'}
                  </span>
                </td>
              </tr>
            ))}
            {!eventos.length && (
              <tr>
                <td colSpan={5} className="empty">
                  <History size={24} style={{ opacity: 0.3 }} />
                  <span>{carregando ? 'Carregando…' : 'Nenhum evento registrado.'}</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {eventos.length > 0 && !fim && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
          <button onClick={() => void carregar(eventos[eventos.length - 1].id)} disabled={carregando}>
            {carregando ? 'Carregando…' : `Carregar mais ${POR_PAGINA}`}
          </button>
        </div>
      )}
    </>
  )
}
