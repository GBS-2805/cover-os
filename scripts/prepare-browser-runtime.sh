#!/usr/bin/env bash
# Establish the libraries and fonts Chromium needs for the browser gate.
#
# Why this exists: Chromium aborts in SkFontMgr_FontConfigInterface when
# fontconfig cannot resolve a usable font, and it cannot launch at all without
# its shared-library dependencies. A bare Linux host has nothing in
# /usr/share/fonts, so the browser gate has to supply both.
#
# Idempotent, no root, no system-wide installs:
#   1. libraries: if the runtime libraries are missing, resolve Chromium's
#      dependency closure against private APT lists, download the packages into
#      a private cache, and extract them with `dpkg -x` into the runtime root.
#      No font package is downloaded or extracted: `fontconfig-config` (the one
#      package that drags in DejaVu, Liberation, Croscore, FreeFont, URW, TeX
#      Gyre and Noto) is excluded, and its config is replaced by ours below.
#      The `fontconfig` CLI, `libxfont2` and `libfontenc1` are excluded too:
#      no extracted object declares them NEEDED. `libfontconfig1` is kept
#      because the extracted `libcairo.so.2` declares it NEEDED.
#   2. fonts: fetch two DejaVu TTFs from the pinned `dejavu-fonts-ttf@2.37`
#      npm release and verify their SHA-256. This repo ships only woff2 web
#      fonts, which fontconfig cannot use as system fonts, and Chromium aborts
#      with no system font at all.
#   3. fontconfig: write a config whose only font directory is exactly those two
#      files, with a private cache dir, and drop a stale ~/.cache/fontconfig
#      that would make fontconfig trust fonts that are not there. Pinning the
#      directory is a determinism guarantee, not a mask: nothing else is in it.
#
# When anything is still missing afterwards — no network, no apt-get, or
# LUMEN_BROWSER_BOOTSTRAP=0 — the script exits non-zero and names what is
# missing, so the fault harness reports an invalid browser case instead of a pass.
#
#   bash scripts/prepare-browser-runtime.sh            # prepare (bootstrap if needed)
#   bash scripts/prepare-browser-runtime.sh --bootstrap # force the download path
#   bash scripts/prepare-browser-runtime.sh --check    # validate only, no writes, no network
#   eval "$(bash scripts/prepare-browser-runtime.sh --print-env)"
#
# Environment:
#   LUMEN_CHROMIUM_LIBS          runtime root (default: ~/chromium-libs)
#   LUMEN_BROWSER_RUNTIME_DIR    fontconfig/apt state (default: ~/.cache/lumen-browser-runtime)
#   LUMEN_BROWSER_BOOTSTRAP      set 0 to forbid downloads and require a prepared runtime
set -euo pipefail

STATE="${LUMEN_BROWSER_RUNTIME_DIR:-$HOME/.cache/lumen-browser-runtime}"
LIBS="${LUMEN_CHROMIUM_LIBS:-$HOME/chromium-libs}"
LIBDIR="$LIBS/usr/lib/x86_64-linux-gnu"
FONTS="$LIBS/usr/share/fonts"
FONT_DIR="$FONTS/truetype/dejavu"
CONFD="$LIBS/etc/fonts/conf.d"
BOOTSTRAP="${LUMEN_BROWSER_BOOTSTRAP:-1}"
REQUIRED=(libnspr4.so libnss3.so libatk-1.0.so.0 libcups.so.2 libxkbcommon.so.0 libasound.so.2)

# The only fonts the runtime gets. Verified against the pinned release so a
# changed CDN payload cannot silently change rendering.
FONT_URLS=(
  "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37/ttf"
  "https://unpkg.com/dejavu-fonts-ttf@2.37/ttf"
)
FONT_NAMES=(DejaVuSans.ttf DejaVuSansMono.ttf)
FONT_SUMS=(
  7da195a74c55bef988d0d48f9508bd5d849425c1770dba5d7bfc6ce9ed848954
  b4a6c3e4faab8773f4ff761d56451646409f29abedd68f05d38c2df667d3c582
)

mode="${1:-}"
case "$mode" in
  ""|--check|--print-env|--bootstrap) ;;
  *) echo "unknown option: $mode (use --check, --print-env or --bootstrap)" >&2; exit 2 ;;
esac
[ "$mode" = "--bootstrap" ] && BOOTSTRAP=1

