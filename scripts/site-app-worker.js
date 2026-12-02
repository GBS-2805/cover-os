/**
 * Published Lumen site: the app is served at /, the build handoff and its
 * release files remain under /handoff/ and /artifacts/.
 *
 * Sites provides the static assets binding. The fallback makes every app path
 * resolve to index.html while exact files such as /handoff/ still win.
 */
const DEFAULT_FRAME_ANCESTORS = "'self' https://freebuff.com https://*.freebuff.com"
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  /* The host injects Cloudflare Web Analytics into every page it serves, and blocking its beacon
     was the live site's only console error. Analytics is switched on the platform side, so the
     policy names the two exact origins the beacon needs — its script and the RUM endpoint it
     posts to — and nothing else. */
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-src 'none'",
  "manifest-src 'self'",
  "worker-src 'none'",
].join('; ')

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}

function withSecurityHeaders(response, request, env) {
  const headers = new Headers(response.headers)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value)
  const frameAncestors = env.FRAME_ANCESTORS?.trim() || DEFAULT_FRAME_ANCESTORS
  headers.set('content-security-policy', `${CONTENT_SECURITY_POLICY}; frame-ancestors ${frameAncestors}`)
  if (new URL(request.url).protocol === 'https:') {
    headers.set('strict-transport-security', 'max-age=31536000')
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // Keep both spellings of the handoff URL working.
    if (url.pathname === '/handoff') {
      return Response.redirect(new URL('/handoff/', url).toString(), 308)
    }

    let response = await env.ASSETS.fetch(request)
    const wantsHtml = (request.headers.get('accept') || '').includes('text/html')
    if (response.status === 404 && request.method === 'GET' && wantsHtml) {
      response = await env.ASSETS.fetch(new Request(new URL('/index.html', url), request))
    }

    return withSecurityHeaders(response, request, env)
  },
}
