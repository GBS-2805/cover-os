#!/usr/bin/env bun
/**
 * Native JVM gate: the porter's Android tests, run the same way `release.sh`
 * runs them, and the same minimum test count enforced.
 *
 *   bun run verify:jvm
 */
import { readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..')
const JAVA_HOME = process.env.JAVA_HOME || join(homedir(), 'jdk')
const ANDROID_HOME = process.env.ANDROID_HOME || join(homedir(), 'android-sdk')
const MINIMUM_TESTS = 27

const result = spawnSync('./gradlew', [':app:testDebugUnitTest', '--no-daemon'], {
  cwd: join(ROOT, 'android'),
  env: {
    ...process.env,
    JAVA_HOME,
    ANDROID_HOME,
    ANDROID_SDK_ROOT: process.env.ANDROID_SDK_ROOT || ANDROID_HOME,
    PATH: `${join(JAVA_HOME, 'bin')}:${process.env.PATH ?? ''}`,
  },
  stdio: 'inherit',
})

if (result.status !== 0) {
  console.error(`native JVM tests failed (exit ${result.status ?? result.signal})`)
  process.exit(result.status ?? 1)
}

const resultsDir = join(ROOT, 'android/app/build/test-results/testDebugUnitTest')
let cases = 0
try {
  for (const file of readdirSync(resultsDir).filter((name) => name.endsWith('.xml'))) {
    const xml = readFileSync(join(resultsDir, file), 'utf8')
    cases += (xml.match(/<testcase /g) ?? []).length
  }
} catch {
  cases = 0
}

if (cases < MINIMUM_TESTS) {
  console.error(`expected at least ${MINIMUM_TESTS} native JVM tests, found ${cases}`)
  process.exit(1)
}
console.log(`OK: ${cases} native JVM tests passed (AppWidgetHost lifecycle + surface resolution + WebView boundary)`)
