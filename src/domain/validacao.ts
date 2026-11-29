// ============================================================================
// Validações e formatos de dados cadastrais (puras — usadas na tela e no servidor)
// ============================================================================

export const soDigitos = (s: string | undefined | null) => String(s ?? '').replace(/\D/g, '')

/** CPF com dígitos verificadores corretos (aceita com ou sem máscara). */
export function cpfValido(cpf: string): boolean {
  const d = soDigitos(cpf)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const dv = (n: number) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const r = (soma * 10) % 11
    return r === 10 ? 0 : r
  }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

export function formatarCpf(cpf: string): string {
  const d = soDigitos(cpf).slice(0, 11)
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2')
}

/** (71) 99999-9999 ou (71) 3333-4444 */
export function formatarTelefone(t: string): string {
  const d = soDigitos(t).slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export const telefoneValido = (t: string) => [10, 11].includes(soDigitos(t).length)

export function formatarCep(c: string): string {
  const d = soDigitos(c).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/

/** Data `AAAA-MM-DD` existente no calendário. */
export function dataValida(s: string): boolean {
  if (!RE_DATA.test(s)) return false
  const [a, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, d))
  return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

/** Idade completa em `hoje` (ambos `AAAA-MM-DD`). */
export function idadeEm(nascimento: string, hoje: string): number {
  const [a1, m1, d1] = nascimento.split('-').map(Number)
  const [a2, m2, d2] = hoje.split('-').map(Number)
  let i = a2 - a1
  if (m2 < m1 || (m2 === m1 && d2 < d1)) i--
  return i
}

export const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
