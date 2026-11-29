// ============================================================================
// Build para a Vercel (Build Output API v3)
// ----------------------------------------------------------------------------
// 1. compila a tela (vite build → dist/)
// 2. empacota a API num único arquivo com esbuild (evita problemas de import
//    ESM em funções serverless)
// 3. monta .vercel/output: arquivos estáticos + função /api + rotas
// ============================================================================
import { build } from 'esbuild'
import { execSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

const OUT = '.vercel/output'
execSync('npm run build', { stdio: 'inherit' })

rmSync(OUT, { recursive: true, force: true })
mkdirSync(`${OUT}/static`, { recursive: true })
cpSync('dist', `${OUT}/static`, { recursive: true })

const fn = `${OUT}/functions/api.func`
mkdirSync(fn, { recursive: true })
await build({
  entryPoints: ['server/vercel.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: `${fn}/index.mjs`,
  external: ['pg-native'],
  // Dependências CommonJS (express, pg…) usam require(); em ESM precisamos recriá-lo.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'info',
})
writeFileSync(
  `${fn}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', maxDuration: 30 }, null, 2),
)
writeFileSync(`${fn}/package.json`, JSON.stringify({ type: 'module' }))

writeFileSync(
  `${OUT}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/api(/.*)?$', dest: '/api' },
        { handle: 'filesystem' },
        { src: '/(.*)', dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
)
console.log('Saída da Vercel pronta em .vercel/output')
