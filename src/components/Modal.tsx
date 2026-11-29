import { createPortal } from 'react-dom'
import { useEffect } from 'react'
import { X } from 'lucide-react'

interface Props {
  titulo: string
  subtitulo?: string
  largo?: boolean
  onClose: () => void
  onSubmit: () => void
  rodape: React.ReactNode
  children: React.ReactNode
}

/** Janela de formulário padrão (Esc fecha; clique fora fecha). */
export default function Modal({ titulo, subtitulo, largo, onClose, onSubmit, rodape, children }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  // Portal: a janela fica sempre por cima da página, mesmo aberta dentro de um cartão.
  return createPortal(
    <div
      className="mdl"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form
        className={largo ? 'largo' : undefined}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
      >
        <div className="mdl-cab">
          <div>
            <h3>{titulo}</h3>
            {subtitulo && <span className="mut">{subtitulo}</span>}
          </div>
          <button type="button" className="mdl-fechar" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="mdl-corpo">{children}</div>
        <div className="mdl-rodape">{rodape}</div>
      </form>
    </div>,
    document.body,

  )
}

/** Campo com rótulo, obrigatório (*), ajuda e erro. */
export function Campo({
  rotulo,
  obrigatorio,
  ajuda,
  erro,
  largo,
  children,
}: {
  rotulo: string
  obrigatorio?: boolean
  ajuda?: React.ReactNode
  erro?: string | null
  largo?: boolean
  children: React.ReactNode
}) {
  return (
    <label className={`campo${largo ? ' span-2' : ''}${erro ? ' com-erro' : ''}`}>
      <span className="campo-rotulo">
        {rotulo} {obrigatorio && <em>*</em>}
      </span>
      {children}
      {erro ? <span className="campo-erro">{erro}</span> : ajuda ? <span className="campo-ajuda">{ajuda}</span> : null}
    </label>
  )
}

export function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="form-secao">
      <legend>{titulo}</legend>
      <div className="form-grid">{children}</div>
    </fieldset>
  )
}

/** Leva o cursor ao primeiro campo com erro (depois que a tela redesenhar). */
export function focarPrimeiroErro() {
  setTimeout(() => {
    const el = document.querySelector<HTMLElement>(
      '.mdl .com-erro input, .mdl .com-erro select, .mdl .com-erro textarea, .mdl .campo-erro',
    )
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (el && 'focus' in el) el.focus({ preventScroll: true })
  }, 0)
}
