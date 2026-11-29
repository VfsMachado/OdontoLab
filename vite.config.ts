import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const API = process.env.ODONTOLAB_API || 'http://127.0.0.1:3333'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  server: {
    // Em desenvolvimento o Vite repassa /api para o servidor Node (mesma origem → cookie funciona).
    proxy: { '/api': { target: API, changeOrigin: false } },
  },
  preview: {
    proxy: { '/api': { target: API, changeOrigin: false } },
  },
})
