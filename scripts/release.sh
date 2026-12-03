#!/usr/bin/env bash
# Canonical release: one signed APK, gated and audited.
#
#   bun run release                    # gates + build + audit + one APK
#   bun run release -- --with-browser  # also run the Playwright harness
#
# Stops at the first failed gate. The build and every audit happen in a
# staging directory, so a failed gate never overwrites artifacts/, README.md,
# handoff/index.html or site/. Only Publish moves the verified files into place.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

WITH_BROWSER=0
WITH_DEVICE=0
for arg in "$@"; do
  case "$arg" in
    --with-browser) WITH_BROWSER=1 ;;
    --with-device) WITH_DEVICE=1 ;;
    --help|-h) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

SDK="${ANDROID_HOME:-$HOME/android-sdk}"
JDK="${JAVA_HOME:-$HOME/jdk}"
BT="$SDK/build-tools/34.0.0"
AAPT="$BT/aapt"
APKSIGNER="$BT/apksigner"
OUT="$ROOT/artifacts"
VERSION="$(node -p "require(process.argv[1]).versionName" "$ROOT/version.json")"
VERSION_CODE="$(node -p "require(process.argv[1]).versionCode" "$ROOT/version.json")"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
EXPECTED_SIGNER="${LUMEN_SIGNER_SHA256:-a5da18d3b013127b4ee91c452baabf3effd740933ef2d1adebf395b2720509b8}"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
STAGE="$TMP/out"
export LUMEN_OUT="$STAGE"
APK="$STAGE/LumenOS-$VERSION.apk"

fail() { printf '\nRELEASE BLOCKED: %s\n' "$*" >&2; exit 1; }
step() { printf '\n› %s\n' "$*"; }
ok() { printf '  ✓ %s\n' "$*"; }

# Gradle's console output drops the assertion text, so print each failing test's
# message: a red gate must name the fields that drifted.
report_test_failures() {
  python3 - "$ROOT/android/app/build/test-results/testDebugUnitTest" >&2 <<'PY'
import glob, sys, xml.etree.ElementTree as ET
for path in sorted(glob.glob(sys.argv[1] + "/TEST-*.xml")):
    try:
        root = ET.parse(path).getroot()
    except Exception:
        continue
    for case in root.iter("testcase"):
        for failure in case.findall("failure"):
            message = (failure.get("message") or "failed").strip().splitlines()[0]
            print("  \u2717 %s.%s: %s" % (case.get("classname", "?"), case.get("name", "?"), message))
PY
}

[ -n "$VERSION" ] && [ -n "$VERSION_CODE" ] || fail "could not read versionName/versionCode from version.json"
for tool in "$JDK/bin/javac" "$AAPT" "$APKSIGNER" "$BT/aapt2" "$BT/d8" "$BT/zipalign"; do
  [ -e "$tool" ] || fail "missing $tool (set JAVA_HOME / ANDROID_HOME)"
done
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$PATH"

step "Sync: mockup version"
ok "$(node scripts/sync-mockup-version.mjs)"

step "Gate: TypeScript project"
bun run typecheck
ok "typecheck clean"

step "Gate: Phase 0 capability coverage"
bun run verify:capabilities
ok "capability registry covers every area"

step "Gate: Phase 0 design contract"
bun run verify:design
ok "design rules, recipes and cover constraints complete"

step "Gate: Phase 1 theme contract"
bun run verify:theme
ok "theme defaults, migration, per-scope store, cascade and write-through"

step "Gate: Phase 0 platform contract"
if [ "$WITH_DEVICE" -eq 1 ] || [ "${LUMEN_REQUIRE_DEVICE:-0}" = "1" ] || [ -f "$ROOT/artifacts/platform-report.json" ]; then
  bun run verify:platform:device
  ok "platform report validated"
else
  bun run verify:platform
  ok "static platform contracts; device report pending"
fi

