#!/usr/bin/env bash
# Prove that every release gate blocks the canonical entry point.
#
# For each gate: inject one genuine fault into that gate's input, run
# `bun run release`, and require:
#   1. the wrapper exits non-zero (never swallowed or transformed), and
#   2. the output names the failed gate, and
#   3. artifacts/, site/, README.md and handoff/index.html are byte- and
#      mtime-identical afterwards (the release stages its build, so a blocked
#      gate publishes nothing).
# The fault is then restored and verified byte-for-byte.
#
# Usage:
#   bash scripts/verify-release-gates.sh                 # every release gate
#   bash scripts/verify-release-gates.sh docs-metadata   # selected gates
#   LUMEN_FAULT_BROWSER=1 bash scripts/verify-release-gates.sh browser-harness
#
# The browser case prepares its own runtime: the harness runs
# scripts/prepare-browser-runtime.sh, which exports the Chromium library and
# fontconfig paths and points fontconfig at the fonts beside the browser binary.
# It also requires evidence that the browser suite reached its checks: a non-zero
# exit and the gate's error line are not enough when Chromium never launched.
# With the runtime libraries genuinely absent the script names them, the launch
# fails, and the case is reported as invalid rather than as a catch.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
OUT="$ROOT/artifacts"
WORK="$(mktemp -d)"
PASS=0
FAILED=()
declare -a TOUCHED=()
CASE_ENV=()
CASE_ARGS=()

cleanup() {
  restore_all
  rm -rf "$WORK"
}
trap cleanup EXIT
# A killed run must not leave fault files behind: restore on the usual signals
# too, because the EXIT trap alone never fires on SIGTERM/SIGINT.
trap 'cleanup; exit 130' INT
trap 'cleanup; exit 143' TERM
trap 'cleanup; exit 129' HUP

backup_file() {
  local rel="$1" key
  key="${rel//\//__}"
  [ -f "$WORK/bk/$key" ] && return 0
  mkdir -p "$WORK/bk"
  cp -p "$ROOT/$rel" "$WORK/bk/$key"
  TOUCHED+=("$rel")
}

restore_all() {
  local rel key bad=0
  for rel in ${TOUCHED[@]+"${TOUCHED[@]}"}; do
    key="${rel//\//__}"
    cp -p "$WORK/bk/$key" "$ROOT/$rel"
    cmp -s "$WORK/bk/$key" "$ROOT/$rel" || bad=1
  done
  TOUCHED=()
  return $bad
}

# Content + mtime + size of everything a release may publish. Evidence is
# excluded: the browser harness writes its report by design.
snapshot() {
  {
    find "$OUT" -type f ! -path '*/evidence/*' ! -name '*.log' -printf '%P\n' | sort | while read -r f; do
      printf 'artifact %s %s %s\n' "$f" "$(stat -c '%Y %s' "$OUT/$f")" "$(sha256sum "$OUT/$f" | cut -d' ' -f1)"
    done
    for rel in README.md handoff/index.html; do
      printf 'doc %s %s %s\n' "$rel" "$(stat -c '%Y %s' "$ROOT/$rel")" "$(sha256sum "$ROOT/$rel" | cut -d' ' -f1)"
    done
    if [ -d "$ROOT/site" ]; then
      find "$ROOT/site" -type f -printf '%P\n' | sort | while read -r f; do
        printf 'site %s %s\n' "$f" "$(sha256sum "$ROOT/site/$f" | cut -d' ' -f1)"
      done
    fi
  } > "$1"
}

version() {
  node -p "require(process.argv[1]).versionName" "$ROOT/version.json"
}

