#!/usr/bin/env bash
set -e

# Manual APK build — no Gradle needed
# Tools: aapt2, javac (Java 21), dx (dalvik-exchange), apksigner, zipalign

ANDROID_JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
AAPT2=/usr/lib/android-sdk/build-tools/29.0.3/aapt2
DX=/usr/lib/android-sdk/build-tools/debian/dx
APKSIGNER=/usr/bin/apksigner
ZIPALIGN=/usr/bin/zipalign

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SRC_ROOT="$SCRIPT_DIR/android/app/src/main"
BUILD_DIR="$SCRIPT_DIR/build_output"

echo "=== Catch the Potato APK builder ==="
echo "Build dir: $BUILD_DIR"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/compiled_res"
mkdir -p "$BUILD_DIR/gen"
mkdir -p "$BUILD_DIR/classes"

# ── Step 1: Compile resources ─────────────────────────────────────────────────
echo ""
echo "[1/6] Compiling resources with aapt2..."
$AAPT2 compile \
  --dir "$SRC_ROOT/res" \
  -o "$BUILD_DIR/compiled_res.zip"

# ── Step 2: Link resources + generate R.java ──────────────────────────────────
echo "[2/6] Linking resources and generating R.java..."
$AAPT2 link \
  "$BUILD_DIR/compiled_res.zip" \
  --manifest "$SRC_ROOT/AndroidManifest.xml" \
  -I "$ANDROID_JAR" \
  --java "$BUILD_DIR/gen" \
  -A "$SRC_ROOT/assets" \
  -o "$BUILD_DIR/app_res.apk"

# Verify R.java was generated
R_JAVA="$BUILD_DIR/gen/com/catchthepotato/game/R.java"
if [ ! -f "$R_JAVA" ]; then
  echo "ERROR: R.java not generated at $R_JAVA"
  exit 1
fi
echo "  R.java generated at $R_JAVA"

# ── Step 3: Compile Java sources ──────────────────────────────────────────────
echo "[3/6] Compiling Java sources with javac..."
JAVA_SOURCES=(
  "$R_JAVA"
  "$SRC_ROOT/java/com/catchthepotato/game/MainActivity.java"
)
javac \
  -source 8 -target 8 \
  -cp "$ANDROID_JAR" \
  -d "$BUILD_DIR/classes" \
  "${JAVA_SOURCES[@]}"

# ── Step 4: Convert .class files to DEX ──────────────────────────────────────
echo "[4/6] Converting to Dalvik bytecode with dx..."
$DX \
  --dex \
  --output="$BUILD_DIR/classes.dex" \
  "$BUILD_DIR/classes/"

# ── Step 5: Package APK ───────────────────────────────────────────────────────
echo "[5/6] Packaging APK..."
cp "$BUILD_DIR/app_res.apk" "$BUILD_DIR/app_unaligned.apk"
(cd "$BUILD_DIR" && zip -j -0 -X app_unaligned.apk classes.dex)

# Zipalign (must be done BEFORE signing with apksigner v2+)
$ZIPALIGN -f 4 "$BUILD_DIR/app_unaligned.apk" "$BUILD_DIR/app_aligned.apk"

# ── Step 6: Sign APK ──────────────────────────────────────────────────────────
echo "[6/6] Generating debug keystore and signing..."
KEYSTORE="$BUILD_DIR/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkey -v \
    -keystore "$KEYSTORE" \
    -alias androiddebugkey \
    -keyalg RSA -keysize 2048 \
    -validity 10000 \
    -storepass android \
    -keypass android \
    -dname "CN=Android Debug,O=Android,C=US" \
    2>/dev/null
fi

cp "$BUILD_DIR/app_aligned.apk" "$BUILD_DIR/catch-the-potato-debug.apk"
$APKSIGNER sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:android \
  --key-pass pass:android \
  --ks-key-alias androiddebugkey \
  "$BUILD_DIR/catch-the-potato-debug.apk"

echo ""
echo "=== Build complete! ==="
APK_PATH="$BUILD_DIR/catch-the-potato-debug.apk"
APK_SIZE=$(du -h "$APK_PATH" | cut -f1)
echo "APK: $APK_PATH ($APK_SIZE)"
echo ""
echo "To install on a connected Android device:"
echo "  adb install $APK_PATH"
echo ""
echo "Or transfer the APK file to your device and open it"
echo "(requires 'Install from unknown sources' enabled)"
