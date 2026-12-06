import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

import { createApp } from '../src/app.js'
import { createMemoryClient } from './memory-client.js'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-secret-do-not-use-in-prod'
process.env.BASE_URL = 'http://localhost:5999'
process.env.CLIENT_URL = 'http://localhost:5173'

const db = createMemoryClient()
const app = createApp(db)

let server
let base
let token
let userId
let linkId

async function call(path, { method = 'GET', body, auth } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (auth !== null && (auth || token)) headers.Authorization = `Bearer ${auth || token}`
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch {   }
  return { status: res.status, headers: res.headers, json, text }
}

test.before(async () => {
  server = app.listen(0)
  await once(server, 'listening')
  base = `http://127.0.0.1:${server.address().port}`
})

test.after(() => server.close())

test('GET /api/health is up', async () => {
  const r = await call('/api/health')
  assert.equal(r.status, 200)
  assert.equal(r.json.status, 'ok')
})

test('POST /api/auth/register creates a user and returns a JWT', async () => {
  const r = await call('/api/auth/register', {
    method: 'POST',
    auth: null,
    body: { name: 'Vishnu', email: 'vishnu@example.com', password: 'Sup3rSecret!' },
  })
  assert.equal(r.status, 201)
  assert.ok(r.json.token, 'token returned')
  assert.equal(r.json.user.email, 'vishnu@example.com')
  assert.equal(r.json.user.password_hash, undefined, 'password hash must never be returned')
  token = r.json.token
  userId = r.json.user.id
})

test('POST /api/auth/register rejects a duplicate email with 409', async () => {
  const r = await call('/api/auth/register', {
    method: 'POST',
    auth: null,
    body: { name: 'Copycat', email: 'vishnu@example.com', password: 'Sup3rSecret!' },
  })
  assert.equal(r.status, 409)
})

test('POST /api/auth/register returns 422 with field errors', async () => {
  const r = await call('/api/auth/register', {
    method: 'POST',
    auth: null,
    body: { name: 'x', email: 'not-an-email', password: 'short' },
  })
  assert.equal(r.status, 422)
  assert.ok(r.json.errors.email)
  assert.ok(r.json.errors.password)
})

test('POST /api/auth/login rejects a wrong password', async () => {
  const r = await call('/api/auth/login', {
    method: 'POST',
    auth: null,
    body: { email: 'vishnu@example.com', password: 'wrong-password' },
  })
  assert.equal(r.status, 401)
})

test('POST /api/auth/login accepts the right password', async () => {
  const r = await call('/api/auth/login', {
    method: 'POST',
    auth: null,
    body: { email: 'vishnu@example.com', password: 'Sup3rSecret!' },
  })
  assert.equal(r.status, 200)
  assert.ok(r.json.token)
})

test('GET /api/auth/me needs a token and returns the user with one', async () => {
  const noAuth = await call('/api/auth/me', { auth: null })
  assert.equal(noAuth.status, 401)

  const ok = await call('/api/auth/me')
  assert.equal(ok.status, 200)
  assert.equal(ok.json.user.id, userId)
})

test('POST /api/links auto-generates a 6-char code', async () => {
  const r = await call('/api/links', {
    method: 'POST',
    body: { original_url: 'https://example.com/some/really/long/path?utm=capstone' },
  })
  assert.equal(r.status, 201)
  assert.match(r.json.link.short_code, /^[A-Za-z0-9]{6}$/)
  assert.equal(r.json.link.short_url, `http://localhost:5999/${r.json.link.short_code}`)
  assert.equal(r.json.link.clicks, 0)
  assert.equal(r.json.link.is_active, true)
  linkId = r.json.link.id
})

test('POST /api/links honours a custom short code', async () => {
  const r = await call('/api/links', {
    method: 'POST',
    body: { original_url: 'https://react.dev', short_code: 'react-docs', title: 'React docs' },
  })
  assert.equal(r.status, 201)
  assert.equal(r.json.link.short_code, 'react-docs')
  assert.equal(r.json.link.title, 'React docs')
})

test('POST /api/links returns 409 for a taken custom code', async () => {
  const r = await call('/api/links', {
    method: 'POST',
    body: { original_url: 'https://nodejs.org', short_code: 'react-docs' },
  })
  assert.equal(r.status, 409)
})

