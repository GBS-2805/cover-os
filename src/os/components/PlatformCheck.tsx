import { Check, Clipboard, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'

import { buildPlatformReport, PLATFORM_FEATURES } from '../contracts/platform'
import { layoutDocumentStatus } from '../layout/status'
import { useOS } from '../store'

async function copyText(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(area)
    return copied
  } catch {
    return false
  }
}

/** Runs the platform probes in this WebView — release build included — and
 *  exports a report the optional device gate can validate. */
export function PlatformCheck() {
  const { surface, sys, nativeMode, toast } = useOS()
  const [run, setRun] = useState(0)
  const [copied, setCopied] = useState(false)
  const report = useMemo(
    () => buildPlatformReport({ deviceName: sys.deviceName, androidVersion: sys.androidVersion, native: nativeMode }),
    [run, nativeMode, sys.deviceName, sys.androidVersion],
  )
  const supported = PLATFORM_FEATURES.filter((feature) => report.features[feature.id]?.supported).length
  const fallbacks = PLATFORM_FEATURES.length - supported

  /* The layout document rides the shared store and composes through the L1
     renderer. Diagnostics is the one place a user can see whether it persisted,
     so a broken document is visible and read for the surface this panel is on,
     never for the other display's document. */
  const layout = useMemo(() => layoutDocumentStatus(surface), [run, surface])

  const rerun = () => {
    setCopied(false)
    setRun((value) => value + 1)
  }

  const copy = async () => {
    const ok = await copyText(JSON.stringify(report, null, 2))
    setCopied(ok)
    toast(ok ? 'Platform report copied' : 'Could not copy the platform report')
  }

  return (
    <div className="platform-check" data-platform-check>
      <div className="platform-summary">
        <div>
          <p className="platform-title">
            {fallbacks === 0 ? `All ${PLATFORM_FEATURES.length} features supported` : `${supported}/${PLATFORM_FEATURES.length} supported · ${fallbacks} fallback${fallbacks === 1 ? '' : 's'}`}
          </p>
          <p className="platform-sub">
            {report.device} · {report.webview}
          </p>
          <p className="platform-sub" data-layout-document data-layout-nodes={layout.nodes}>
            {layout.line}
          </p>
        </div>
        <div className="platform-actions">
          <button type="button" className="secondary-button" onClick={rerun}>
            <RefreshCw size={17} /> Re-run
          </button>
          <button type="button" className="primary-button" onClick={copy}>
            {copied ? <Check size={17} /> : <Clipboard size={17} />} {copied ? 'Copied' : 'Copy JSON'}
          </button>
        </div>
      </div>

      <ul className="platform-features">
        {PLATFORM_FEATURES.map((feature) => {
          const isSupported = Boolean(report.features[feature.id]?.supported)
          return (
            <li key={feature.id} data-platform-feature={feature.id} data-supported={isSupported ? 'yes' : 'no'}>
              <span className="platform-feature-name">{feature.label}</span>
              <span className="platform-feature-fallback">{isSupported ? 'Handled by this WebView' : `Fallback: ${feature.fallback}`}</span>
              <span className={`settings-tag ${isSupported ? 'is-ok' : 'is-warn'}`}>{isSupported ? 'Supported' : 'Fallback'}</span>
            </li>
          )
        })}
      </ul>

      <details className="platform-json">
        <summary>Report JSON</summary>
        <pre data-platform-report>{JSON.stringify(report, null, 2)}</pre>
      </details>
      <p className="settings-hint">
        This runs in the WebView that is drawing Lumen, so it reflects the installed build’s engine. Copy the JSON into
        <code> artifacts/platform-report.json </code> to validate it with the optional device gate; the debug-build probe is no longer required for that.
      </p>
    </div>
  )
}
