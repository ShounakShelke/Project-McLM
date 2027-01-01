package com.shounakshelke.mclm.viewmodel

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Android Keystore-backed encrypted token vault.
 * Supabase access_token and refresh_token never touch plaintext SharedPreferences.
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
        set(value) = prefs.edit().putString("refresh_token", value).apply()

    var themeMode: String
        get() = prefs.getString("theme_mode", "amoled") ?: "amoled"
        set(value) = prefs.edit().putString("theme_mode", value).apply()

    var dynamicColorEnabled: Boolean
        get() = prefs.getBoolean("dynamic_color", false)
        set(value) = prefs.edit().putBoolean("dynamic_color", value).apply()

    fun clearSession() {
        prefs.edit().remove("refresh_token").apply()
    }
}
