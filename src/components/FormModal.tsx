import { useEffect } from 'react'
import { X } from 'lucide-react'

export type Opcao = string | { value: string; label: string }
export interface Campo {
  name: string
  label: string
  type?: string
  opcoes?: Opcao[]
  required?: boolean
  placeholder?: string
  defaultValue?: string
  min?: number | string
  step?: string
}

interface Props {
  titulo: string
  campos: Campo[]
  submitLabel?: string
  onSubmit: (valores: Record<string, string>) => boolean | void
  onClose: () => void
}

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

  return (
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
          const valores = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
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

        {campos.map((c) => (
          <label key={c.name}>
            <span>
              {c.label} {c.required && <span style={{ color: 'var(--bad)' }}>*</span>}
            </span>
            {c.opcoes ? (
              <select name={c.name} defaultValue={c.defaultValue}>
                {c.opcoes.map((o) => {
                  const value = typeof o === 'string' ? o : o.value
                  const label = typeof o === 'string' ? o : o.label
                  return (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                })}
              </select>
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
          </label>
        ))}

        <div className="acts" style={{ justifyContent: 'flex-end', marginTop: 10 }}>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="p" type="submit">
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  )
}