test('POST /api/links rejects invalid URLs, bad codes and reserved codes', async () => {
  const badUrl = await call('/api/links', { method: 'POST', body: { original_url: 'javascript:alert(1)' } })
  assert.equal(badUrl.status, 422)

  const badCode = await call('/api/links', { method: 'POST', body: { original_url: 'https://a.com', short_code: 'no spaces' } })
  assert.equal(badCode.status, 422)

  const reserved = await call('/api/links', { method: 'POST', body: { original_url: 'https://a.com', short_code: 'api' } })
  assert.equal(reserved.status, 422)

  const ssrf = await call('/api/links', { method: 'POST', body: { original_url: 'http://169.254.169.254/latest/meta-data' } })
  assert.equal(ssrf.status, 422, 'link-local / metadata addresses must be rejected')
})

test('GET /api/links lists only the caller\'s links, newest first', async () => {
  const r = await call('/api/links')
  assert.equal(r.status, 200)
  assert.equal(r.json.links.length, 2)
  assert.ok(r.json.links[0].short_url.startsWith('http://localhost:5999/'))
})

test('GET /api/links/:id returns a single link', async () => {
  const r = await call(`/api/links/${linkId}`)
  assert.equal(r.status, 200)
  assert.equal(r.json.link.id, linkId)
  assert.equal(r.json.totalClicks, 0)
})

test('PATCH /api/links/:id updates the title and toggles is_active', async () => {
  const titled = await call(`/api/links/${linkId}`, { method: 'PATCH', body: { title: 'Example' } })
  assert.equal(titled.status, 200)
  assert.equal(titled.json.link.title, 'Example')

  const off = await call(`/api/links/${linkId}`, { method: 'PATCH', body: { is_active: false } })
  assert.equal(off.status, 200)
  assert.equal(off.json.link.is_active, false)
})

test('GET /:code serves the "link disabled" page (410) for an inactive link', async () => {
  const { data } = await db.from('links').select('*').eq('id', linkId).maybeSingle()
  const r = await call(`/${data.short_code}`, { auth: null })
  assert.equal(r.status, 410)
  assert.match(r.text, /Link off/)
})

test('GET /:code redirects 302, bumps clicks and logs the click', async () => {
  await call(`/api/links/${linkId}`, { method: 'PATCH', body: { is_active: true } })
  const { data: link } = await db.from('links').select('*').eq('id', linkId).maybeSingle()

  const r = await call(`/${link.short_code}`, { auth: null })
  assert.equal(r.status, 302)
  assert.equal(r.headers.get('location'), 'https://example.com/some/really/long/path?utm=capstone')

  const { data: after } = await db.from('links').select('*').eq('id', linkId).maybeSingle()
  assert.equal(after.clicks, 1, 'counter incremented')

  const { data: clickRows } = await db.from('clicks').select('*').eq('link_id', linkId)
  assert.equal(clickRows.length, 1, 'click row inserted')
  assert.equal(clickRows[0].link_id, linkId)
  assert.match(clickRows[0].ip_hash, /^[a-f0-9]{64}$/, 'IP stored as a sha-256 hash')
})

test('GET /api/links/:id/stats reports totals and 7 daily buckets', async () => {
  const r = await call(`/api/links/${linkId}/stats`)
  assert.equal(r.status, 200)
  assert.equal(r.json.totalClicks, 1)
  assert.equal(r.json.days.length, 7)
  assert.equal(r.json.last7Days, 1)
  const today = new Date().toISOString().slice(0, 10)
  const bucket = r.json.days.find((d) => d.date === today)
  assert.equal(bucket.clicks, 1)
  assert.ok(r.json.link.short_url.endsWith(r.json.link.short_code))
})

test('GET /:code returns the 404 page for an unknown code', async () => {
  const r = await call('/doesnotexist', { auth: null })
  assert.equal(r.status, 404)
  assert.match(r.text, /Link not found/)
})

