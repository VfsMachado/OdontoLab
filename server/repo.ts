import { repositorioJson } from './banco'
import { repositorioPg } from './banco-pg'
import { usaPostgres } from './config'
import type { Repositorio } from './repositorio'

let instancia: Repositorio | undefined

/** Postgres/Supabase quando DATABASE_URL existe; senão, arquivo local. */
export function repo(): Repositorio {
  instancia ??= usaPostgres() ? repositorioPg() : repositorioJson()
  return instancia
}