run_case() {
  local name="$1" expect="$2" repro="$3" prepare="$4"
  local log="$WORK/$name.log"
  local before="$WORK/$name.before" after="$WORK/$name.after"
  rm -f "$after"

  CASE_ENV=()
  CASE_ARGS=()
  snapshot "$before"
  if ! "$prepare"; then
    FAILED+=("$name")
    printf '\n› gate: %s\n  ✗ the fault could not be prepared, so the case proves nothing\n' "$name"
    return
  fi

  printf '\n› gate: %s\n' "$name"
  env LUMEN_SKIP_REPRO="$repro" ${CASE_ENV[@]+"${CASE_ENV[@]}"} \
    bun run release ${CASE_ARGS[@]+"${CASE_ARGS[@]}"} > "$log" 2>&1
  local code=$?

  # A case can require more than "release failed and named the gate": when a
  # gate runs a suite of its own, `evidence_<name>` must prove the suite got as
  # far as its checks. A gate that only died on the way in is not a catch.
  local ev="evidence_${name//-/_}"
  local has_evidence=0 have_evidence=0 evidence=""
  if declare -F "$ev" > /dev/null; then
    has_evidence=1
    evidence="$("$ev" "$log")" && have_evidence=1
  fi

  local outcome=""
  if ! restore_all; then
    outcome="fault file did not restore byte-for-byte"
  elif [ "$code" -eq 0 ]; then
    outcome="release exited 0 — the gate did not block"
  elif ! grep -qF -- "$expect" "$log"; then
    outcome="exit $code but output never said: $expect"
  elif [ "$has_evidence" -eq 1 ] && [ "$have_evidence" -eq 0 ]; then
    outcome="exit $code with \"$expect\", but the gate never reached its checks — invalid case, not a catch"
  else
    snapshot "$after"
    if ! diff -q "$before" "$after" > /dev/null; then
      outcome="gate blocked, but artifacts/docs changed:"
    fi
  fi

  if [ -n "$outcome" ]; then
    FAILED+=("$name")
    printf '  ✗ %s\n    exit=%s\n' "$outcome" "$code"
    if [ -f "$after" ] && ! diff -q "$before" "$after" > /dev/null 2>&1; then
      diff "$before" "$after" | sed 's/^/    /' | head -20
    fi
    tail -14 "$log" | sed 's/^/    /'
  else
    PASS=$((PASS + 1))
    if [ "$has_evidence" -eq 1 ]; then
      printf '  ✓ exit=%s, "%s", evidence: %s, artifacts/site/docs untouched\n' "$code" "$expect" "$evidence"
    else
      printf '  ✓ exit=%s, "%s", artifacts/site/docs untouched\n' "$code" "$expect"
    fi
  fi
}

# ── Residue guard ──────────────────────────────────────────────────────────
# A run killed mid-case can leave an injected fault in the tree. Starting on top
# of one is worse than stopping: the case backs up the fault and "restores" it,
# so the fault survives every later run (this is how a missing HOME category
# once poisoned six cases). Refuse to start until the tree is clean.
residue_marker() {
  local rel="$1" needle="$2"
  [ -f "$rel" ] || return 0
  grep -qF -- "$needle" "$rel" 2>/dev/null && printf '%s still contains: %s\n' "$rel" "$needle"
  return 0
}

leftovers=()
while IFS= read -r line; do
  [ -n "$line" ] && leftovers+=("$line")
done < <(
  residue_marker src/os/types.ts 'gateFault'
  residue_marker src/os/lib/smartlauncher.ts 'parsed <= 2 ? 2 : 4'
  residue_marker README.md 'ghostField'
  residue_marker android/app/src/main/java/os/lumen/cover/SurfaceResolver.java 'if (COVER.equals(surface)) return "unfolded";'
  residue_marker src/os/defaults.ts "accent: '#000000'"
  residue_marker src/os/screens/DrawerScreen.tsx 'suggest-card-gate-fault'
  residue_marker src/os/OsRoot.tsx 'gate fault: release gate fault injection'
  residue_marker src/os/apps/SettingsApp.tsx 'Gate faulted widgets'
  residue_marker src/os/apps/LayoutApp.tsx 'Gate faulted widgets'
  residue_marker src/os/store.tsx 'Gate faulted widgets'
  residue_marker src/os/contracts/design.ts 'maxTypeSizes: 0'
  residue_marker src/os/contracts/platform.ts "fallback: ''"
  residue_marker scripts/normalize-apk.py 'gate-fault-'
  residue_marker scripts/build-handoff-site.py '"0" * 64'
  residue_marker scripts/build-handoff-site.py 'gate-fault-site-budget.bin'
)
[ "$(grep -c "id: 'art.cover'" src/os/capabilities.ts 2>/dev/null || true)" = "1" ] \
  || leftovers+=("src/os/capabilities.ts does not have exactly one art.cover row")
[ "$(grep -c 'android.intent.category.HOME' android/app/src/main/AndroidManifest.xml 2>/dev/null || true)" = "1" ] \
  || leftovers+=("android/app/src/main/AndroidManifest.xml does not have exactly one HOME category")
zero_digest="$(printf '0%.0s' $(seq 1 64))"
grep -qF -- "$zero_digest" handoff/index.html 2>/dev/null \
  && leftovers+=("handoff/index.html carries a zeroed digest")

if [ "${#leftovers[@]}" -gt 0 ]; then
  printf 'refusing to run: the tree still carries a fault from an earlier run:\n' >&2
  printf '  \u2717 %s\n' "${leftovers[@]}" >&2
  printf 'restore them (git checkout -- <path>) and rerun.\n' >&2
  exit 1
fi

# ── Faults ──────────────────────────────────────────────────────────────────

case_typecheck() {
  backup_file src/os/types.ts
  printf '\nconst gateFault: number = "not a number"\n' >> "$ROOT/src/os/types.ts"
}
expect_typecheck='error TS'