test('another user cannot read, patch or delete someone else\'s link', async () => {
  const other = await call('/api/auth/register', {
    method: 'POST',
    auth: null,
    body: { name: 'Other', email: 'other@example.com', password: 'An0therPass!' },
  })
  assert.equal(other.status, 201)
  const otherToken = other.json.token

  assert.equal((await call(`/api/links/${linkId}`, { auth: otherToken })).status, 404)
  assert.equal((await call(`/api/links/${linkId}`, { method: 'PATCH', auth: otherToken, body: { title: 'hijack' } })).status, 404)
  assert.equal((await call(`/api/links/${linkId}`, { method: 'DELETE', auth: otherToken })).status, 404)
  assert.equal((await call(`/api/links/${linkId}/stats`, { auth: otherToken })).status, 404)
})

test('DELETE /api/links/:id removes the link', async () => {
  const r = await call(`/api/links/${linkId}`, { method: 'DELETE' })
  assert.equal(r.status, 200)
  assert.equal(r.json.ok, true)
  assert.equal((await call(`/api/links/${linkId}`)).status, 404)
})

test('protected routes reject a garbage token', async () => {
  const r = await call('/api/links', { auth: 'not-a-real-jwt' })
  assert.equal(r.status, 401)
})

test('POST /api/auth/logout revokes the token', async () => {
  const fresh = await call('/api/auth/login', {
    method: 'POST',
    auth: null,
    body: { email: 'vishnu@example.com', password: 'Sup3rSecret!' },
  })
  assert.equal(fresh.status, 200)
  const doomed = fresh.json.token

  assert.equal((await call('/api/auth/me', { auth: doomed })).status, 200, 'valid before logout')
  assert.equal((await call('/api/auth/logout', { method: 'POST', auth: doomed })).status, 200)
  assert.equal((await call('/api/auth/me', { auth: doomed })).status, 401, 'rejected after logout')
})

test('POST /api/auth/forgot-password never reveals whether an email exists', async () => {
  const unknown = await call('/api/auth/forgot-password', {
    method: 'POST',
    auth: null,
    body: { email: 'nobody@example.com' },
  })
  assert.equal(unknown.status, 200)
  assert.equal(unknown.json.message, 'If that email is registered, a reset link has been sent.')
  assert.equal(unknown.json.dev_reset_url, undefined, 'no token leaked for an unknown email')
})

test('POST /api/auth/forgot-password issues a single-use reset token', async () => {
  const res = await call('/api/auth/forgot-password', {
    method: 'POST',
    auth: null,
    body: { email: 'vishnu@example.com' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.json.message, 'If that email is registered, a reset link has been sent.')
  assert.ok(res.json.dev_reset_url, 'non-production returns the link for testing')

  const token = new URL(res.json.dev_reset_url).searchParams.get('token')
  assert.match(token, /^[a-f0-9]{64}$/)

  const weak = await call('/api/auth/reset-password', {
    method: 'POST',
    auth: null,
    body: { token, password: 'short' },
  })
  assert.equal(weak.status, 422, 'password length is enforced')

  const reset = await call('/api/auth/reset-password', {
    method: 'POST',
    auth: null,
    body: { token, password: 'Br4ndNewPass!' },
  })
  assert.equal(reset.status, 200)
  assert.equal(reset.json.message, 'Password updated successfully.')

  const reuse = await call('/api/auth/reset-password', {
    method: 'POST',
    auth: null,
    body: { token, password: 'AnotherPass123!' },
  })
  assert.equal(reuse.status, 400, 'token cannot be used twice')

  const oldPassword = await call('/api/auth/login', {
    method: 'POST',
    auth: null,
    body: { email: 'vishnu@example.com', password: 'Sup3rSecret!' },
  })
  assert.equal(oldPassword.status, 401, 'the old password stops working')

  const newPassword = await call('/api/auth/login', {
    method: 'POST',
    auth: null,
    body: { email: 'vishnu@example.com', password: 'Br4ndNewPass!' },
  })
  assert.equal(newPassword.status, 200, 'the new password works')
  assert.ok(newPassword.json.token)
})

test('POST /api/auth/reset-password rejects a bad token', async () => {
  const res = await call('/api/auth/reset-password', {
    method: 'POST',
    auth: null,
    body: { token: 'f'.repeat(64), password: 'WhateverPass123!' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.json.error, 'Reset link is invalid or has expired.')
})

test('POST /api/auth/forgot-password validates the email', async () => {
  const res = await call('/api/auth/forgot-password', {
    method: 'POST',
    auth: null,
    body: { email: 'not-an-email' },
  })
  assert.equal(res.status, 422)
  assert.ok(res.json.errors.email)
})
