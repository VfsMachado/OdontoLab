// ============================================================================
// Folha do documento clínico (prescrição, atestado, relatório)
// ----------------------------------------------------------------------------
// A mesma folha aparece na pré-visualização e na impressão. Para imprimir, ela
// é copiada para uma área própria fora do app (portal) e o CSS de impressão
// esconde todo o resto: só o documento sai no papel, sempre em fundo branco.
// ============================================================================

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { Documento, Paciente, Usuario } from '../../domain/types'
import { TIPO_DOCUMENTO_LABEL } from '../../lib/constants'
import { fmtData, idade } from '../../lib/utils'

interface Props {
  doc: Documento
  paciente: Paciente
  usuarios: Usuario[]
  especialidade?: string
  /** Número do documento que retificou este (o original sai marcado). */
  substituidoPor?: string
}

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

function dataExtenso(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} de ${MESES[m - 1]} de ${a}`
}

export function FolhaDocumento({ doc, paciente, usuarios, especialidade, substituidoPor }: Props) {
  const pessoa = (id?: number) => usuarios.find((u) => u.id === id)
  const autor = pessoa(doc.emitidoPorId)
  const validador = pessoa(doc.validadoPorId)
  const valido = !!doc.validadoPorId

  return (
    <article className="folha">
      {substituidoPor ? (
        <div className="folha-marca">RETIFICADO · VER {substituidoPor}</div>
      ) : (
        !valido && <div className="folha-marca">SEM VALIDAÇÃO DO SUPERVISOR</div>
      )}

      <header className="folha-cab">
        <div className="folha-logo" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2C6.5 2 4 6.5 4 11c0 3.5 1.5 6 3 8 1 1.5 1.5 3 2.5 3s1.5-2 2.5-2 1.5 2 2.5 2 1.5-1.5 2.5-3c1.5-2 3-4.5 3-8 0-4.5-2.5-9-8-9z" />
          </svg>
        </div>
        <div>
          <div className="folha-inst">OdontoLab — Clínica-Escola de Odontologia</div>
          <div className="folha-sub">{especialidade ? `Especialidade: ${especialidade}` : 'Atendimento odontológico supervisionado'}</div>
        </div>
        <div className="folha-num">
          <span>{TIPO_DOCUMENTO_LABEL[doc.tipo]}</span>
          <b>{doc.numero}</b>
        </div>
      </header>

      <h1 className="folha-titulo">{doc.titulo}</h1>

      <dl className="folha-paciente">
        <div>
          <dt>Paciente</dt>
          <dd>{paciente.nome}</dd>
        </div>
        <div>
          <dt>CPF</dt>
          <dd>{paciente.cpf || '—'}</dd>
        </div>
        <div>
          <dt>Nascimento</dt>
          <dd>
            {fmtData(paciente.nascimento)} ({idade(paciente.nascimento)} anos)
          </dd>
        </div>
        {paciente.responsavel && (
          <div>
            <dt>Responsável</dt>
            <dd>{paciente.responsavel}</dd>
          </div>
        )}
      </dl>

      <div className="folha-conteudo">{doc.conteudo}</div>

      <p className="folha-data">Emitido em {dataExtenso(doc.emitidoEm)}.</p>

      <footer className="folha-assinaturas">
        <div>
          <div className="linha" />
          <b>{autor?.nome ?? '—'}</b>
          <span>
            {autor?.perfil === 'ALUNO' ? 'Aluno(a)' : 'Profissional'} · {autor?.cro ?? 'CRO —'}
          </span>
        </div>
        <div>
          <div className="linha" />
          <b>{validador?.nome ?? 'Professor(a) supervisor(a)'}</b>
          <span>
            {validador ? `Validado em ${fmtData(doc.validadoEm?.slice(0, 10) ?? '')} · ${validador.cro ?? 'CRO —'}` : 'Assinatura e CRO'}
          </span>
        </div>
      </footer>

      <p className="folha-rodape">
        Documento {doc.numero} gerado pelo sistema OdontoLab.
        {!valido && ' Sem a validação do professor supervisor este documento não tem validade.'}
        {doc.retificaId && doc.motivo && ` Retificação — motivo: ${doc.motivo}.`}
        {substituidoPor && ` Substituído pelo documento ${substituidoPor}.`}
      </p>
    </article>
  )
}

/**
 * Coloca a folha numa área só de impressão (fora do #root) e abre o diálogo de
 * impressão. O CSS `body.imprimindo-documento` esconde o app inteiro no papel.
 */
export function AreaImpressao({ children, ativo, aoTerminar }: {
  children: React.ReactNode
  ativo: boolean
  aoTerminar: () => void
}) {
  useEffect(() => {
    if (!ativo) return
    document.body.classList.add('imprimindo-documento')
    const fim = () => {
      document.body.classList.remove('imprimindo-documento')
      aoTerminar()
    }
    window.addEventListener('afterprint', fim, { once: true })
    // Espera o portal ser desenhado antes de abrir o diálogo.
    const t = setTimeout(() => window.print(), 50)
    return () => {
      clearTimeout(t)
      window.removeEventListener('afterprint', fim)
      document.body.classList.remove('imprimindo-documento')
    }
  }, [ativo, aoTerminar])

  if (!ativo) return null
  return createPortal(<div id="area-impressao">{children}</div>, document.body)
}
