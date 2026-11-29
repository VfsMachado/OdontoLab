import { createPortal } from 'react-dom'
import { useEffect } from 'react'
import { X } from 'lucide-react'

export type Opcao = string | { value: string; label: string }
export interface Campo {
  name: string
  label: string
  type?: string
  opcoes?: Opcao[]
  /** Renderiza checkboxes; o valor final é uma lista separada por vírgula. */
  multiplo?: Opcao[]
  required?: boolean
  placeholder?: string
  defaultValue?: string
  min?: number | string
  step?: string
  rows?: number
  ajuda?: string
}

interface Props {
  titulo: string
  campos: Campo[]
  submitLabel?: string
  onSubmit: (valores: Record<string, string>) => boolean | void
  onClose: () => void
}

const valorDe = (o: Opcao) => (typeof o === 'string' ? o : o.value)
const labelDe = (o: Opcao) => (typeof o === 'string' ? o : o.label)

export default function FormModal({
  titulo,
  campos,
  submitLabel = 'Salvar',
  onSubmit,
  onClose,
}: Props) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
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
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          const valores: Record<string, string> = {}
          for (const c of campos) {
            valores[c.name] = c.multiplo
              ? fd.getAll(c.name).map(String).join(',')
              : String(fd.get(c.name) ?? '')
          }
          if (onSubmit(valores) !== false) onClose()
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 18 }}>{titulo}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            style={{
              background: 'transparent',
              border: 'none',
              padding: 4,
              cursor: 'pointer',
              color: 'var(--mut)',
              borderRadius: 6,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {campos.map((c) =>
          c.multiplo ? (
            <div key={c.name} style={{ marginTop: 10 }}>
              <span style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                {c.label} {c.required && <span style={{ color: 'var(--bad)' }}>*</span>}
              </span>
              <div className="chips" style={{ gap: 8, marginTop: 0 }}>
                {c.multiplo.map((o) => {
                  const marcado = (c.defaultValue ?? '').split(',').includes(valorDe(o))
                  return (
                    <label
                      key={valorDe(o)}
                      className="chip"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
                    >
                      <input
                        type="checkbox"
                        name={c.name}
                        value={valorDe(o)}
                        defaultChecked={marcado}
                        style={{ width: 14, height: 14, padding: 0 }}
                      />
                      {labelDe(o)}
                    </label>
                  )
                })}
              </div>
              {c.ajuda && <span className="mut" style={{ fontSize: 11 }}>{c.ajuda}</span>}
            </div>
          ) : (
            <label key={c.name}>
              <span>
                {c.label} {c.required && <span style={{ color: 'var(--bad)' }}>*</span>}
              </span>
              {c.opcoes ? (
                <select name={c.name} defaultValue={c.defaultValue}>
                  {c.opcoes.map((o) => (
                    <option key={valorDe(o)} value={valorDe(o)}>
                      {labelDe(o)}
                    </option>
                  ))}
                </select>
              ) : c.type === 'textarea' ? (
                <textarea name={c.name} rows={c.rows ?? 4} defaultValue={c.defaultValue} placeholder={c.placeholder} />
              ) : (
                <input
                  name={c.name}
                  type={c.type ?? 'text'}
                  required={c.required}
                  placeholder={c.placeholder}
                  defaultValue={c.defaultValue}
                  min={c.min}
                  step={c.step}
                />
              )}
              {c.ajuda && <span className="mut" style={{ fontSize: 11 }}>{c.ajuda}</span>}
            </label>
          ),
        )}

        <div className="acts" style={{ justifyContent: 'flex-end', marginTop: 10 }}>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="p" type="submit">
            {submitLabel}
          </button>
        </div>
      </form>
    </div>,
    document.body,

  )
}