step "Gate: Smart Launcher import fixture"
bun run verify:import
ok "import mapping and fail-safe behaviour"

step "Gate: surface diagnostics documented vs emitted"
chmod +x "$ROOT/android/gradlew"
if ! (cd "$ROOT/android" && ./gradlew :app:testDebugUnitTest --no-daemon \
        --tests 'os.lumen.cover.SurfaceDiagnosticsContractTest') > "$TMP/surface-docs.log" 2>&1; then
  report_test_failures
  tail -40 "$TMP/surface-docs.log" >&2
  fail "surface diagnostics gate failed: Gradle could not run the test or the README table drifted (see above)"
fi
ok "README field table matches the emitted diagnostics JSON"

step "Gate: native AppWidgetHost lifecycle"
if ! (cd "$ROOT/android" && ./gradlew :app:testDebugUnitTest --no-daemon) > "$TMP/widget-tests.log" 2>&1; then
  report_test_failures
  tail -50 "$TMP/widget-tests.log" >&2
  fail "native JVM tests failed"
fi
widget_tests="$(grep -h -o '<testcase ' android/app/build/test-results/testDebugUnitTest/TEST-*.xml 2>/dev/null | wc -l | tr -d ' ')"
[ "$widget_tests" -ge 27 ] || fail "expected at least 27 native JVM tests (AppWidgetHost lifecycle + surface resolution + WebView boundary), found $widget_tests"
ok "$widget_tests native JVM tests passed (AppWidgetHost lifecycle + surface resolution + WebView boundary)"

if [ "$WITH_BROWSER" -eq 1 ]; then
  step "Gate: browser harness"
  if ! bun run verify:browser > "$TMP/browser.log" 2>&1; then
    tail -30 "$TMP/browser.log" >&2
    fail "browser harness failed"
  fi
  ok "$(grep -oE '[0-9]+ checks passed' "$TMP/browser.log" | tail -1)"
fi

step "Build: native bundle"
bun run build:native
ok "dist-native built"

step "Build: canonical signed APK (staged)"
if ! bash scripts/build-apk.sh > "$TMP/build.log" 2>&1; then
  tail -20 "$TMP/build.log" >&2
  fail "build-apk.sh failed"
fi
[ -f "$APK" ] || fail "build did not produce $APK"
ok "$(basename "$APK") in staging"

step "Clean: no duplicate builds for $VERSION"
for dup in "$OUT/LumenOS-$VERSION-gradle.apk" "$OUT/LumenOS-$VERSION-gradle.apk.sha256"; do
  if [ -e "$dup" ]; then
    rm -f "$dup"
    ok "removed $(basename "$dup")"
  fi
done

step "Audit: HOME activity, version and permissions"
"$AAPT" dump xmltree "$APK" AndroidManifest.xml > "$TMP/manifest.txt"
"$AAPT" dump badging "$APK" > "$TMP/badging.txt"
"$AAPT" dump permissions "$APK" > "$TMP/perms.txt"

grep -q 'MainScreenActivity' "$TMP/manifest.txt" || fail "MainScreenActivity missing from the manifest"
ok "MainScreenActivity declared"
grep -q 'Lumen Home' "$TMP/manifest.txt" || fail "home activity label missing"
ok "home activity labelled Lumen Home"
home_filters="$(grep -c 'android.intent.category.HOME' "$TMP/manifest.txt" || true)"
[ "$home_filters" -eq 1 ] || fail "expected exactly one HOME filter, found $home_filters"
ok "exactly one HOME activity"
grep -q 'android.intent.category.LAUNCHER' "$TMP/manifest.txt" || fail "cover app lost its LAUNCHER entry"
ok "cover app still launchable"
grep -q "versionName='$VERSION'" "$TMP/badging.txt" || fail "APK versionName does not match $VERSION"
ok "versionName $VERSION ($VERSION_CODE)"
grep -q 'READ_EXTERNAL_STORAGE' "$TMP/perms.txt" || fail "wallpaper read permission missing"
grep -q 'BLUETOOTH_CONNECT' "$TMP/perms.txt" || fail "Bluetooth permission missing"
grep -q 'BIND_APPWIDGET' "$TMP/perms.txt" || fail "AppWidgetHost bind permission missing"
ok "expected permissions present, including BIND_APPWIDGET"
dex_hits="$(unzip -p "$APK" 'classes*.dex' | strings | grep -c 'MainScreenActivity' || true)"
[ "$dex_hits" -ge 1 ] || fail "MainScreenActivity class missing from dex"
widget_hits="$(unzip -p "$APK" 'classes*.dex' | strings | grep -c 'LumenWidgetHost' || true)"
[ "$widget_hits" -ge 1 ] || fail "LumenWidgetHost class missing from dex"
ok "home activity and AppWidgetHost compiled into dex"

