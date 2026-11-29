import { somarDias } from '../src/lib/constants'

const RE_DATA = /^(\d{4}-\d{2}-\d{2})(T.*)?$/

/** Desloca toda data `AAAA-MM-DD[...]` do objeto em `dias` (o seed foi escrito para 28/11/2026). */
export function deslocarDatas<T>(valor: T, dias: number): T {
  if (dias === 0) return structuredClone(valor)
  const andar = (v: unknown): unknown => {
    if (typeof v === 'string') {
      const m = RE_DATA.exec(v)
      return m ? somarDias(m[1], dias) + (m[2] ?? '') : v
    }
    if (Array.isArray(v)) return v.map(andar)
    if (v && typeof v === 'object') {
      const o: Record<string, unknown> = {}
      for (const [k, x] of Object.entries(v)) o[k] = andar(x)
      return o
    }
    return v
  }
  return andar(valor) as T
}
