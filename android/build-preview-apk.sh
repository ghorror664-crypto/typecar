#!/usr/bin/env bash
# Build a separately installable test app without the release signing key.
# Required: Android SDK tool paths, JDK (or ECJ_JAR), a test keystore and its password.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_PLATFORM_JAR:?Set the path to android.jar}"
: "${ANDROID_BUILD_TOOLS:?Set the path to the Android build-tools directory}"
: "${TYPECAR_TEST_KEYSTORE:?Set the path to your test keystore}"
: "${TYPECAR_TEST_KEYSTORE_PASSWORD:?Set the test keystore password in the environment}"
out="${1:?Pass an absolute output APK path}"
case "$out" in /*) ;; *) echo "Pass an absolute output APK path" >&2; exit 2;; esac
b="$(mktemp -d)"
trap 'rm -r -- "$b"' EXIT
mkdir -p "$b/assets" "$b/classes" "$b/dex"
node android/build-ui.mjs "$b/assets"
cp app/globals.css "$b/assets/style.css"
cp public/coupe.webp "$b/assets/coupe.webp"
sed -e 's/android:label="TypeCar"/android:label="TypeCar Sinov"/' \
    -e 's/android:name=".MainActivity"/android:name="uz.typecar.racing.MainActivity"/' \
    -e 's/android:versionCode="1"/android:versionCode="2"/' \
    -e 's/android:versionName="1.0"/android:versionName="1.1-beta"/' \
    android/AndroidManifest.xml > "$b/AndroidManifest.xml"
"$ANDROID_BUILD_TOOLS/aapt2" compile --dir android/res -o "$b/res.zip"
"$ANDROID_BUILD_TOOLS/aapt2" link -I "$ANDROID_PLATFORM_JAR" --manifest "$b/AndroidManifest.xml" \
  --rename-manifest-package uz.typecar.racing.preview -A "$b/assets" -o "$b/raw.apk" "$b/res.zip"
if [ -n "${ECJ_JAR:-}" ]; then
  compiler=(java -jar "$ECJ_JAR" -proc:none)
else
  compiler=(javac)
fi
"${compiler[@]}" -source 8 -target 8 -classpath "$ANDROID_PLATFORM_JAR" -d "$b/classes" android/src/uz/typecar/racing/MainActivity.java
mapfile -d '' classes < <(find "$b/classes" -type f -name '*.class' -print0)
"$ANDROID_BUILD_TOOLS/d8" --lib "$ANDROID_PLATFORM_JAR" --min-api 24 --output "$b/dex" "${classes[@]}"
(cd "$b/dex"; zip -q "$b/raw.apk" classes.dex)
"$ANDROID_BUILD_TOOLS/zipalign" -f 4 "$b/raw.apk" "$b/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" sign --ks "$TYPECAR_TEST_KEYSTORE" --ks-key-alias typecarpreview \
  --ks-pass env:TYPECAR_TEST_KEYSTORE_PASSWORD --out "$out" "$b/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" verify --verbose "$out"
"$ANDROID_BUILD_TOOLS/aapt2" dump badging "$out" | grep -E '^(package:|application-label:|launchable-activity:)'