step "Audit: signature"
if ! "$APKSIGNER" verify --print-certs "$APK" > "$TMP/certs.txt" 2>&1; then
  fail "APK signature does not verify"
fi
grep -q 'CN=Lumen OS, O=Lumen, C=PT' "$TMP/certs.txt" || fail "unexpected signer DN"
signer="$(sed -n 's/^Signer #1 certificate SHA-256 digest: //p' "$TMP/certs.txt" | head -1)"
[ "$signer" = "$EXPECTED_SIGNER" ] || fail "signer key changed: $signer (set LUMEN_SIGNER_SHA256 only for an intentional rotation)"
ok "signed by $signer"

step "Audit: packaged UI"
bundle_count="$(find dist-native/client/assets -maxdepth 1 -name 'index-*.js' | wc -l)"
[ "$bundle_count" -eq 1 ] || fail "expected one dist-native bundle, found $bundle_count"
built_hash="$(sha256sum dist-native/client/assets/index-*.js | cut -d' ' -f1)"
apk_hash="$(unzip -p "$APK" 'assets/www/assets/index-*.js' | sha256sum | cut -d' ' -f1)"
[ "$built_hash" = "$apk_hash" ] || fail "APK JavaScript does not match dist-native"
ok "packaged JS matches dist-native ($apk_hash)"
if unzip -l "$APK" | grep -qE 'assets/www/assets/demo-.*\.js'; then
  fail "demo bundle shipped in the APK"
fi
ok "no demo bundle in the APK"
for needle in "Inner screen" "Import from Smart Launcher" "Use current wallpaper" "Add folder to cover" "Real Android widgets" "Driving signal" "Display panel size reported by the platform" "data-studio" "Complete home screens" "Use this look"; do
  unzip -p "$APK" 'assets/www/assets/index-*.js' | grep -F "$needle" >/dev/null || fail "missing UI string: $needle"
done
ok "surface, import, wallpaper, folder and native-widget strings present"

REPRO=0
if [ "${LUMEN_SKIP_REPRO:-0}" = "1" ]; then
  ok "byte-identical rebuild skipped (LUMEN_SKIP_REPRO=1)"
else
  step "Gate: byte-identical rebuild"
  first="$(sha256sum "$APK" | cut -d' ' -f1)"
  if ! bash scripts/build-apk.sh > "$TMP/rebuild.log" 2>&1; then
    tail -20 "$TMP/rebuild.log" >&2
    fail "rebuild failed"
  fi
  second="$(sha256sum "$APK" | cut -d' ' -f1)"
  [ "$first" = "$second" ] || fail "rebuild is not byte-identical: $first != $second"
  REPRO=1
  ok "two consecutive builds are byte-identical ($first)"
fi

GATES='"typecheck", "capability-coverage", "design-contract", "theme-contract", "platform-contract", "import-fixture", "surface-diagnostics-docs", "native-jvm-tests", "manifest-home", "signature", "bundle-parity", "strings"'
if [ "$REPRO" -eq 1 ]; then
  GATES="$GATES, \"reproducible-build\""
