// Entrada da função serverless na Vercel (empacotada por scripts/vercel-build.mjs).
// A tela (dist/) é servida pela Vercel como arquivos estáticos.
import { criarApp, tratarErros } from './app'

const app = criarApp()
tratarErros(app)

export default app
