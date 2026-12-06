# LinkSnip — Shorten. Share. Track.

A full-stack URL shortener (a small Bitly) with real click analytics.
Create short links, share them anywhere, and watch every click land on a 7-day chart.

**Category:** Full Stack Web-Based Project · **Type:** Capstone Project
**Stack:** React (Vite) · Tailwind CSS · Node.js · Express · Supabase PostgreSQL · JWT · Vercel + Render

---

## Table of Contents

1. [Project Title](#1-project-title)
2. [Description](#2-description)
3. [Problem Statement](#3-problem-statement)
4. [Objectives](#4-objectives)
5. [Features](#5-features)
6. [Tech Stack](#6-tech-stack)
7. [Frontend Architecture](#7-frontend-architecture)
8. [Backend Architecture](#8-backend-architecture)
9. [Supabase Integration](#9-supabase-integration)
10. [Database Schema](#10-database-schema)
11. [Authentication](#11-authentication)
12. [API Endpoints](#12-api-endpoints)
13. [Folder Structure](#13-folder-structure)
14. [Setup Instructions](#14-setup-instructions)
15. [Environment Variables](#15-environment-variables)
16. [Screenshots](#16-screenshots)
17. [Deployment Details](#17-deployment-details)
18. [Future Enhancements](#18-future-enhancements)
19. [References](#19-references)

---

## 1. Project Title

**LinkSnip** — a URL shortener with built-in click analytics.

---

## 2. Description

LinkSnip turns a long, unwieldy URL into a short, shareable one — `https://your-domain.com/aB3x9K` —
and records every visit to it. Registered users get a private dashboard where they can create
links (with an auto-generated or custom code), copy them in one click, pause a link so it stops
redirecting, delete it, and open a stats panel showing total clicks plus a day-by-day bar chart
for the last seven days.

The project is deliberately complete rather than a demo: a real relational schema with row-level
security, hashed passwords, JWT sessions, an atomic click counter, responsive layouts, and a dark
theme that persists across reloads.

---

## 3. Problem Statement

Long URLs are hard to share, impossible to read out loud, and break when pasted into chat apps,
SMS, QR codes or printed material. Worse, once a link is out in the wild you have no idea whether
anyone clicked it.

Most "URL shortener" tutorials stop at generating a random string and redirecting. That leaves the
interesting problems unsolved:

- **No analytics** — a short link with no click data is just a shorter dead end.
- **No ownership** — anyone can see or delete anyone else's links if authorisation is not enforced
  on every query.
- **No control** — you cannot switch a link off after it has been shared, or fix a wrong destination.
- **Race conditions** — a naive `clicks = clicks + 1` read-modify-write silently loses clicks under
  concurrent traffic.
- **No custom codes** — brand-relevant links (`/launch`, `/resume`) are impossible.

LinkSnip addresses each of these directly.

---

## 4. Objectives

1. Build a production-shaped REST API with authentication, authorisation and validation — not a toy
   endpoint set.
2. Model the data properly in PostgreSQL: three related tables, foreign keys, indexes and constraints.
3. Enforce that a user can only ever read or mutate their **own** links, at both the API layer
   (`user_id` filter on every query) and the database layer (row-level security policies).
4. Record every redirect as an immutable event, so analytics are derived from facts rather than a
   single mutable counter.
5. Deliver a responsive, accessible UI with a dark theme, loading skeletons, empty states and clear
   error handling.
6. Keep the whole thing deployable on free tiers: Vercel for the SPA, Render for the API,
   Supabase for Postgres.

---

## 5. Features

### Core
- ✅ User registration and login with hashed passwords and JWT sessions
- ✅ Create short links with an auto-generated 6-character code (`[a-zA-Z0-9]`)
- ✅ Custom short codes (`/launch`, `/resume-2026`) with validation and a `409` on collision
- ✅ One-click copy to clipboard (with a legacy `execCommand` fallback)
- ✅ Click tracking — every redirect writes a `clicks` row and bumps the counter atomically
- ✅ Stats panel: total clicks, 7-day bar chart, original URL, short URL, created date, status
- ✅ Toggle a link active/inactive — inactive links return `410 Gone`
- ✅ Edit a link's title inline
- ✅ Forgot-password flow with single-use, hashed reset tokens
- ✅ Delete a link with a confirmation dialog
- ✅ Branded 404 pages (client route + unknown short code)
- ✅ Public redirect endpoint at the domain root (`GET /:code`) with styled 404/410 pages

### UI/UX
- ✅ Dark mode toggle, stored in `localStorage`, applied via `data-theme` on `<html>`
- ✅ Fully responsive: table on desktop, stacked cards on mobile, 2-column on tablet
- ✅ Loading skeletons, empty states, inline field validation, toast notifications
- ✅ Copy button turns green with a checkmark for two seconds
- ✅ Keyboard accessible: focus rings, `role="switch"` toggles, `Escape` closes the stats drawer

### Engineering
- ✅ 21 automated API tests (auth, CRUD, redirect, stats, ownership isolation) — `npm test`
- ✅ 12-check real-browser E2E smoke test (optional, Puppeteer + Chromium)
- ✅ Atomic `increment_link_clicks()` SQL function — no lost clicks under concurrency
- ✅ Rate limiting on auth endpoints; per-user scoping on every single query
- ✅ Centralised error handler, request size limits, CORS allow-list

---

## 6. Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | React 18 + Vite 5 | Fast HMR, tiny production bundle, no framework overhead |
| Styling | Tailwind CSS 3.4 | Design tokens as CSS variables → dark mode with zero `dark:` duplication |
| Routing | React Router 7 | Client-side routes with protected/guest route guards |
| Charts | Recharts 2 | Declarative SVG bar chart, lazily loaded so it never blocks first paint |
| Backend | Node.js 20 + Express 4 | Minimal, explicit, easy to read and grade |
| Auth | `jsonwebtoken` + `bcryptjs` | Stateless sessions; passwords hashed with bcrypt (cost 12) |
| Validation | Zod | One schema per mutation, 422 + field-level errors |
| Database | Supabase PostgreSQL | Managed Postgres, free tier, SQL editor for migrations |
| DB client | `@supabase/supabase-js` | Service-role client, server-side only |
| Deploy | Render — one web service for API + SPA · Supabase for Postgres | One URL, no CORS, one free tier |

---

## 7. Frontend Architecture

Single-page React application built with Vite. State is split into three contexts, so no component
drills props through the tree.

```
main.jsx
 └── BrowserRouter
      └── ThemeProvider          → data-theme on <html> + localStorage
           └── ToastProvider     → stacked, auto-dismissing notifications
                └── AuthProvider → token, user, booting, login/register/logout
                     └── App     → Navbar + <Routes>
```

**Routing and guards** (`App.jsx`)

| Route | Component | Guard |
|---|---|---|
| `/` | `Landing` | public |
| `/login` | `Login` | `GuestRoute` → logged-in users go to `/dashboard` |
| `/register` | `Register` | `GuestRoute` |
| `/dashboard` | `Dashboard` | `ProtectedRoute` → guests go to `/login` with a `from` hint |
| `*` | — | redirects to `/` |

**Session restore.** On mount, `AuthProvider` reads the token from `localStorage` and calls
`GET /api/auth/me`. A stored token is only trusted once the server confirms it still maps to a live
account — a stale token logs the user out instead of showing a broken dashboard.

**Data flow.** Every network call goes through one `lib/api.js` module: it attaches the bearer
token, converts non-2xx responses into an `ApiError` carrying `status` and per-field `errors`, and
turns a network failure into a readable message instead of an unhandled rejection.

**Design system.** One set of tokens drives both themes: `--color-bg`, `--color-surface`,
`--color-surface-2`, `--color-border`, `--color-text`, `--color-text-muted` and the primary ramp
(`#6C47FF` / `#5235CC` / `#EEE9FF`), plus radius (`6/10/16px`), shadow and spacing scales. They are
declared as RGB channel triplets so Tailwind can still apply `/opacity` modifiers, and the whole
palette flips on `[data-theme="dark"]` with no duplicated `dark:` classes.

**Theme.** Colours are CSS variables (`--bg`, `--surface`, `--text`, `--muted`, `--border`) declared
as RGB channel triplets so Tailwind can still apply `/opacity` modifiers. `ThemeContext` flips
`data-theme` on `<html>`; an inline script in `index.html` applies the stored theme **before first
paint**, so dark mode never flashes white.

**Responsiveness.** The links list is a single markup tree: a 12-column grid on `md+` (which reads
as a table, complete with a header row) that collapses into stacked cards below `md`. Nothing is
duplicated, so there is no risk of desktop and mobile drifting apart.

**Performance.** `recharts` is imported through `React.lazy`, so the stats drawer loads on demand.
Main bundle: ~204 kB (~64 kB gzipped); the chart chunk (~392 kB) only arrives when someone opens
the drawer.

---

## 8. Backend Architecture

```
server.js            dotenv + listen + graceful SIGTERM/SIGINT shutdown
 └── app.js          createApp(db) → CORS, JSON body, routes, error handler
      ├── /api/auth  → routes/auth.js   → controllers/auth.controller.js
      ├── /api/links → routes/links.js  → controllers/links.controller.js  (requireAuth)
      └── /:code     → routes/redirect.js                                  (public)
```

**Dependency injection.** `createApp(db)` takes the database client as an argument instead of
importing a singleton. Production passes the real Supabase client (`db/supabase.js`); the test
suite passes an in-memory double. That is why the full API can be tested with no Supabase project
and no network.

**Layers**

- `routes/*` — HTTP shape only: paths, middleware, rate limits.
- `controllers/*` — validation, business rules, database calls, response codes.
- `middleware/auth.js` — `signToken()` and `requireAuth()` (Bearer token → `req.userId`).
- `middleware/rateLimit.js` — fixed-window limiter; 20 attempts / 10 min on register and login.
- `lib/validation.js` — URL/email checks, short-code rules, reserved codes, code generator, SSRF host guard.
- `lib/schemas.js` + `middleware/validate.js` — Zod schemas; failures become `422` with per-field messages.
- `middleware/rateLimit.js` — fixed-window limiter that also emits `X-RateLimit-*` and `Retry-After`.
- `views/pages.js` — self-contained HTML for the public 404 / 410 / 500 pages, so a broken link
  still looks like LinkSnip instead of an Express stack trace.

**Redirect endpoint** (`GET /:code`)

1. Reject `api`, `favicon.ico`, `robots.txt` — they must never be treated as short codes.
2. Look up `links` by `short_code`.
3. No row → `404` + styled page. Row with `is_active = false` → `410` + styled page.
4. `rpc('increment_link_clicks')` — a single SQL `UPDATE ... SET clicks = clicks + 1`, atomic.
5. Insert a `clicks` row with `referrer` and `user_agent` (both truncated to 500 chars).
6. `302` to `original_url`.

Tracking is awaited so the dashboard is correct the instant the redirect lands, but a tracking
failure is caught and logged — it must never block the user's redirect. `302` rather than `301`
keeps browsers from caching the hop, so every visit is counted.

**Error handling.** Controllers use `try/catch → next(err)`; one handler in `app.js` turns anything
unexpected into a `500` JSON response and logs it. CORS rejections return `403`, not `500`.
`server.js` also traps `unhandledRejection` and `uncaughtException` so a stray promise cannot take
the process down silently.

**Hardening in place**

| Measure | Detail |
|---|---|
| Security headers | Helmet with an explicit CSP, `Permissions-Policy`, `Referrer-Policy: no-referrer`, HSTS |
| Body limit | `express.json({ limit: '10kb' })` |
| Compression | `compression()` — gzip for anything over ~1kb |
| Request logging | `morgan` (`combined` in production, `dev` locally), silenced in tests |
| Tracing | Every response carries `X-Request-Id` |
| Rate limits | register 5/min · login 10/min · link creation 20/hour/user · redirect 100/min · health 30/min |
| Logout | Token `jti` is added to a denylist, so a logged-out JWT is rejected (401) |
| SSRF guard | Links to loopback, link-local, RFC1918 and `.internal` hosts are refused |
| Click privacy | IPs are stored only as a salted SHA-256 (`ip_hash`) |

---

## 9. Supabase Integration

1. Create a project at [supabase.com](https://supabase.com) (free tier is enough).
2. Run the migrations in order — `001_init.sql` creates the extension, three tables, indexes,
   the atomic counter function and all RLS policies; `002_grants.sql` grants the API roles access
   to those tables. Both are idempotent.
   - **SQL Editor:** paste and run [`001_init.sql`](supabase/migrations/001_init.sql), then
     [`002_grants.sql`](supabase/migrations/002_grants.sql).
   - **CLI:** `npx supabase@latest link --project-ref <ref>` then
     `npx supabase@latest db push --remote --yes`.
3. Copy **Project URL** and the **service_role key** from *Project Settings → API* into the backend
   `.env`.

**How the API talks to Postgres**

```js
// backend/src/db/supabase.js
export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
```

The **service_role** key is used because the Express server is the only client of the database, and
it is never shipped to the browser. Because that key bypasses RLS, authorisation is enforced in the
API layer: **every** query on `links` and `clicks` carries `.eq('user_id', req.userId)` (or is
reached only after an ownership lookup). The RLS policies are the second line of defence — they
guarantee that even if the anon key ever leaked into a client, one user still could not read or
write another user's rows.

> **Never** expose `SUPABASE_SERVICE_ROLE_KEY` in the frontend. The frontend only ever knows
> `VITE_API_URL` — the base URL of the Express API.

---

## 10. Database Schema

Migrations: [`001_init.sql`](supabase/migrations/001_init.sql) (schema, indexes, function, RLS),
[`002_grants.sql`](supabase/migrations/002_grants.sql) (role grants),
[`003_ip_hash.sql`](supabase/migrations/003_ip_hash.sql) (hashed click IP) and
[`004_password_resets.sql`](supabase/migrations/004_password_resets.sql) (reset tokens).

### `users`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, `default gen_random_uuid()` |
| `name` | `text` | NOT NULL, 1–60 chars |
| `email` | `text` | NOT NULL, UNIQUE (indexed on `lower(email)`) |
| `password_hash` | `text` | NOT NULL (bcrypt, cost 12) |
| `created_at` | `timestamptz` | NOT NULL, `default now()` |

### `links`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, `default gen_random_uuid()` |
| `user_id` | `uuid` | NOT NULL, FK → `users(id)` ON DELETE CASCADE |
| `original_url` | `text` | NOT NULL, ≤ 2048 chars |
| `short_code` | `text` | NOT NULL, **UNIQUE**, matches `^[A-Za-z0-9-]{1,20}$` |
| `title` | `text` | nullable (≤ 120 chars, enforced in API) |
| `clicks` | `integer` | NOT NULL, `default 0` |
| `is_active` | `boolean` | NOT NULL, `default true` |
| `created_at` | `timestamptz` | NOT NULL, `default now()` |

Index: `(user_id, created_at DESC)` — the dashboard query.

### `clicks`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, `default gen_random_uuid()` |
| `link_id` | `uuid` | NOT NULL, FK → `links(id)` ON DELETE CASCADE |
| `clicked_at` | `timestamptz` | NOT NULL, `default now()` |
| `referrer` | `text` | nullable |
| `user_agent` | `text` | nullable |
| `ip_hash` | `text` | nullable — salted SHA-256 of the clicker's IP, never the raw address |

Index: `(link_id, clicked_at DESC)` — the stats query.

### `password_resets`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, `default gen_random_uuid()` |
| `user_id` | `uuid` | NOT NULL, FK → `users(id)` ON DELETE CASCADE |
| `token_hash` | `text` | NOT NULL, UNIQUE — SHA-256 of the emailed token |
| `expires_at` | `timestamptz` | NOT NULL (1 hour) |
| `used_at` | `timestamptz` | nullable — set when redeemed, so a link works once |
| `created_at` | `timestamptz` | NOT NULL, `default now()` |

### Relationship

```
users 1 ──── n links 1 ──── n clicks
users 1 ──── n password_resets
```

### Row Level Security

RLS is enabled on all three tables.

| Table | Policy | Rule |
|---|---|---|
| `users` | `users_select_own` | `auth.uid() = id` |
| `users` | `users_update_own` | `auth.uid() = id` |
| `links` | `links_select_own` / `insert_own` / `update_own` / `delete_own` | `auth.uid() = user_id` |
| `clicks` | `clicks_insert_any` | `with check (true)` — the public redirect logs clicks |
| `clicks` | `clicks_select_link_owner` | owner of the parent link only |

### Atomic counter

```sql
create or replace function public.increment_link_clicks(p_link_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.links set clicks = clicks + 1 where id = p_link_id;
$$;
```

One statement, so two simultaneous redirects can never overwrite each other's increment.

---

## 11. Authentication

**Flow**

```
register ──► validate ──► bcrypt.hash(password, 12) ──► INSERT users
                                                         └─► sign JWT ──► 201 { token, user }

login ────► SELECT users WHERE email ──► bcrypt.compare ──► sign JWT ──► 200 { token, user }

request ──► Authorization: Bearer <jwt> ──► requireAuth ──► req.userId ──► scoped query
```

- **Hashing:** bcrypt with cost 12. Passwords are never stored, logged or returned.
- **Tokens:** HS256 JWT, 7-day expiry, payload `{ sub: userId, email }`. The secret lives only in
  the backend environment.
- **Guards:** `requireAuth` rejects a missing/malformed header or an invalid/expired token with
  `401`. `GET /api/links` and everything under it are protected; `GET /:code` is public by design.
- **No account enumeration:** login returns the same `401 Invalid email or password.` whether the
  email exists or the password is wrong.
- **Client storage:** the token lives in `localStorage` and is re-verified against `/api/auth/me`
  on every page load.
- **Password reset:** `POST /api/auth/forgot-password` stores a SHA-256 of a 32-byte random token
  with a one-hour expiry and always answers with the same `200` message, so the endpoint cannot be
  used to discover which emails are registered. `POST /api/auth/reset-password` redeems the token
  once (it is marked used), bcrypt-hashes the new password and writes it to `users`.
  The email itself is handed to Supabase Auth's `resetPasswordForEmail`; because LinkSnip's own
  users live in `public.users` (bcrypt, not Supabase Auth), that email only arrives if the same
  address also exists as a Supabase Auth user. Outside production the API also returns
  `dev_reset_url` so the flow can be exercised without an inbox.

> For a higher-security deployment, move the token to an `HttpOnly` cookie. `localStorage` is used
> here so the SPA and API can live on different origins without cookie/SameSite complexity.

---

## 12. API Endpoints

Base URL: `https://<your-api-host>` · all `/api` routes return JSON.

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | — | Create a user, return `{ token, user }` |
| `POST` | `/api/auth/login` | — | Verify credentials, return `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer | Current user |
| `POST` | `/api/auth/logout` | Bearer | Revoke the current token (jti denylist) |
| `POST` | `/api/auth/forgot-password` | — | Always `200`; issues a single-use reset token, never reveals whether the email exists |
| `POST` | `/api/auth/reset-password` | — | Redeem `{ token, password }`, bcrypt-hash and store the new password |

### Links

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/links` | Bearer | All links for the logged-in user, newest first |
| `POST` | `/api/links` | Bearer | Create a link (auto or custom code) |
| `GET` | `/api/links/:id` | Bearer | One link + total clicks |
| `PATCH` | `/api/links/:id` | Bearer | Update `title` and/or `is_active` |
| `DELETE` | `/api/links/:id` | Bearer | Delete a link |
| `GET` | `/api/links/:id/stats` | Bearer | Total clicks + last 7 days grouped by day |

### Redirect & health

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/:code` | — | `302` to the original URL · `404` unknown · `410` inactive |
| `GET` | `/api/health` | — | Liveness + database probe: `{ status, service, database, uptime }` |

### Examples

```bash
# Register
curl -X POST https://your-api.onrender.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Vishnu","email":"v@example.com","password":"Sup3rSecret!"}'
# → 201 {"token":"eyJ...","user":{"id":"...","name":"Vishnu","email":"v@example.com"}}

# Create a link with a custom code
curl -X POST https://your-api.onrender.com/api/links \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"original_url":"https://example.com/a/long/path","title":"Launch page","short_code":"launch"}'
# → 201 {"link":{"short_code":"launch","short_url":"https://your-api.onrender.com/launch","clicks":0,...}}

# Follow the short link
curl -i https://your-api.onrender.com/launch
# → HTTP/1.1 302 Found
#   Location: https://example.com/a/long/path

# Stats
curl https://your-api.onrender.com/api/links/$ID/stats -H "Authorization: Bearer $TOKEN"
# → {"totalClicks":1,"last7Days":1,"days":[{"date":"2026-12-05","label":"Sat","clicks":1}, ...]}
```

### Response format

Every JSON response uses one envelope, with the legacy top-level keys kept for
backward compatibility:

```jsonc
// success
{ "message": "OK", "data": { "links": [ ... ] }, "links": [ ... ] }
// failure
{ "message": "Validation failed", "error": "Validation failed", "errors": { "email": "Enter a valid email address." } }
```

### Rate limits

| Scope | Limit |
|---|---|
| `POST /api/auth/register` | 5 requests / minute / IP |
| `POST /api/auth/login` | 10 requests / minute / IP |
| `POST /api/auth/forgot-password` | 3 requests / 15 minutes / IP |
| `POST /api/links` | 20 per hour per user |
| `GET /:code` (redirects) | 100 / minute / IP |
| `GET /api/health` | 30 / minute / IP |

### Ownership

A link that belongs to another user returns **404**, not 403. The API never
confirms that an ID exists to someone who cannot see it, which is the safer of
the two answers.

### Status codes

`200` ok · `201` created · `400` bad request · `422` validation failed (Zod, with a per-field `errors` object) ·
`401` missing/invalid token · `404` not found (or not yours) · `409` email or short code taken ·
`410` link inactive · `429` rate limited · `500` server error.

---

## 13. Folder Structure

```
linksnip/
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Landing.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── ForgotPassword.jsx
│   │   │   ├── ResetPassword.jsx
│   │   │   └── NotFound.jsx
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── LinkCard.jsx
│   │   │   ├── StatsDrawer.jsx
│   │   │   ├── CreateLinkForm.jsx
│   │   │   └── Toast.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── ThemeContext.jsx
│   │   ├── lib/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vercel.json
│   ├── package.json
│   └── .env.example
│
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── links.js
│   │   │   └── redirect.js
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   ├── rateLimit.js
│   │   │   └── validate.js
│   │   ├── db/
│   │   │   └── supabase.js
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   └── links.controller.js
│   │   ├── lib/
│   │   │   ├── validation.js
│   │   │   └── schemas.js
│   │   ├── config/
│   │   │   └── env.js
│   │   ├── views/
│   │   │   └── pages.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── api.test.js
│   │   ├── memory-client.js
│   │   └── e2e/
│   │       └── smoke.mjs
│   ├── package.json
│   └── .env.example
│
├── supabase/
│   └── migrations/
│       ├── 001_init.sql
│       └── 002_grants.sql
├── docs/
│   └── screenshots/
├── package.json          # root scripts: build (both sides), start, test
├── render.yaml           # single-service Blueprint
└── README.md
```

---

## 14. Setup Instructions

### Prerequisites

Node.js 20+, npm 10+, a free [Supabase](https://supabase.com) account.

### 1. Clone

```bash
git clone https://github.com/vishnuvardhanreddy1698/linksnip.git
cd linksnip
```

### 2. Create the database

- New Supabase project → wait for provisioning.
- SQL Editor → paste the contents of `supabase/migrations/001_init.sql` → **Run**.
- Project Settings → API → copy the **Project URL** and the **service_role** key.

### 3. Backend

```bash
cd backend
npm install
cp .env.example .env       # then fill in the values
npm run dev                # http://localhost:5000
```

Verify:

```bash
curl http://localhost:5000/api/health
# {"status":"ok","service":"linksnip-api","uptime":1}
```

### 4. Frontend

```bash
cd frontend
npm install
cp .env.example .env       # defaults already point at localhost:5000
npm run dev                # http://localhost:5173
```

Open <http://localhost:5173>, register, create a link, click it, and open the stats panel.

### 5. Run it exactly as it deploys (one service, one port)

```bash
npm run build     # installs both sides and builds the SPA into frontend/dist
npm start         # http://localhost:5000 serves the API *and* the app
```

Open <http://localhost:5000>. Same origin, no CORS, short links on port 5000 —
this is the Render shape.

### 6. Tests

```bash
cd backend
npm test
```

21 tests run against the real Express app with an in-memory database double — no Supabase project
and no network required. Coverage: registration and duplicate emails, password validation, login
failures, JWT-protected routes, auto-generated and custom codes, `409` on a taken code, invalid and
reserved codes, list/get/patch/delete, `302` redirect with click logging, the `410` page for an
inactive link, the 7-bucket stats payload, cross-user isolation, and 401s on a garbage token.

```
# tests 21
# pass 21
# fail 0
```

An optional real-browser smoke test (12 checks) lives in `backend/tests/e2e/smoke.mjs`. It needs
`puppeteer-core` and a Chromium binary, and is documented at the top of the file.

---

## 15. Environment Variables

### `backend/.env`

| Variable | Example | Purpose |
|---|---|---|
| `PORT` | `5000` | Port the API listens on (Render injects its own) |
| `SUPABASE_URL` | `https://abcd1234.supabase.co` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGciOi...` | Server-side key — **never** expose to the browser |
| `JWT_SECRET` | `openssl rand -hex 32` | Signs and verifies session tokens |
| `CLIENT_URL` | `http://localhost:5173` | Optional. CORS allow-list; not needed on a single-service deploy |
| `BASE_URL` | `http://localhost:5000` | Optional. Public origin for short links; falls back to `RENDER_EXTERNAL_URL`, then `localhost` |

### `frontend/.env`

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL of the API |
| `VITE_BASE_URL` | `http://localhost:5000` | Origin of the short links (for display/copy) |

Vite inlines `VITE_*` values at **build** time — rebuild after changing them on Vercel.

---

## 16. Screenshots

| Landing page | Dashboard (light) |
|---|---|
| ![Landing](docs/screenshots/01-landing.png) | ![Dashboard](docs/screenshots/02-dashboard-light.png) |

| Stats drawer (7-day chart) | Dashboard (dark) |
|---|---|
| ![Stats](docs/screenshots/03-stats-drawer.png) | ![Dark](docs/screenshots/04-dashboard-dark.png) |

| Mobile (390 px) | Login |
|---|---|
| ![Mobile](docs/screenshots/05-mobile.png) | ![Login](docs/screenshots/06-login.png) |

| 404 page |
|---|
| ![404](docs/screenshots/07-404.png) |

> Captured from the running app with a headless browser. Replace them with screenshots of your own
> deployment if you like — the layout is identical.

---

## 17. Deployment Details

**Target: one Render web service + Supabase PostgreSQL.** The Express app serves the REST API,
the short-link redirects *and* the built React bundle, so there is one URL, no CORS configuration
and no second platform to keep in sync.

```
Browser
  │  https://linksnip-ew29.onrender.com
  ├── GET /              → built React app (frontend/dist)
  ├── GET /dashboard     → same SPA (client-side routing, index.html never cached)
  ├── GET /:code         → 302 to the original URL
  └── /api/*             → Express REST API
                └── supabase-js (service role) → Supabase PostgreSQL
```

Why one service: a single free-tier instance, a single URL to submit, and no CORS bugs. Render
injects `RENDER_EXTERNAL_URL`, which the app uses for both short-link generation and the CORS
allow-list — so neither `BASE_URL` nor `CLIENT_URL` needs to be set by hand.

### Step 1 — Supabase (once)

1. <https://supabase.com/dashboard> → **New project** · name `linksnip` · region **Mumbai
   (ap-south-1)** · set a database password.
2. Copy the migration to your clipboard:

   ```powershell
   Get-Content .\supabase\migrations\001_init.sql -Raw | Set-Clipboard
   ```

3. Dashboard → **SQL Editor → New query** → paste → **Run**. Expect *"Success. No rows returned"*.
   **Table Editor** should now list `users`, `links`, `clicks`.
4. **Project Settings → API** → copy the **Project URL** and the **secret / service_role** key.

### Step 2 — Render

1. <https://dashboard.render.com> → **New → Blueprint** → connect this repository → **Apply**.
   `render.yaml` sets the runtime, build command (`npm run build`), start command (`npm start`)
   and health check.
2. Paste the two Supabase values when prompted (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).
   `JWT_SECRET` is generated by Render. `NODE_ENV=production` is preset.
3. Deploy. The first build installs both sides and compiles the SPA — about 3–5 minutes.
4. Open `https://<your-service>.onrender.com/api/health` → `{"status":"ok"}`.

   > **Auto-deploy:** a service created via the Render API does not get the GitHub webhook.
   > Connect it once under **Settings → Build & Deploy → Auto-Deploy** so pushes deploy
   > themselves; until then use **Manual Deploy → Deploy latest commit**.

> **Free tier:** the service sleeps after ~15 minutes idle and takes 30–50 s to wake. Open the URL
> once before a demo or a viva.

### Step 3 — Verify end to end

| Check | Expected |
|---|---|
| Open the Render URL | Landing page with the indigo hero |
| Register | Redirected to `/dashboard` |
| Create a link | Appears with a 6-char code, short URL on the Render domain |
| Copy + open the short URL | Redirects to the original site |
| Open **Stats** | Total clicks = 1, today's bar = 1 |
| Toggle dark mode, reload | Stays dark |
| Pause the link, open it again | "Link off" page, HTTP 410 |
| Delete the link | Disappears; empty state returns |
| `GET /nonexistent` | Styled 404 page |

### Alternative — split frontend and backend

`frontend/vercel.json` is still in the repo, so a two-platform setup works too: Render the API
from `backend/` with `CLIENT_URL` set to the Vercel origin, and Vercel the SPA from `frontend/` with
`VITE_API_URL` and `VITE_BASE_URL` pointing at the Render URL. Both sides must be rebuilt whenever
either URL changes. Not required for submission.

### Live URLs

Verified live: `GET /3gfhby` returns `302` with `Location: https://example.com/`.

| Resource | URL |
|---|---|
| App (Render) | <https://linksnip-ew29.onrender.com> |
| API health | <https://linksnip-ew29.onrender.com/api/health> |
| Repository | <https://github.com/vishnuvardhanreddy1698/linksnip> |

## 18. Future Enhancements

- **Custom domains** — let users map `go.theirdomain.com` to LinkSnip.
- **QR codes** — generate a downloadable QR per link (very useful for print).
- **Richer analytics** — country, device, browser and referrer breakdowns from the data already
  captured in `clicks`; add a date-range picker beyond the fixed 7 days.
- **Bulk actions** — CSV import/export, multi-select delete, bulk pause.
- **Link expiry and click caps** — `expires_at` and `max_clicks` columns; return `410` afterwards.
- **Team workspaces** — many users per workspace, role-based access (`owner`, `editor`, `viewer`).
- **Password-protected links** — an interstitial page before the redirect.
- **Supabase Auth** — replace the custom JWT layer with Supabase Auth (email magic links, OAuth),
  which would let RLS policies key off `auth.uid()` directly with no service-role client.
- **Caching** — a Redis (or in-memory LRU) cache in front of the code lookup, since redirects are
  read-heavy and the mapping is small.
- **Refresh tokens / HttpOnly cookies** — short-lived access tokens plus rotation.
- **Observability** — structured request logs, error tracking, uptime monitoring.

---

## 19. References

- React — <https://react.dev>
- Vite — <https://vite.dev/guide/>
- Tailwind CSS — <https://tailwindcss.com/docs>
- React Router — <https://reactrouter.com/en/main>
- Recharts — <https://recharts.org/en-US/api>
- Express — <https://expressjs.com/en/4x/api.html>
- Supabase JavaScript client — <https://supabase.com/docs/reference/javascript/introduction>
- Supabase Row Level Security — <https://supabase.com/docs/guides/database/postgres/row-level-security>
- PostgreSQL functions — <https://www.postgresql.org/docs/current/sql-createfunction.html>
- `jsonwebtoken` — <https://github.com/auth0/node-jsonwebtoken>
- `bcryptjs` — <https://github.com/dcodeIO/bcrypt.js>
- MDN — Clipboard API — <https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API>
- MDN — HTTP 302 Found — <https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/302>
- Node.js test runner — <https://nodejs.org/api/test.html>
- Render docs — <https://render.com/docs>
- Vercel docs — <https://vercel.com/docs>

---

**Author:** Vishnu Vardhan · **Project:** LinkSnip — Capstone Project · **License:** MIT
