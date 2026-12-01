/**
 * The platform contract, shared by the in-app check, the device probe and the
 * release gate. Every feature names the fallback the UI uses when the WebView
 * cannot support it, so a "no" is a known branch rather than a surprise.
 */
export interface PlatformFeature {
  id: string
  label: string
  fallback: string
  /** Runs inside the target WebView. Keep it self-contained: the device probe
   *  serialises this function and evaluates it over the DevTools protocol. */
  detect: () => boolean
}

export const PLATFORM_FEATURES: readonly PlatformFeature[] = [
  { id: 'css-variables', label: 'CSS custom properties', fallback: 'inline style values', detect: () => CSS.supports('--x', '1') },
  { id: 'variable-fonts', label: 'Variable font axes', fallback: 'static font weights', detect: () => CSS.supports('font-variation-settings', '"wght" 500') },
  { id: 'opentype', label: 'OpenType features', fallback: 'default shaping', detect: () => CSS.supports('font-feature-settings', '"kern"') },
  { id: 'background-clip-text', label: 'Text fill and clipping', fallback: 'solid text colour', detect: () => CSS.supports('background-clip', 'text') },
  { id: 'mix-blend-mode', label: 'Blend modes', fallback: 'normal compositing', detect: () => CSS.supports('mix-blend-mode', 'multiply') },
  { id: 'backdrop-filter', label: 'Backdrop blur', fallback: 'solid or translucent fill', detect: () => CSS.supports('backdrop-filter', 'blur(8px)') },
  { id: 'mask-image', label: 'Image masks', fallback: 'rectangular crop', detect: () => CSS.supports('mask-image', 'linear-gradient(black, transparent)') },
  { id: 'container-queries', label: 'Container queries', fallback: 'viewport and ResizeObserver breakpoints', detect: () => CSS.supports('container-type', 'inline-size') },
  { id: 'resize-observer', label: 'ResizeObserver', fallback: 'window resize listener', detect: () => typeof ResizeObserver === 'function' },
  { id: 'web-animations', label: 'Web Animations API', fallback: 'CSS transitions', detect: () => typeof Element.prototype.animate === 'function' },
  { id: 'indexeddb', label: 'IndexedDB', fallback: 'no asset persistence', detect: () => typeof indexedDB === 'object' },
  { id: 'intl-zones', label: 'IANA time zones', fallback: 'fixed offset clock', detect: () => Boolean(Intl.DateTimeFormat().resolvedOptions().timeZone) },
] as const

export interface PlatformReport {
  device: string
  webview: string
  serial: string
  capturedAt: string
  features: Record<string, { supported: boolean }>
}

export function detectPlatformFeatures(): Record<string, boolean> {
  const results: Record<string, boolean> = {}
  for (const feature of PLATFORM_FEATURES) {
    try {
      results[feature.id] = Boolean(feature.detect())
    } catch {
      results[feature.id] = false
    }
  }
  return results
}

/** Builds the same shape `scripts/probe-device-platform.mjs` writes, so an
 *  exported in-app report can be validated by `verify:platform` unchanged. */
export function buildPlatformReport(info: {
  deviceName?: string | null
  androidVersion?: string | null
  native?: boolean
} = {}): PlatformReport {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const modelFromUa = /Android[^;]*;\s*([^;)]+?)(?:\s+Build|\))/.exec(ua)?.[1]?.trim()
  const androidFromUa = /Android\s+([\d.]+)/.exec(ua)?.[1]
  const chromeVersion = /Chrome\/([\d.]+)/.exec(ua)?.[1]
  const deviceName = info.deviceName?.trim() || modelFromUa || 'Unknown device'
  const android = info.androidVersion?.trim() || androidFromUa || 'unknown'
  const results = detectPlatformFeatures()

  return {
    device: info.native ? `${deviceName} (Android ${android})` : `Browser preview (${deviceName === 'Unknown device' ? 'Chromium' : deviceName})`,
    webview: chromeVersion ? `${info.native ? 'Android WebView' : 'Chromium'} ${chromeVersion}` : ua || 'unknown',
    serial: 'in-app',
    capturedAt: new Date().toISOString(),
    features: Object.fromEntries(PLATFORM_FEATURES.map((feature) => [feature.id, { supported: results[feature.id] }])),
  }
}
