#!/usr/bin/env bun
/**
 * Native Compose gate: `android-native` builds a debug APK and its Robolectric
 * suite passes, on the toolchain that tree needs — JDK 21 and Android SDK 36.1 —
 * so a break in the imported app fails the pipeline instead of sitting in the
 * tree until someone opens it.
 *
 *   bun run verify:android-native
 *
 * Shaped like scripts/verify-jvm.mjs: build and test in one Gradle run, then
 * enforce a minimum test count so a suite that silently stops collecting tests
 * cannot pass. Two named tests are required on top of the count: they pin the
 * automatic cover/main switching this tree exists to carry.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..')
const PROJECT = join(ROOT, 'android-native')
const PLATFORM = 'android-36.1'
const BUILD_TOOLS = '36.0.0'
const MINIMUM_TESTS = 12
const MINIMUM_APK_BYTES = 5_000_000
const REQUIRED_TESTS = [
  /Z Flip 7 cover resolution 1048x948 renders full-screen CoverScreen/,
  /DisplayScreenConfiguration class inspects smallestScreenWidthDp for Cover vs Main profiles/,
]

const fail = (message) => {
  console.error(message)
  process.exit(1)
}

function javaMajor(javaHome) {
  if (!javaHome || !existsSync(join(javaHome, 'bin', 'java'))) return null
  const result = spawnSync(join(javaHome, 'bin', 'java'), ['-version'], { encoding: 'utf8' })
  const output = `${result.stderr ?? ''}${result.stdout ?? ''}`
  const match = output.match(/version "(\d+)(?:\.(\d+))?/)
  if (!match) return null
  return Number(match[1]) === 1 ? Number(match[2]) : Number(match[1])
}

/* JDK 21, not whatever JAVA_HOME happens to hold: this host and the CI tier job
   both default to 17 for `android/`, and Gradle under 17 dies inside Robolectric
   with a version wall far from the actual cause. */
const JAVA_CANDIDATES = [
  process.env.ANDROID_NATIVE_JAVA_HOME,
  process.env.JAVA_HOME,
  process.env.JAVA_HOME_21_X64,
  join(homedir(), 'jdk21'),
  '/usr/lib/jvm/temurin-21-jdk-amd64',
  '/usr/lib/jvm/java-21-openjdk-amd64',
].filter(Boolean)

let javaHome = null
const rejected = []
for (const candidate of [...new Set(JAVA_CANDIDATES)]) {
  const major = javaMajor(candidate)
  if (major !== null && major >= 21) {
    javaHome = candidate
    break
  }
  if (major !== null) rejected.push(`${candidate} (Java ${major})`)
}
if (!javaHome) {
  fail(
    [
      'android-native needs JDK 21: compileSdk 36.1 and the Robolectric suite (@Config(sdk = [36])) refuse to run on 17.',
      `checked: ${JAVA_CANDIDATES.join(', ')}`,
      rejected.length ? `found but too old: ${rejected.join(', ')}` : '',
      'set ANDROID_NATIVE_JAVA_HOME to a JDK 21, or install one at $HOME/jdk21.',
    ]
      .filter(Boolean)
      .join('\n'),
  )
}

const androidHome = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(homedir(), 'android-sdk')
const platformJar = join(androidHome, 'platforms', PLATFORM, 'android.jar')
const buildToolsDir = join(androidHome, 'build-tools', BUILD_TOOLS)
if (!existsSync(platformJar) || !existsSync(buildToolsDir)) {
  fail(
    [
      `android-native needs Android SDK ${PLATFORM} and build-tools ${BUILD_TOOLS} under ${androidHome}.`,
      `missing: ${[existsSync(platformJar) ? null : platformJar, existsSync(buildToolsDir) ? null : buildToolsDir].filter(Boolean).join(', ')}`,
      `install them with: sdkmanager "platforms;${PLATFORM}" "build-tools;${BUILD_TOOLS}"`,
    ].join('\n'),
  )
}

/* The export signs its debug build from android-native/debug.keystore, which is
   gitignored, so a fresh checkout and every CI run has to mint it first. */
const keystore = join(PROJECT, 'debug.keystore')
if (!existsSync(keystore)) {
  mkdirSync(PROJECT, { recursive: true })
  const generated = spawnSync(
    join(javaHome, 'bin', 'keytool'),
    [
      '-genkeypair',
      '-keystore', keystore,
      '-storepass', 'android',
      '-keypass', 'android',
      '-alias', 'androiddebugkey',
      '-keyalg', 'RSA',
      '-keysize', '2048',
      '-validity', '10000',
      '-dname', 'CN=Android Debug,O=Android,C=US',
    ],
    { encoding: 'utf8' },
  )
  if (generated.status !== 0 || !existsSync(keystore)) {
    fail(`could not generate ${keystore} with ${javaHome}/bin/keytool:\n${generated.stderr ?? generated.error ?? ''}`)
  }
  console.log(`generated ${keystore.replace(`${ROOT}/`, '')} (gitignored, debug signing only)`)
}

const result = spawnSync('./gradlew', [':app:assembleDebug', ':app:testDebugUnitTest', '--no-daemon', '--console=plain'], {
  cwd: PROJECT,
  env: {
    ...process.env,
    JAVA_HOME: javaHome,
    ANDROID_HOME: androidHome,
    ANDROID_SDK_ROOT: process.env.ANDROID_SDK_ROOT || androidHome,
    PATH: `${join(javaHome, 'bin')}:${process.env.PATH ?? ''}`,
  },
  stdio: 'inherit',
})

if (result.status !== 0) {
  fail(`android-native build or tests failed (exit ${result.status ?? result.signal})`)
}

const apk = join(PROJECT, 'app/build/outputs/apk/debug/app-debug.apk')
if (!existsSync(apk)) fail(`no debug APK at ${apk.replace(`${ROOT}/`, '')}`)
const apkBytes = statSync(apk).size
if (apkBytes < MINIMUM_APK_BYTES) {
  fail(`debug APK is ${(apkBytes / 1e6).toFixed(1)} MB, under the ${(MINIMUM_APK_BYTES / 1e6).toFixed(0)} MB floor — the build produced an empty shell`)
}

const resultsDir = join(PROJECT, 'app/build/test-results/testDebugUnitTest')
const testNames = []
try {
  for (const file of readdirSync(resultsDir).filter((name) => name.endsWith('.xml'))) {
    const xml = readFileSync(join(resultsDir, file), 'utf8')
    for (const match of xml.matchAll(/<testcase\s+name="([^"]*)"/g)) testNames.push(match[1])
  }
} catch {
  /* reported by the count check below */
}

if (testNames.length < MINIMUM_TESTS) {
  fail(`expected at least ${MINIMUM_TESTS} android-native tests, found ${testNames.length}`)
}
const missing = REQUIRED_TESTS.filter((pattern) => !testNames.some((name) => pattern.test(name)))
if (missing.length) {
  fail(`android-native lost the tests that pin automatic screen switching:\n${missing.map((pattern) => `  ${pattern}`).join('\n')}`)
}

console.log(
  `OK: android-native built app-debug.apk (${(apkBytes / 1e6).toFixed(1)} MB) and passed ${testNames.length} tests on Java ${javaMajor(javaHome)} with SDK ${PLATFORM} (cover/main auto-switch pinned)`,
)