case_capability_coverage() {
  backup_file src/os/capabilities.ts
  python3 - "$ROOT/src/os/capabilities.ts" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
start = text.rindex("  { id: 'art.cover',")
end = text.index("\n", start) + 1
row = text[start:end]
# A duplicated capability row still typechecks but breaks the coverage contract.
open(path, "w").write(text[:end] + row + text[end:])
PY
}
expect_capability_coverage='duplicate capability: art.cover'

case_design_contract() {
  backup_file src/os/contracts/design.ts
  python3 - "$ROOT/src/os/contracts/design.ts" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
old = "  maxTypeSizes: 2,"
assert old in text
open(path, "w").write(text.replace(old, "  maxTypeSizes: 0,", 1))
PY
}
expect_design_contract='cover constraint maxTypeSizes is invalid'

case_platform_contract() {
  # Feature rows live in src/os/contracts/platform.ts. Remove a real row's
  # fallback: the gate must reject a feature that declares none.
  backup_file src/os/contracts/platform.ts
  python3 - "$ROOT/src/os/contracts/platform.ts" <<'ROW'
import sys
path = sys.argv[1]
text = open(path).read()
old = "fallback: 'inline style values'"
assert text.count(old) == 1, "fallback declaration not found"
open(path, "w").write(text.replace(old, "fallback: ''", 1))
ROW
}
expect_platform_contract='is missing a probe or fallback'

case_import_fixture() {
  backup_file src/os/lib/smartlauncher.ts
  python3 - "$ROOT/src/os/lib/smartlauncher.ts" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
old = "const mapped = parsed <= 2 ? 2 : 3"
assert old in text, "grid mapping not found"
# 4 is a valid grid type but not what the fixture asserts.
open(path, "w").write(text.replace(old, "const mapped = parsed <= 2 ? 2 : 4", 1))
PY
}
expect_import_fixture='AssertionError'

case_surface_diagnostics_docs() {
  backup_file README.md
  python3 - "$ROOT/README.md" <<'PY'
import sys
path = sys.argv[1]
lines = open(path).read().splitlines(keepends=True)
heading = next(i for i, line in enumerate(lines) if line.startswith("### Surface diagnostics fields"))
sep = next(i for i in range(heading, len(lines)) if lines[i].startswith("| ---"))
lines.insert(sep + 1, "| `ghostField` | string | injected by the gate harness |\n")
open(path, "w").write("".join(lines))
PY
}
expect_surface_diagnostics_docs='documented but absent from the payload'

case_native_jvm_tests() {
  backup_file android/app/src/main/java/os/lumen/cover/SurfaceResolver.java
  python3 - "$ROOT/android/app/src/main/java/os/lumen/cover/SurfaceResolver.java" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
pairs = [
    ('if (COVER.equals(surface)) return "folded";', 'if (COVER.equals(surface)) return "unfolded";'),
    ('if (MAIN.equals(surface)) return "unfolded";', 'if (MAIN.equals(surface)) return "folded";'),
]
for old, new in pairs:
    assert old in text, old
    text = text.replace(old, new, 1)
open(path, "w").write(text)
PY
}
expect_native_jvm_tests='native JVM tests failed'

case_browser_harness() {
  backup_file src/os/defaults.ts
  python3 - "$ROOT/src/os/defaults.ts" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
old = "    accent: '#62F3C3',"
assert old in text, "terminal preset accent not found"
# A preset that stops applying its documented accent still typechecks and still
# builds; only the browser suite's own "preset applies its accent" check can
# catch it, roughly twenty checks in, so this case cannot pass unless that
# suite really ran its checks.
open(path, "w").write(text.replace(old, "    accent: '#000000',", 1))
PY
  CASE_ARGS=(-- --with-browser)
}
expect_browser_harness='browser harness failed'

# The gate's error line alone does not prove the suite ran: a host without
# Chromium's libraries also fails the gate. Require the suite's own summary of
# a failing check after a non-zero number of passed checks.
evidence_browser_harness() {
  local log="$1" summary
  summary="$(grep -oE 'FAILED after [1-9][0-9]* checks: CHECK FAILED: .*' "$log" | tail -1)"
  [ -n "$summary" ] || return 1
  printf '%s' "$summary"
}

case_manifest_home() {
  backup_file android/app/src/main/AndroidManifest.xml
  python3 - "$ROOT/android/app/src/main/AndroidManifest.xml" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
needle = '                <category android:name="android.intent.category.HOME" />\n'
assert needle in text
open(path, "w").write(text.replace(needle, "", 1))
PY
}
expect_manifest_home='expected exactly one HOME filter'

case_signature() {
  CASE_ENV=(LUMEN_SIGNER_SHA256=0000000000000000000000000000000000000000000000000000000000000000)
}
expect_signature='signer key changed'

