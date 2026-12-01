#!/usr/bin/env bun
/**
 * Gate: every art feature has a declared fallback, and a target-WebView report
 * can be validated. A desktop browser is not device proof.
 *
 * Default run validates the static contract and reports that the device report
 * is still pending. `--require-device` is the release gate: it fails without a
 * real `artifacts/platform-report.json` from a Flip 7 (or same-build device).
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { FEATURES } from './platform-features.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const reportPath = resolve(ROOT, 'artifacts/platform-report.json')
const requireDevice = process.argv.includes('--require-device')
const errors = []

for (const feature of FEATURES) {
  if (typeof feature.detect !== 'function' || !feature.fallback) errors.push(`${feature.id} is missing a probe or fallback`)
}

let report = null
if (existsSync(reportPath)) {
  try {
    report = JSON.parse(readFileSync(reportPath, 'utf8'))
  } catch (error) {
    errors.push(`platform report is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
} else if (requireDevice) {
  errors.push(`missing ${reportPath}; run the probe on a Flip 7 or same-build device`)
}

if (report) {
  if (!report.device || !report.webview || !report.capturedAt) errors.push('platform report needs device, webview and capturedAt')
  if (!report.features || typeof report.features !== 'object') {
    errors.push('platform report needs a features object')
  } else {
    for (const feature of FEATURES) {
      const result = report.features[feature.id]
      if (!result) {
        errors.push(`platform report is missing ${feature.id}`)
        continue
      }
      if (typeof result.supported !== 'boolean') errors.push(`${feature.id} supported must be boolean`)
      if (result.supported === false && !feature.fallback) errors.push(`${feature.id} is unsupported without a fallback`)
    }
  }
}

if (errors.length) {
  console.error('platform contract failed:')
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}

if (report) {
  console.log(`OK: ${FEATURES.length} platform features on ${report.device} (${report.webview})`)
} else {
  console.log(`OK: ${FEATURES.length} platform feature contracts; device report pending`)
  console.log('    run on a Flip 7 and write artifacts/platform-report.json before release')
}