missing_libs() {
  local lib
  for lib in "${REQUIRED[@]}"; do
    [ -e "$LIBDIR/$lib" ] || printf '%s\n' "$lib"
  done
}

font_paths() {
  local i
  for i in "${!FONT_NAMES[@]}"; do
    printf '%s/%s\n' "$FONT_DIR" "${FONT_NAMES[$i]}"
  done
}

fonts_ready() {
  local path
  while IFS= read -r path; do
    [ -f "$path" ] || return 1
  done < <(font_paths)
  return 0
}

fonts_verified() {
  local i path sum
  for i in "${!FONT_NAMES[@]}"; do
    path="$FONT_DIR/${FONT_NAMES[$i]}"
    sum="${FONT_SUMS[$i]}"
    [ -f "$path" ] || return 1
    [ "$(sha256sum "$path" | cut -d' ' -f1)" = "$sum" ] || return 1
  done
  return 0
}

# Packages Chromium needs. libc and the compiler runtime must stay the system's:
# LD_LIBRARY_PATH must never shadow them.
PACKAGES=(
  libnspr4 libnss3
  libatk1.0-0t64 libatk-bridge2.0-0t64 libatspi2.0-0t64
  libcups2t64 libxkbcommon0 libasound2t64
  libcairo2 libpango-1.0-0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2
  libgbm1 libdrm2 libx11-6 libxcb1 libxext6 libxi6 libxtst6
  libglib2.0-0t64 libfontconfig1 libfreetype6 libpixman-1-0 libpng16-16t64
  libexpat1 libdbus-1-3 libxrender1
)
# fontconfig-config depends on seven font packages and only ships config we
# replace; excluding it is why the runtime stays font-package-free.
DENY=" libc6 libc-bin libgcc-s1 libstdc++6 libcrypt1 zlib1g base-files fontconfig-config fontconfig libxfont2 libfontenc1 "

skip_package() {
  local pkg="$1"
  case "$DENY" in *" $pkg "*) return 0 ;; esac
  case "$pkg" in fonts-*|xfonts-*) return 0 ;; esac
  return 1
}

