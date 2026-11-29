// `npm run db:reset` — atalho para `npm run db:setup -- --reset` (apaga e recria tudo).
process.argv.push('--reset')
await import('./setup')

export {}
