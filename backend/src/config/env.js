import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

/**
 * Loads backend/.env, resolved from this file rather than the working
 * directory, so `npm start` from the repo root behaves exactly like
 * running inside backend/. Imported first by server.js: ES modules are
 * evaluated in import order, so this must come before anything that reads
 * process.env at import time (db/supabase.js).
 *
 * On Render the variables come from the service environment, so the file
 * simply will not exist — dotenv treats that as a no-op.
 */
const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../../.env') })
