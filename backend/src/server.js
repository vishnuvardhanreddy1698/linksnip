import './config/env.js' // must stay first: loads .env before anything reads process.env
import { createApp } from './app.js'
import { supabase } from './db/supabase.js'

const PORT = Number(process.env.PORT) || 5000

if (!process.env.JWT_SECRET) {
  console.error('[linksnip] JWT_SECRET is not set. Refusing to start.')
  process.exit(1)
}

const app = createApp(supabase)

const server = app.listen(PORT, () => {
  console.log(`[linksnip] API listening on http://localhost:${PORT}`)
  console.log(`[linksnip] Short links resolve from ${process.env.BASE_URL || `http://localhost:${PORT}`}`)
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`[linksnip] ${signal} received, closing server`)
    server.close(() => process.exit(0))
  })
}
