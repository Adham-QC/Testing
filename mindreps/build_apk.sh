#!/usr/bin/env bash
# Builds the MindReps Android app without Gradle.
#
# The app is the web app in this folder (index.html, css/, js/) wrapped in a
# WebView. This script copies those files into the APK's assets, compiles the
# small Java wrapper and signs the result.
#
# Usage:
#   ./build_apk.sh            debug build   -> releases/mindreps-debug.apk
#   ./build_apk.sh release    release build -> releases/mindreps-release.apk
#
# The two builds contain the same app. They differ only in the signing key:
# the debug build uses the key committed in android/debug.keystore, the release
# build uses a private key that is NOT in the repository. Point to it with
#   MINDREPS_KEYSTORE        path to the keystore (PKCS12 or JKS)
#   MINDREPS_KEYSTORE_PASS   its password
#   MINDREPS_KEY_ALIAS       key alias (default: mindreps)
# Android only installs an update over an app signed with the same key, so
# keep that keystore and its password somewhere safe.
#
# Tools (Ubuntu/Debian):
#   sudo apt-get install aapt android-sdk-build-tools apksigner zipalign \
#        dalvik-exchange android-sdk-platform-23 default-jdk-headless zip
set -euo pipefail

MODE=${1:-debug}
case "$MODE" in
  debug|release) ;;
  *) echo "usage: $0 [debug|release]" >&2; exit 2 ;;
esac

SDK=${ANDROID_SDK:-/usr/lib/android-sdk}
ANDROID_JAR="$SDK/platforms/android-23/android.jar"
AAPT2=${AAPT2:-$(command -v aapt2 || echo "$SDK/build-tools/debian/aapt2")}
DX=${DX:-$(command -v dalvik-exchange || echo "$SDK/build-tools/debian/dx")}
APKSIGNER=${APKSIGNER:-$(command -v apksigner)}
ZIPALIGN=${ZIPALIGN:-$(command -v zipalign)}

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/android"
OUT="$HERE/build_output"
PKG_DIR=com/mindreps/app
# One fixed debug key, kept in the repository on purpose: every debug build is
# signed the same way, so a new debug APK installs over the old one and progress
# is kept. It protects nothing else. Do not reuse it for anything.
DEBUG_KEYSTORE="$SRC/debug.keystore"
APK_NAME=mindreps-$MODE.apk

if [ "$MODE" = release ]; then
  : "${MINDREPS_KEYSTORE:?set MINDREPS_KEYSTORE to the private release keystore}"
  : "${MINDREPS_KEYSTORE_PASS:?set MINDREPS_KEYSTORE_PASS to its password}"
  [ -f "$MINDREPS_KEYSTORE" ] || { echo "no keystore at $MINDREPS_KEYSTORE" >&2; exit 1; }
  if [ -f "$DEBUG_KEYSTORE" ] && cmp -s "$MINDREPS_KEYSTORE" "$DEBUG_KEYSTORE"; then
    echo "that is the public debug key: a release needs a private one" >&2; exit 1
  fi
  export MINDREPS_KEYSTORE_PASS
fi

echo "=== MindReps APK build ($MODE) ==="
rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/assets"

echo "[1/7] Collecting the web app"
cp "$HERE/index.html" "$OUT/assets/"
cp -r "$HERE/css" "$HERE/js" "$OUT/assets/"
[ -f "$HERE/THIRD-PARTY.md" ] && cp "$HERE/THIRD-PARTY.md" "$OUT/assets/"
find "$OUT/assets" -name '.*' -delete

echo "[2/7] Compiling resources"
"$AAPT2" compile --dir "$SRC/res" -o "$OUT/res.zip"

echo "[3/7] Linking resources"
"$AAPT2" link "$OUT/res.zip" \
  --manifest "$SRC/AndroidManifest.xml" \
  -I "$ANDROID_JAR" \
  --java "$OUT/gen" \
  -A "$OUT/assets" \
  -o "$OUT/base.apk"

echo "[4/7] Compiling Java"
javac -nowarn -source 8 -target 8 -Xlint:-options \
  -cp "$ANDROID_JAR" -d "$OUT/classes" \
  "$OUT/gen/$PKG_DIR/R.java" "$SRC/java/$PKG_DIR/MainActivity.java"

echo "[5/7] Converting to dex"
"$DX" --dex --output="$OUT/classes.dex" "$OUT/classes/"

echo "[6/7] Packaging"
cp "$OUT/base.apk" "$OUT/unaligned.apk"
(cd "$OUT" && zip -q -j -0 -X unaligned.apk classes.dex)
"$ZIPALIGN" -f 4 "$OUT/unaligned.apk" "$OUT/aligned.apk"

echo "[7/7] Signing ($MODE key)"
cp "$OUT/aligned.apk" "$OUT/$APK_NAME"
if [ "$MODE" = release ]; then
  # the password is read from the environment, so it never shows in a process list
  "$APKSIGNER" sign --ks "$MINDREPS_KEYSTORE" \
    --ks-pass env:MINDREPS_KEYSTORE_PASS --key-pass env:MINDREPS_KEYSTORE_PASS \
    --ks-key-alias "${MINDREPS_KEY_ALIAS:-mindreps}" "$OUT/$APK_NAME"
else
  if [ ! -f "$DEBUG_KEYSTORE" ]; then
    keytool -genkeypair -keystore "$DEBUG_KEYSTORE" -storetype PKCS12 -alias mindreps \
      -keyalg RSA -keysize 2048 -validity 36500 \
      -storepass android -keypass android \
      -dname "CN=MindReps Debug, O=MindReps, C=XX" >/dev/null 2>&1
    echo "  created a new debug key at $DEBUG_KEYSTORE"
  fi
  "$APKSIGNER" sign --ks "$DEBUG_KEYSTORE" --ks-pass pass:android --key-pass pass:android \
    --ks-key-alias mindreps "$OUT/$APK_NAME"
fi
"$APKSIGNER" verify "$OUT/$APK_NAME"

mkdir -p "$HERE/../releases"
cp "$OUT/$APK_NAME" "$HERE/../releases/$APK_NAME"
echo
echo "Done: releases/$APK_NAME ($(du -h "$OUT/$APK_NAME" | cut -f1))"
echo "Copy it to your phone and open it, or: adb install -r releases/$APK_NAME"