fi
GATES="$GATES, \"docs-metadata\", \"handoff-bundle\", \"site-budget\""

step "Finalise"
size="$(stat -c%s "$APK")"
sha="$(sha256sum "$APK" | cut -d' ' -f1)"
stamp="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
cat > "$TMP/release.json" <<JSON
{
  "name": "LumenOS-$VERSION.apk",
  "version": "$VERSION",
  "versionCode": "$VERSION_CODE",
  "bytes": $size,
  "sha256": "$sha",
  "signerDn": "CN=Lumen OS, O=Lumen, C=PT",
  "signerSha256": "$signer",
  "homeActivity": "os.lumen.cover.MainScreenActivity",
  "bundledJsSha256": "$apk_hash",
  "builtAt": "$stamp",
  "gates": [$GATES]
}
JSON

step "Gate: docs metadata"
if ! node scripts/verify-docs-metadata.mjs --release "$TMP/release.json" > "$TMP/docs.log" 2>&1; then
  cat "$TMP/docs.log" >&2
  fail "README/handoff metadata drifted from this build (update the version, size, digest, signer or gate list, then rerun)"
fi
ok "$(cat "$TMP/docs.log")"

step "Gate: handoff bundle"
if ! python3 scripts/build-handoff-site.py --release "$TMP/release.json" --apk "$APK" --out "$TMP/site" > "$TMP/handoff.log" 2>&1; then
  tail -20 "$TMP/handoff.log" >&2
  fail "the handoff bundle does not match the canonical release"
fi
if ! node scripts/verify-docs-metadata.mjs --release "$TMP/site/artifacts/LumenOS-$VERSION.release.json" \
      --readme "$TMP/site/README.md" --handoff "$TMP/site/handoff/index.html" > "$TMP/handoff-docs.log" 2>&1; then
  cat "$TMP/handoff-docs.log" >&2
  fail "the handoff bundle's copied docs drifted from the release record"
fi
ok "$(head -1 "$TMP/handoff.log")"

step "Gate: site asset budget"
if ! node scripts/verify-site-budget.mjs "$TMP/site" > "$TMP/site-budget.log" 2>&1; then
  cat "$TMP/site-budget.log" >&2
  fail "site/ exceeds the hosting asset budget"
fi
ok "$(cat "$TMP/site-budget.log")"

step "Publish"
current_apks="$(find "$OUT" -maxdepth 1 -name "LumenOS-$VERSION*.apk" | wc -l)"
[ "$current_apks" -le 1 ] || fail "expected at most one existing $VERSION APK, found $current_apks"
mv -f "$APK" "$OUT/LumenOS-$VERSION.apk"
if [ -f "$APK.idsig" ]; then
  mv -f "$APK.idsig" "$OUT/LumenOS-$VERSION.apk.idsig"
fi
(cd "$OUT" && sha256sum "LumenOS-$VERSION.apk" > "LumenOS-$VERSION.apk.sha256")
published_apks="$(find "$OUT" -maxdepth 1 -name "LumenOS-$VERSION*.apk" | wc -l)"
[ "$published_apks" -eq 1 ] || fail "expected exactly one published $VERSION APK, found $published_apks"
mv -f "$TMP/release.json" "$OUT/LumenOS-$VERSION.release.json"
rm -rf "$ROOT/site"
mv "$TMP/site" "$ROOT/site"
ok "exactly one $VERSION APK in artifacts/"
ok "published APK, .sha256, .release.json and the site/ handoff bundle"

printf '\nAPK:     %s\nSIZE:    %s bytes\nSHA-256: %s\nVERSION: %s (%s)\nSIGNER:  %s\nHANDOFF: %s\n' \
  "$OUT/LumenOS-$VERSION.apk" "$size" "$sha" "$VERSION" "$VERSION_CODE" "$signer" "$ROOT/site/handoff/index.html"
