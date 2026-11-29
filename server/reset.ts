// `npm run db:reset` — apaga os dados e recria o banco (demo por padrão;
// use ODONTOLAB_SEED=vazio para começar só com um administrador).
import { readdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { carregarBanco } from './banco'
import { DIR_ANEXOS } from './config'

for (const f of readdirSync(DIR_ANEXOS)) rmSync(resolve(DIR_ANEXOS, f))
carregarBanco(true)
console.log('Banco recriado. Reinicie o servidor se ele estiver rodando.')