case_bundle_parity() {
  rm -rf "$WORK/webdist"
  # A fresh checkout (and a CI runner) carries no build output. This case needs a
  # real native bundle to diverge from, so build one the same way release does
  # instead of assuming a previous build left dist-native behind.
  if [ ! -f "$ROOT/dist-native/client/index.html" ]; then
    if ! bun run build:native > "$WORK/bundle-parity-build.log" 2>&1; then
      printf 'could not build the native bundle this case faults:\n' >&2
      tail -20 "$WORK/bundle-parity-build.log" >&2
      return 1
    fi
  fi
  cp -a "$ROOT/dist-native/client" "$WORK/webdist"
  printf '\n// gate fault: packaged bundle differs from dist-native\n' >> "$WORK"/webdist/assets/index-*.js
  CASE_ENV=(LUMEN_WEB_DIST="$WORK/webdist")
}
expect_bundle_parity='APK JavaScript does not match dist-native'

case_strings() {
  local rel
  for rel in src/os/apps/SettingsApp.tsx src/os/apps/LayoutApp.tsx src/os/store.tsx; do
    backup_file "$rel"
    python3 - "$ROOT/$rel" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
assert "Real Android widgets" in text
open(path, "w").write(text.replace("Real Android widgets", "Gate faulted widgets"))
PY
  done
}
expect_strings='missing UI string'

case_reproducible_build() {
  backup_file scripts/normalize-apk.py
  python3 - "$ROOT/scripts/normalize-apk.py" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
old = "                zout.writestr(zi, data, **kwargs)\n"
assert old in text
# A per-build extra entry guarantees the two builds differ.
new = old + '            zout.writestr("gate-fault-%d" % __import__("random").randrange(10 ** 9), b"")\n'
open(path, "w").write(text.replace(old, new, 1))
PY
}
expect_reproducible_build='rebuild is not byte-identical'

case_docs_metadata() {
  backup_file handoff/index.html
  python3 - "$ROOT/handoff/index.html" "$ROOT/artifacts/LumenOS-$(version).release.json" <<'PY'
import json, sys
path, record = sys.argv[1], sys.argv[2]
sha = json.load(open(record))["sha256"]
text = open(path).read()
assert sha in text, "handoff does not contain the current digest"
open(path, "w").write(text.replace(sha, "0" * 64, 1))
PY
}
expect_docs_metadata='docs metadata drift'

case_handoff_bundle() {
  backup_file scripts/build-handoff-site.py
  python3 - "$ROOT/scripts/build-handoff-site.py" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
old = "hashlib.sha256(apk_path.read_bytes()).hexdigest()"
assert old in text
open(path, "w").write(text.replace(old, '"0" * 64', 1))
PY
}
expect_handoff_bundle='handoff bundle APK digest'

case_site_budget() {
  backup_file scripts/build-handoff-site.py
  python3 - "$ROOT/scripts/build-handoff-site.py" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
old = '    total = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())'
assert old in text
fault = '    (out / "gate-fault-site-budget.bin").write_bytes(b"0" * (2 * 1024 * 1024))\n'
open(path, "w").write(text.replace(old, fault + old, 1))
PY
}
expect_site_budget='site asset budget exceeded'

# ── Gate registry ───────────────────────────────────────────────────────────

gate_repro() {
  local gate="${1//_/-}"
  case "$gate" in
    reproducible-build|docs-metadata|handoff-bundle) echo "0" ;;
    *) echo "1" ;;
  esac
}

declare -a ORDER=(
  typecheck capability_coverage design_contract platform_contract
  import_fixture surface_diagnostics_docs native_jvm_tests
  browser_harness manifest_home signature bundle_parity strings
  reproducible_build docs_metadata handoff_bundle site_budget
)

wanted=("$@")
if [ "${#wanted[@]}" -eq 0 ]; then
  wanted=("${ORDER[@]}")
fi
if [ "${wanted[0]}" = "--list" ]; then
  printf '%s\n' "${ORDER[@]}" | tr '_' '-'
  exit 0
fi

printf 'Fault-injecting %d release gate(s) through `bun run release`\n' "${#wanted[@]}"
for name in "${wanted[@]}"; do
  prepare="case_${name//-/_}"
  expect="expect_${name//-/_}"
  if ! declare -F "$prepare" > /dev/null; then
    printf '\n› gate: %s\n  ✗ unknown gate (see --list)\n' "$name"
    FAILED+=("$name")
    continue
  fi
  run_case "$name" "${!expect}" "$(gate_repro "$name")" "$prepare"
done

printf '\n────────────────────────────────────────\n'
if [ "${#FAILED[@]}" -eq 0 ]; then
  printf 'RESULT: %d/%d gates blocked the release; nothing was published.\n' "$PASS" "${#wanted[@]}"
  exit 0
fi
printf 'RESULT: %d passed, %d failed: %s\n' "$PASS" "${#FAILED[@]}" "${FAILED[*]}"
exit 1
