#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v javac >/dev/null && [[ -x /workspace/jdk/bin/javac ]]; then export PATH="/workspace/jdk/bin:$PATH"; fi
sdk=${ANDROID_HOME:-/workspace/android-sdk}
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p build "$out/res/drawable" "$out/classes"
cp ../public/icon-192.png "$out/res/drawable/icon.png"
"$tools/aapt2" compile --dir "$out/res" -o "$out/resources.zip"
"$tools/aapt2" link -o "$out/app.apk" -I "$platform" --manifest AndroidManifest.xml -A ../dist "$out/resources.zip"
javac --release 8 -cp "$platform" -d "$out/classes" StoreActivity.java
"$tools/d8" --lib "$platform" --min-api 26 --output "$out" "$out"/classes/store/timekeeper/app/*.class
(cd "$out" && zip -q app.apk classes.dex)
"$tools/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
# Local testing only. Never distribute this key or sign production releases with it.
if [[ ! -f build/debug.keystore ]]; then
 keytool -genkeypair -keystore build/debug.keystore -storepass android -keypass android -alias debug -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Android Debug"
fi
"$tools/apksigner" sign --ks build/debug.keystore --ks-pass pass:android --out build/TimeKeeperStore-debug.apk "$out/aligned.apk"
"$tools/apksigner" verify --verbose build/TimeKeeperStore-debug.apk
