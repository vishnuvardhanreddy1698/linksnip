/**
 * In-memory stand-in for the subset of the supabase-js query builder that
 * LinkSnip uses. It exists so `npm test` can exercise the real Express
 * routes, controllers, JWT flow and redirect logic with zero network and
 * zero Supabase project. It is a test double, never used in production.
 */

let seq = 0
const newId = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`
const clone = (row) => JSON.parse(JSON.stringify(row))

const DEFAULTS = {
  users: () => ({ created_at: new Date().toISOString() }),
  links: () => ({ title: null, clicks: 0, is_active: true, created_at: new Date().toISOString() }),
  clicks: () => ({ clicked_at: new Date().toISOString(), referrer: null, user_agent: null }),
}

function project(row, cols) {
  if (!cols || cols === '*') return row
  const out = {}
  for (const col of cols.split(',').map((c) => c.trim())) if (col in row) out[col] = row[col]
  return out
}

class Query {
  constructor(store, table) {
    this.store = store
    this.table = table
    this.mode = 'select'
    this.cols = '*'
    this.payload = null
    this.filters = []
    this.orderBy = null
    this.singleMode = null
  }

  select(cols = '*') { this.cols = cols; return this }
  insert(rows) { this.mode = 'insert'; this.payload = Array.isArray(rows) ? rows : [rows]; return this }
  update(patch) { this.mode = 'update'; this.payload = patch; return this }
  delete() { this.mode = 'delete'; return this }

  eq(col, val) { this.filters.push((r) => r[col] === val); return this }
  gte(col, val) { this.filters.push((r) => new Date(r[col]).getTime() >= new Date(val).getTime()); return this }
  order(col, { ascending = true } = {}) { this.orderBy = { col, ascending }; return this }
  limit(n) { this.maxRows = n; return this }

  maybeSingle() { this.singleMode = 'maybe'; return this._run() }
  single() { this.singleMode = 'one'; return this._run() }
  then(resolve, reject) { return this._run().then(resolve, reject) }

  async _run() {
    const table = this.store[this.table]
    if (!table) return { data: null, error: { message: `unknown table ${this.table}` } }

    let rows = []

    if (this.mode === 'insert') {
      const defaults = DEFAULTS[this.table] ? DEFAULTS[this.table]() : {}
      rows = this.payload.map((row) => ({ id: newId(), ...defaults, ...row }))
      table.push(...rows)
    } else if (this.mode === 'update') {
      rows = table.filter((r) => this.filters.every((f) => f(r)))
      for (const row of rows) Object.assign(row, this.payload)
    } else if (this.mode === 'delete') {
      rows = table.filter((r) => this.filters.every((f) => f(r)))
      this.store[this.table] = table.filter((r) => !rows.includes(r))
    } else {
      rows = table.filter((r) => this.filters.every((f) => f(r)))
      if (this.orderBy) {
        const { col, ascending } = this.orderBy
        rows = [...rows].sort((a, b) => {
          const av = a[col], bv = b[col]
          const cmp = av < bv ? -1 : av > bv ? 1 : 0
          return ascending ? cmp : -cmp
        })
      }
    }

    let shaped = rows.map((r) => project(clone(r), this.cols))
    if (this.maxRows != null) shaped = shaped.slice(0, this.maxRows)

    if (this.singleMode === 'one') {
      if (shaped.length !== 1) return { data: null, error: { code: 'PGRST116', message: 'expected exactly one row' } }
      return { data: shaped[0], error: null }
    }
    if (this.singleMode === 'maybe') return { data: shaped[0] ?? null, error: null }
    return { data: shaped, error: null }
  }
}

export function createMemoryClient() {
  const store = { users: [], links: [], clicks: [] }
  return {
    store,
    from(table) { return new Query(store, table) },
    async rpc(name, args = {}) {
      if (name === 'increment_link_clicks') {
        const link = store.links.find((l) => l.id === args.p_link_id)
        if (!link) return { data: null, error: { message: 'link not found' } }
        link.clicks += 1
        return { data: null, error: null }
      }
      return { data: null, error: { message: `unknown rpc: ${name}` } }
    },
  }
}
