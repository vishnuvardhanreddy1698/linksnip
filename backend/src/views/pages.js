const shell = (title, body, accent = '#6366F1') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title} · LinkSnip</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;
       font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;
       background:#0B1120;color:#F9FAFB}
  .card{max-width:520px;width:100%;background:#111827;border:1px solid #1F2937;
        border-radius:20px;padding:40px 32px;text-align:center;
        box-shadow:0 24px 60px rgba(0,0,0,.45)}
  .badge{display:inline-flex;align-items:center;gap:8px;font-weight:600;letter-spacing:-.02em;
         font-size:15px;color:#A5B4FC;margin-bottom:24px}
  .dot{width:10px;height:10px;border-radius:3px;background:${accent}}
  h1{margin:0 0 12px;font-size:44px;line-height:1.05;letter-spacing:-.03em}
  p{margin:0 0 28px;color:#9CA3AF;font-size:16px;line-height:1.6}
  a.btn{display:inline-block;padding:12px 22px;border-radius:12px;background:${accent};
        color:#fff;text-decoration:none;font-weight:600;font-size:15px}
  a.btn:hover{background:#4F46E5}
  code{background:#1F2937;padding:2px 7px;border-radius:6px;font-size:14px}
</style>
</head>
<body>
  <main class="card">
    <div class="badge"><span class="dot"></span>LinkSnip</div>
    ${body}
  </main>
</body>
</html>`

const home = () =>
  (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || '/').replace(/\/+$/, '') || '/'

export function notFoundPage() {
  return shell(
    'Link not found',
    `<h1>404</h1>
     <p>This short link doesn't exist. It may have been deleted, or the code was mistyped.</p>
     <a class="btn" href="${home()}">Create your own link</a>`
  )
}

export function inactivePage() {
  return shell(
    'Link disabled',
    `<h1>Link off</h1>
     <p>The owner of this short link has turned it off, so it no longer redirects.</p>
     <a class="btn" href="${home()}">Go to LinkSnip</a>`,
    '#EF4444'
  )
}

export function serverErrorPage() {
  return shell(
    'Something broke',
    `<h1>500</h1>
     <p>We couldn't resolve this link just now. Please try again in a moment.</p>
     <a class="btn" href="${home()}">Go to LinkSnip</a>`,
    '#EF4444'
  )
}
