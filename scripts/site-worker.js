/**
 * Static handoff site: everything is prebuilt under site/, including the
 * signed APK, release manifest, evidence report and README.
 *
 * The handoff is a static document with inline styles, local evidence images
 * and a data-URI favicon. It has no scripts, forms, fonts, media or network
 * calls, so the policy can deny everything except those two resource types.
 * Framing is restricted to the site itself and Freebuff's own web origins, the
 * same allowlist Freebuff serves on its own pages. Override FRAME_ANCESTORS in
 * the Sites environment if those origins change (and update site.publish.json
 * so the publication gate checks the deployed policy).
 */
const DEFAULT_FRAME_ANCESTORS = "'self' https://freebuff.com https://*.freebuff.com"
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "img-src 'self' data:",
  "style-src 'unsafe-inline'",
  "script-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-src 'none'",
  "manifest-src 'none'",
  "worker-src 'none'",
].join('; ')

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}

export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request)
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
  },
}
