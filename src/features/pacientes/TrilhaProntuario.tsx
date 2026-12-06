// ============================================================================
// Trilha do prontuário: quem abriu, quem registrou e quem corrigiu.
// Só para a gestão (permissão de auditoria). Vem direto da tabela de
// auditoria, que não aceita alteração nem exclusão.
// ============================================================================

import { useEffect, useState } from 'react'
import { Eye, FilePen, History } from 'lucide-react'
import type { EventoAuditoria } from '../../domain/types'
import { PERFIL_LABEL } from '../../domain/perfis'
import { buscarTrilhaProntuario } from '../../lib/servidor'
import { useStore } from '../../lib/store'
import { fmtData } from '../../lib/utils'
import { ACAO_LABEL } from '../auditoria/AuditoriaPage'

export default function TrilhaProntuario({ pacienteId }: { pacienteId: number }) {
  const usuarios = useStore((s) => s.usuarios)
  const [eventos, setEventos] = useState<EventoAuditoria[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    buscarTrilhaProntuario(pacienteId)
      .then((e) => vivo && setEventos(e))
      .catch((e) => vivo && setErro(e instanceof Error ? e.message : 'Não foi possível carregar a trilha'))
    return () => {
      vivo = false
    }
  }, [pacienteId])

  const quem = (id: number) => usuarios.find((u) => u.id === id)
  const acessos = eventos?.filter((e) => e.acao === 'prontuario.acesso') ?? []
  const pessoas = new Set(acessos.map((e) => e.usuarioId))

  return (
    <section className="box">
      <header className="box-cab">
        <History size={18} />
        <h3>Trilha deste prontuário</h3>
        {eventos && (
          <span className="nota">
            {acessos.length} {acessos.length === 1 ? 'abertura' : 'aberturas'} por {pessoas.size} {pessoas.size === 1 ? 'pessoa' : 'pessoas'}
          </span>
        )}
      </header>
      {erro && <p className="vazio">{erro}</p>}
      {!eventos && !erro && <p className="vazio">Carregando</p>}
      {eventos && (
        <ol className="trilha">
          {eventos.map((e) => {
            const u = quem(e.usuarioId)
            const Icone = e.acao === 'prontuario.acesso' ? Eye : FilePen
            return (
              <li key={e.id}>
                <Icone size={14} />
                <span className="trilha-quando">
                  {fmtData(e.em.slice(0, 10))} {e.em.slice(11, 16)}
                </span>
                <span>
                  <b>{u?.nome ?? `Usuário #${e.usuarioId}`}</b>
                  {u && <span className="mut"> · {PERFIL_LABEL[u.perfil]}</span>}
                </span>
                <span className="trilha-acao">
                  {ACAO_LABEL[e.acao] ?? e.acao}
                  {e.detalhe ? <span className="mut"> · {e.detalhe}</span> : null}
                </span>
              </li>
            )
          })}
          {!eventos.length && <li className="vazio">Nenhum evento registrado.</li>}
        </ol>
      )}
    </section>
  )
}
