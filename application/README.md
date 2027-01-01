# Project McLM — Native Android App (`application/`)

High-performance native Android application for **Project McLM**, built with a **Rust core** (`cargo-ndk` + **UniFFI**) and **Jetpack Compose + Material 3**, modeled on `pdfcraft-android` and `wordcraft-android`.

## Architecture

```text
application/
├── Cargo.toml                  # Rust workspace (4 crates)
├── rust-toolchain.toml         # Pinned Rust + Android targets
├── supabase/migrations/        # PostgreSQL RLS + private storage bucket SQL
├── rust-core/
│   ├── mclm-core/              # Models, GoTrue auth, SQLite cache, Storage, LWW sync engine
│   ├── mclm-pdf/               # Tile rendering, Night/E-Ink filters, reflow, search, annotations
│   ├── mclm-doc/               # .docx/.md/.txt/.rtf/.odt parser, DOM, undo/redo, Mobile/Print layout
│   └── mclm-ffi/               # Async UniFFI bridge (Kotlin bindings + Android .so)
├── android/                    # Jetpack Compose + Material 3 app (1-command cargo-ndk Gradle build)
└── scripts/
    ├── setup-android-rust.sh   # Installs rustup targets & cargo-ndk
    └── build-apk.sh            # One-command APK builder
```

## Quickstart

### 1. Install prerequisites
- JDK 17+
- Android SDK (API 35+) & NDK (r27+ / r29)
- Rust & `cargo-ndk`:

```bash
chmod +x application/scripts/setup-android-rust.sh application/scripts/build-apk.sh
./application/scripts/setup-android-rust.sh
```

### 2. Configure Supabase
1. Run `application/supabase/migrations/001_native_app_schema.sql` in your Supabase SQL Editor.
2. Copy `application/android/local.properties.example` → `application/android/local.properties` and set:
   ```properties
   sdk.dir=/path/to/Android/sdk
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```

### 3. Build & run (One command)
```bash
cd application/android
./gradlew assembleDebug    # compiles Rust .so + UniFFI bindings + Debug APK
./gradlew assembleRelease  # compiles release APK
```

Or use the helper script:
```bash
./application/scripts/build-apk.sh assembleDebug
```

### 4. Run Rust unit tests
```bash
cd application
cargo test --workspace
```

## Design Tokens (`design.md`)
- **AMOLED Dark (default):** `#000000` background / `#0A0A0C` surface / `#121216` container / `#F5F5F7` ink / `#638CFF` accent
- **Light:** `#FAFAFB` background / `#FFFFFF` surface / `#F2F2F5` container / `#0B0B0E` ink / `#B7202E` accent
- **E-Ink Paper:** `#141413` background / `#1C1C1A` surface / `#EBE6DC` parchment ink
- **Signature Interactions:** `LiquidGlassSurface`, `SquashToggle` (spring physics + haptics), `KineticText`, 1–1.5s animated splash, `48dp` minimum touch targets.

## Security
- Supabase `access_token` and `refresh_token` are stored exclusively in **Android Keystore** via `EncryptedSharedPreferences`.
- Never commit `application/android/local.properties`.
