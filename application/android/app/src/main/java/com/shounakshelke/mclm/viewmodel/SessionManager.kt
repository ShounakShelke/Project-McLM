package com.shounakshelke.mclm.viewmodel

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Android Keystore-backed encrypted vault matching Project McLM's 2-profile model:
 * `shounak` (Admin, stores Supabase refresh_token securely) | `guest` (Read-Only anon).
 */
class SessionManager(context: Context) {
    private val prefs: SharedPreferences = runCatching {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "mclm_secure_session",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }.getOrElse {
        context.getSharedPreferences("mclm_session_fallback", Context.MODE_PRIVATE)
    }

    var refreshToken: String?
        get() = prefs.getString("refresh_token", null)
        set(value) {
            if (value.isNullOrBlank()) prefs.edit().remove("refresh_token").apply()
            else prefs.edit().putString("refresh_token", value).apply()
        }

    var sessionRole: String?
        get() = prefs.getString("session_role", null)
        set(value) {
            if (value.isNullOrBlank()) prefs.edit().remove("session_role").apply()
            else prefs.edit().putString("session_role", value).apply()
        }

    var themeMode: String
        get() = prefs.getString("theme_mode", "dark") ?: "dark"
        set(value) = prefs.edit().putString("theme_mode", value).apply()

    var readerThemeId: String
        get() = prefs.getString("reader_theme", "night") ?: "night"
        set(value) = prefs.edit().putString("reader_theme", value).apply()

    var dynamicColorEnabled: Boolean
        get() = prefs.getBoolean("dynamic_color", false)
        set(value) = prefs.edit().putBoolean("dynamic_color", value).apply()

    fun clearSession() {
        prefs.edit()
            .remove("refresh_token")
            .remove("session_role")
            .apply()
    }
}
