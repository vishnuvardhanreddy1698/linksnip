import { createClient } from '@supabase/supabase-js'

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
  global: { headers: { 'X-Client-Info': 'linksnip-backend/1.0.0' } },
})
