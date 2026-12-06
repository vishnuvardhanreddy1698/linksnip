import './config/env.js' // must stay first: loads .env before anything reads process.env
import { createApp } from './app.js'
import { supabase } from './db/supabase.js'

const PORT = Number(process.env.PORT) || 5000

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error(
    '[linksnip] JWT_SECRET must be set and at least 32 characters. Refusing to start.\n' +
      '           Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
  )
  process.exit(1)
}

const app = createApp(supabase)

const server = app.listen(PORT, () => {
  console.log(`[linksnip] API listening on http://localhost:${PORT}`)
  console.log(`[linksnip] Short links resolve from ${process.env.BASE_URL || `http://localhost:${PORT}`}`)
})

process.on('unhandledRejection', (reason) => {
  console.error('[linksnip] unhandled promise rejection:', reason)
})

process.on('uncaughtException', (error) => {
  console.error('[linksnip] uncaught exception:', error)
  // The process state is unknown after an uncaught throw; let Render restart it.
  server.close(() => process.exit(1))
  setTimeout(() => process.exit(1), 5000).unref()
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`[linksnip] ${signal} received, closing server`)
    server.close(() => process.exit(0))
  })
}
