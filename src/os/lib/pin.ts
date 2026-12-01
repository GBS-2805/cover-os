/** A PIN is never stored in plain text. The salt and digest live with the
 * surface settings in Lumen's private WebView storage; Android still owns
 * device-level encryption and the system lock screen.
 *
 * The digest is PBKDF2-SHA-256, not a bare hash. A 4–8 digit PIN is only
 * 10^4–10^8 candidates, so a fast digest is brute-forced instantly from a
 * copied settings blob. The stored string records the KDF and its work factor,
 * which is also how digests written by older builds are recognised and
 * rejected (the user is asked once for the PIN again). */

const encoder = new TextEncoder()

/** OWASP's current floor for PBKDF2-HMAC-SHA-256. */
export const PIN_ITERATIONS = 600_000
const PIN_KDF = `pbkdf2-sha256$${PIN_ITERATIONS}$`

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

export const PIN_PATTERN = /^\d{4,8}$/

export async function derivePin(pin: string, salt: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) throw new Error('Secure hashing is unavailable')
  const key = await subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(`lumen:${salt}`), iterations: PIN_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  )
  return `${PIN_KDF}${toHex(new Uint8Array(bits))}`
}

export async function makePin(pin: string): Promise<{ hash: string; salt: string }> {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  const salt = toHex(bytes)
  return { salt, hash: await derivePin(pin, salt) }
}

export async function verifyPin(pin: string, salt: string, hash: string): Promise<boolean> {
  const candidate = await derivePin(pin, salt)
  // Compare every character so the check does not return early on a mismatch.
  let difference = candidate.length ^ hash.length
  for (let index = 0; index < Math.max(candidate.length, hash.length); index += 1) {
    difference |= (candidate.charCodeAt(index) || 0) ^ (hash.charCodeAt(index) || 0)
  }
  return difference === 0
}
