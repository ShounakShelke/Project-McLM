#!/usr/bin/env bash
set -euo pipefail

echo "==> Checking Rust toolchain..."
if ! command -v rustup >/dev/null 2>&1; then
  echo "Installing rustup..."
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
  # shellcheck source=/dev/null
  source "$HOME/.cargo/env"
fi

echo "==> Adding Android Rust compilation targets..."
rustup target add \
  aarch64-linux-android \
  armv7-linux-androideabi \
  x86_64-linux-android

echo "==> Installing cargo-ndk..."
cargo install cargo-ndk --locked

echo "==> Verifying Android SDK / NDK..."
if [ -z "${ANDROID_HOME:-}" ] && [ -d "$HOME/Library/Android/sdk" ]; then
  export ANDROID_HOME="$HOME/Library/Android/sdk"
fi
if [ -z "${ANDROID_HOME:-}" ]; then
  echo "WARNING: ANDROID_HOME is not set. Install Android Studio + NDK (r27+/r29) and export ANDROID_HOME."
else
  echo "ANDROID_HOME=$ANDROID_HOME"
fi

echo "==> Done! Copy application/android/local.properties.example to local.properties and run ./scripts/build-apk.sh"
