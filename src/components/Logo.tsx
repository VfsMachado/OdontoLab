import { useId } from 'react'
import { NOME_DENTS, NOME_NEXUS, SIMBOLO } from './marca-tracado'

/**
 * Símbolo da NexusDents (dente, órbita e capelo). As cores clareiam no tema
 * escuro; `sempreClaro` mantém as originais, para papel branco (documentos).
 */
export default function Logo({ sempreClaro = false }: { sempreClaro?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 338 320" className={`marca-simbolo ${sempreClaro ? 'sempre-claro' : ''}`} aria-hidden>
      <defs>
        {SIMBOLO.map((s, i) => (
          <linearGradient
            key={i}
            id={`${id}-${i}`}
            gradientUnits="userSpaceOnUse"
            x1={s.de[0]}
            y1={s.de[1]}
            x2={s.ate[0]}
            y2={s.ate[1]}
          >
            {s.cores.map(([claro, escuro], j) => (
              <stop
                key={j}
                offset={j / (s.cores.length - 1)}
                style={{ '--claro': claro, '--escuro': escuro } as React.CSSProperties}
              />
            ))}
          </linearGradient>
        ))}
      </defs>
      {SIMBOLO.map((s, i) => (
        <path key={i} d={s.d} fill={`url(#${id}-${i})`} />
      ))}
    </svg>
  )
}

/** Nome da marca com o desenho de letra do logotipo. */
export function NomeMarca() {
  return (
    <svg viewBox="0 0 410 49" className="marca-nome" role="img" aria-label="NexusDents">
      <path className="nexus" d={NOME_NEXUS} />
      <path className="dents" d={NOME_DENTS} />
    </svg>
  )
}
