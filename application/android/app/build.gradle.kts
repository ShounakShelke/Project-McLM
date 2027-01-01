import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

val supabaseUrl: String = localProps.getProperty("SUPABASE_URL")
    ?: System.getenv("SUPABASE_URL")
    ?: ""
val supabaseAnonKey: String = localProps.getProperty("SUPABASE_ANON_KEY")
    ?: System.getenv("SUPABASE_ANON_KEY")
    ?: ""
val skipRustBuild: Boolean = project.findProperty("skipRustBuild")?.toString()?.toBoolean() ?: false
val rustWorkspaceDir = rootProject.file("..")
val jniOutDir = project.file("src/main/jniLibs")
val uniffiOutDir = project.layout.buildDirectory.dir("generated/uniffi")

android {
    namespace = "com.shounakshelke.mclm"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.shounakshelke.mclm"
        minSdk = 26
        targetSdk = 35
        versionCode = 315
        versionName = "3.1.5"

        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }

        buildConfigField("String", "SUPABASE_URL", "\"$supabaseUrl\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"$supabaseAnonKey\"")
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    sourceSets {
        getByName("main") {
            java.srcDirs("src/main/java", uniffiOutDir.get().asFile)
            jniLibs.srcDirs("src/main/jniLibs")
        }
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

val buildRustCore by tasks.registering(Exec::class) {
    onlyIf { !skipRustBuild }
    workingDir = rustWorkspaceDir
    commandLine(
        "cargo", "ndk",
        "-t", "arm64-v8a",
        "-t", "armeabi-v7a",
        "-o", jniOutDir.absolutePath,
        "build", "--release", "--lib",
        "--manifest-path", "${rustWorkspaceDir.absolutePath}/Cargo.toml",
        "-p", "mclm-ffi"
    )
}

val generateUniffiBindings by tasks.registering(Exec::class) {
    onlyIf { !skipRustBuild }
    dependsOn(buildRustCore)
    workingDir = rustWorkspaceDir
    val soPath = "${jniOutDir.absolutePath}/arm64-v8a/libmclm_ffi.so"
    commandLine(
        "cargo", "run", "-p", "mclm-ffi", "--features", "bindgen", "--bin", "uniffi-bindgen", "--",
        "generate", "--library", soPath,
        "--language", "kotlin",
        "--no-format",
        "--out-dir", uniffiOutDir.get().asFile.absolutePath
    )
}

tasks.named("preBuild") {
    if (!skipRustBuild) {
        dependsOn(buildRustCore, generateUniffiBindings)
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.01.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.navigation:navigation-compose:2.8.5")

    // Liquid Glass blur (design.md)
    implementation("dev.chrisbanes.haze:haze:1.1.1")

    // Security: Android Keystore + Biometric quick unlock
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("androidx.biometric:biometric:1.1.0")

    // UniFFI JNA runtime + Coroutines
    implementation("net.java.dev.jna:jna:5.16.0@aar")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1")
}
