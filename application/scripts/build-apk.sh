#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ANDROID_DIR="$APP_ROOT/android"
VARIANT="${1:-assembleRelease}"

if [ ! -f "$ANDROID_DIR/local.properties" ]; then
  echo "Missing $ANDROID_DIR/local.properties."
  echo "Copy local.properties.example to local.properties and fill in SUPABASE_URL & SUPABASE_ANON_KEY."
  exit 1
fi

echo "==> Building Project McLM Android app ($VARIANT) with Rust cargo-ndk + UniFFI..."
cd "$ANDROID_DIR"
./gradlew "$VARIANT"

echo "==> Build complete. APK output:"
find "$ANDROID_DIR/app/build/outputs/apk" -name "*.apk" -print
