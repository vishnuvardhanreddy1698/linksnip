import { createClient } from '@supabase/supabase-js'
import ws from 'ws'

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    '[linksnip] SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set. Copy .env.example to .env and fill them in.'
  )
  process.exit(1)
}

/**
 * Single shared Supabase client.
 * The service-role key is used because the Express API is the only
 * client that talks to Postgres; user-level authorisation is enforced
 * by the JWT middleware + explicit `user_id` filters in every query.
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  // supabase-js builds a realtime client at startup, and Node 20 has no
  // global WebSocket. We never subscribe, but without an explicit transport
  // the process crashes on boot. `ws` covers Node 20; Node 22+ would work
  // either way, so this keeps every runtime happy.
  realtime: { transport: ws },
  global: { headers: { 'X-Client-Info': 'linksnip-backend/1.0.0' } },
})
