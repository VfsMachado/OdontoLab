import { History, ShieldCheck } from 'lucide-react'
import AcessoNegado from '../../components/AcessoNegado'
import { usePode, useStore } from '../../lib/store'

const ACAO_LABEL: Record<string, string> = {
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
  'financeiro.orcamento': 'Orçamento criado',
  'financeiro.decisao': 'Decisão de orçamento',
  'financeiro.baixa': 'Baixa de parcela',
}

export default function AuditoriaPage() {
  const eventos = useStore((s) => s.auditoria)
  const usuarios = useStore((s) => s.usuarios)
  const pode = usePode()

  if (!pode('auditoria.ver')) return <AcessoNegado recurso="a trilha de auditoria" />

  const nomeDe = (id: number) => usuarios.find((u) => u.id === id)?.nome ?? `#${id}`

  return (
    <>
      <div className="top">
        <div>
          <h2>Trilha de Auditoria</h2>
          <span className="mut">
            Registro de acesso e alteração em dado de saúde — exigência de LGPD e de clínica-escola
          </span>
        </div>
      </div>

      <div className="aviso info">
        <ShieldCheck size={16} />
        <span>
          Cada ação sensível (prontuário, anexo, documento, validação) registra autor, entidade e
          horário. No backend este log deve ser append-only e fora do alcance do usuário comum.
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
                  <span>Nenhum evento registrado.</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
