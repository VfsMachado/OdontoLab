// ============================================================================
// Servidor local do NexusDents
//   npm run dev    → API (3333) + Vite (5173) com proxy
//   npm start      → API + tela compilada (dist/) na mesma porta
// Na Vercel quem roda é `api/index.ts` (mesma API, sem app.listen).
// ============================================================================

import express from 'express'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { criarApp, tratarErros } from './app'
import { CONFIG, usaSupabaseStorage } from './config'
import { repo } from './repo'

const app = criarApp()

const temFront = existsSync(resolve(CONFIG.dirFront, 'index.html'))
if (temFront) {
  app.use(express.static(CONFIG.dirFront, { index: 'index.html' }))
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next()
    res.sendFile(resolve(CONFIG.dirFront, 'index.html'))
  })
}
tratarErros(app)

app.listen(CONFIG.porta, CONFIG.host, () => {
  console.log(`NexusDents API em http://${CONFIG.host === '0.0.0.0' ? 'localhost' : CONFIG.host}:${CONFIG.porta}/api/v1`)
  if (temFront) console.log(`Sistema em      http://localhost:${CONFIG.porta}`)
  console.log(`Banco:          ${repo().nome}`)
  console.log(`Anexos:         ${usaSupabaseStorage() ? `Supabase Storage (bucket ${CONFIG.bucket})` : 'pasta data/anexos'}`)
})
