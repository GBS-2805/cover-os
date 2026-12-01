#!/usr/bin/env bash
# Build a release-signed, installable Lumen OS APK from the web build.
#
# Requirements (no Gradle needed):
#   - JDK 17 (JAVA_HOME, or $HOME/jdk)
#   - Android SDK platform 34 + build-tools 34.0.0 (ANDROID_HOME, or $HOME/android-sdk)
#
# Usage: bun run apk
#
# The first release build creates android/lumen-release.jks. Keep that file (and
# android/keystore.properties) safe: Android only installs an update signed with
# the same key. The keystore is gitignored and never shipped in the APK.
#
# Overrides: LUMEN_KEYSTORE,
#            LUMEN_KEYSTORE_PASS, LUMEN_KEY_ALIAS, LUMEN_OUT (staging directory)

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK="${ANDROID_HOME:-$HOME/android-sdk}"
JDK="${JAVA_HOME:-$HOME/jdk}"
BUILD_TOOLS="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
APP="$ROOT/android/app/src/main"
BUILD="$ROOT/android/build"
OUT="${LUMEN_OUT:-$ROOT/artifacts}"
VERSION="$(node -p "require(process.argv[1]).versionName" "$ROOT/version.json")"
VERSION_CODE="$(node -p "require(process.argv[1]).versionCode" "$ROOT/version.json")"
KEYSTORE="${LUMEN_KEYSTORE:-$ROOT/android/lumen-release.jks}"
STOREPASS="${LUMEN_KEYSTORE_PASS:-lumenos-release}"
ALIAS="${LUMEN_KEY_ALIAS:-lumen}"

# d8 is a shell wrapper that looks for `java` on PATH.
export PATH="$JDK/bin:$PATH"
export JAVA_HOME="$JDK"

for tool in "$JDK/bin/javac" "$BUILD_TOOLS/aapt2" "$BUILD_TOOLS/d8" "$BUILD_TOOLS/zipalign" "$BUILD_TOOLS/apksigner" "$ANDROID_JAR"; do
  if [ ! -e "$tool" ]; then
    echo "Missing $tool" >&2
    echo "Install JDK 17 and Android SDK 34 (platforms;android-34, build-tools;34.0.0)." >&2
    exit 1
  fi
done

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required for reproducible packaging." >&2
  exit 1
fi

WEB="${LUMEN_WEB_DIST:-$ROOT/dist-native/client}"
if [ ! -f "$WEB/index.html" ]; then
  echo "dist-native is missing — run 'bun run build:native' first." >&2
  exit 1
fi

rm -rf "$BUILD"
mkdir -p "$BUILD/compiled" "$BUILD/classes" "$BUILD/dex" "$OUT" "$APP/assets/www"
rm -rf "$APP/assets/www"
mkdir -p "$APP/assets/www"
cp -R "$WEB/." "$APP/assets/www/"
# The demo app bundle (sample weather/health/wallet/messages) is browser-only.
# The native launcher never imports it, so it is not shipped in the APK.
rm -f "$APP/assets/www/assets/"demo-*.js

echo "› compiling resources"
"$BUILD_TOOLS/aapt2" compile --dir "$APP/res" -o "$BUILD/compiled/res.zip"

echo "› linking manifest and assets"
# Gradle owns the package name (namespace); aapt2 still needs it in the manifest.
sed '0,/<manifest /s//<manifest package="os.lumen.cover" /' "$APP/AndroidManifest.xml" > "$BUILD/AndroidManifest.xml"
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$BUILD/AndroidManifest.xml" \
  -A "$APP/assets" \
  --min-sdk-version 26 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION" \
  "$BUILD/compiled/res.zip"

echo "› compiling Java"
"$JDK/bin/javac" -source 17 -target 17 -Xlint:-options \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD/classes" \
  $(find "$APP/java" -name '*.java')

echo "› dexing"
"$BUILD_TOOLS/d8" --release --lib "$ANDROID_JAR" --min-api 26 --output "$BUILD/dex" \
  $(find "$BUILD/classes" -name '*.class')

(cd "$BUILD/dex" && zip -qj "$BUILD/base.apk" classes.dex)

echo "› normalising for a reproducible package"
python3 "$ROOT/scripts/normalize-apk.py" "$BUILD/base.apk" "$BUILD/normalized.apk"

echo "› aligning and signing"
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD/normalized.apk" "$BUILD/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  echo "› creating release keystore at ${KEYSTORE#"$ROOT"/}"
  "$JDK/bin/keytool" -genkeypair -noprompt \
    -keystore "$KEYSTORE" \
    -storepass "$STOREPASS" -keypass "$STOREPASS" \
    -alias "$ALIAS" -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=Lumen OS, O=Lumen, C=PT" >/dev/null 2>&1
fi

APK="$OUT/LumenOS-$VERSION.apk"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$STOREPASS" \
  --key-pass "pass:$STOREPASS" \
  --ks-key-alias "$ALIAS" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$APK" \
  "$BUILD/aligned.apk"

echo "› verifying"
"$BUILD_TOOLS/apksigner" verify --verbose "$APK"
(cd "$OUT" && sha256sum "LumenOS-$VERSION.apk" > "LumenOS-$VERSION.apk.sha256")

echo "✓ $APK"
ls -lh "$APK"
"$BUILD_TOOLS/aapt2" dump badging "$APK" | grep -E "^(package|sdkVersion|targetSdkVersion|application-label|application-icon|launchable-activity)" | head -6