bootstrap_runtime() {
  command -v apt-get >/dev/null 2>&1 || { echo "apt-get is not available" >&2; return 1; }
  command -v apt-cache >/dev/null 2>&1 || { echo "apt-cache is not available" >&2; return 1; }
  command -v dpkg >/dev/null 2>&1 || { echo "dpkg is not available" >&2; return 1; }

  mkdir -p "$STATE/apt/lists/partial" "$STATE/apt/cache/archives/partial" "$STATE/apt/debs"
  local apt=(apt-get
    -o "Dir::State::lists=$STATE/apt/lists"
    -o "Dir::Cache=$STATE/apt/cache"
    -o "Debug::NoLocking=1"
    -o "Acquire::Retries=2")

  if [ -z "$(find "$STATE/apt/lists" -name '*.Packages' -print -quit 2>/dev/null)" ]; then
    if ! "${apt[@]}" update > "$STATE/apt/update.log" 2>&1; then
      tail -3 "$STATE/apt/update.log" >&2
      echo "could not refresh package lists" >&2
      return 1
    fi
  fi

  local closure
  closure="$(apt-cache -o "Dir::State::lists=$STATE/apt/lists" depends --recurse \
      --no-recommends --no-suggests --no-conflicts --no-breaks --no-replaces \
      --no-enhances "${PACKAGES[@]}" 2>/dev/null \
    | grep -E '^[A-Za-z0-9]' | sed 's/:.*//' | sort -u)"
  if [ -z "$closure" ]; then
    echo "could not resolve the Chromium dependency closure" >&2
    return 1
  fi

  rm -rf "$STATE/apt/debs"
  mkdir -p "$STATE/apt/debs"
  local pkg deb skipped=0
  (
    cd "$STATE/apt/debs"
    for pkg in $closure; do
      skip_package "$pkg" && continue
      "${apt[@]}" download "$pkg" >/dev/null 2>&1 || skipped=$((skipped + 1))
    done
    [ "$skipped" -eq 0 ] || echo "bootstrap: $skipped package(s) were unavailable" >&2
  )

  local debs=("$STATE/apt/debs"/*.deb)
  if [ ! -e "${debs[0]}" ]; then
    echo "bootstrap downloaded no packages" >&2
    return 1
  fi
  for deb in "${debs[@]}"; do
    dpkg -x "$deb" "$LIBS" >/dev/null 2>&1 || { echo "could not extract $(basename "$deb")" >&2; return 1; }
  done
  echo "browser runtime: extracted ${#debs[@]} package(s) into $LIBS" >&2
}

ensure_fonts() {
  command -v curl >/dev/null 2>&1 || { echo "curl is required to fetch the pinned fonts" >&2; return 1; }
  command -v sha256sum >/dev/null 2>&1 || { echo "sha256sum is required to verify the pinned fonts" >&2; return 1; }
  mkdir -p "$FONT_DIR"
  local i name sum base url tmp got
  for i in "${!FONT_NAMES[@]}"; do
    name="${FONT_NAMES[$i]}"
    sum="${FONT_SUMS[$i]}"
    if [ -f "$FONT_DIR/$name" ] && [ "$(sha256sum "$FONT_DIR/$name" | cut -d' ' -f1)" = "$sum" ]; then
      continue
    fi
    tmp="$FONT_DIR/$name.part"
    got=""
    for base in "${FONT_URLS[@]}"; do
      url="$base/$name"
      if curl -fsSL --retry 2 --max-time 120 -o "$tmp" "$url" 2>/dev/null; then
        got="$(sha256sum "$tmp" | cut -d' ' -f1)"
        [ "$got" = "$sum" ] && break
        echo "font digest mismatch for $name from $url" >&2
        got=""
      fi
    done
    if [ -z "$got" ]; then
      rm -f "$tmp"
      echo "could not fetch $name from the pinned dejavu-fonts-ttf@2.37 release" >&2
      return 1
    fi
    mv -f "$tmp" "$FONT_DIR/$name"
  done
  echo "browser runtime: pinned DejaVu TTFs verified in $FONT_DIR" >&2
}

if [ "$mode" != "--check" ] && [ "$BOOTSTRAP" = "1" ]; then
  if [ -n "$(missing_libs)" ]; then
    echo "browser runtime: libraries missing in $LIBS, bootstrapping from the distro archive" >&2
    bootstrap_runtime || echo "browser runtime: bootstrap did not complete" >&2
  fi
  if ! fonts_verified; then
    echo "browser runtime: pinned fonts missing or changed, fetching them" >&2
    ensure_fonts || echo "browser runtime: fonts could not be prepared" >&2
  fi
fi

remaining="$(missing_libs | tr '\n' ' ' | sed 's/ *$//')"
if [ -n "$remaining" ]; then
  echo "browser runtime libraries missing in $LIBDIR: $remaining" >&2
  echo "provide network + apt-get for the automatic bootstrap, set LUMEN_CHROMIUM_LIBS to a prepared runtime, or set LUMEN_BROWSER_BOOTSTRAP=0 to fail fast" >&2
  exit 1
fi
if ! fonts_verified; then
  echo "browser runtime fonts missing or not the pinned DejaVu files in $FONT_DIR" >&2
  echo "without a usable system font Chromium aborts in SkFontMgr_FontConfigInterface" >&2
  exit 1
fi

if [ "$mode" = "--check" ]; then
  echo "browser runtime ready: libraries in $LIBDIR, fonts in $FONT_DIR"
  exit 0
fi

mkdir -p "$STATE/fontconfig/cache"
cat > "$STATE/fontconfig/fonts.conf" <<EOF
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
  <description>Lumen browser gate: exactly the pinned DejaVu TTFs, nothing else</description>
  <dir>$FONT_DIR</dir>
  <cachedir>$STATE/fontconfig/cache</cachedir>
  <include ignore_missing="yes">$CONFD</include>
</fontconfig>
EOF

# A foreign or stale cache can make fontconfig trust fonts that are not there.
if [ -d "$HOME/.cache/fontconfig" ] && [ ! -L "$HOME/.cache/fontconfig" ]; then
  rm -rf "$HOME/.cache/fontconfig"
fi

if [ "$mode" = "--print-env" ]; then
  # stdout carries only export lines, so callers can `eval` it safely.
  printf "export LD_LIBRARY_PATH='%s'\n" "$LIBDIR${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  printf "export FONTCONFIG_PATH='%s'\n" "$STATE/fontconfig"
  printf "export FONTCONFIG_FILE='%s'\n" "$STATE/fontconfig/fonts.conf"
  exit 0
fi

echo "browser runtime ready: libraries in $LIBDIR, fonts in $FONT_DIR, config in $STATE/fontconfig"
