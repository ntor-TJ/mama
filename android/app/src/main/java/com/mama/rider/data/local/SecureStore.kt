package com.mama.rider.data.local

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Encrypted token/identity storage backed by Android Keystore (TRD §5.1.2).
 * Stores access/refresh tokens, rider id, install id, and the local app-lock
 * secret hash. Never stores raw OTPs or raw PINs.
 */
class SecureStore(context: Context) {
    private val prefs = EncryptedSharedPreferences.create(
        context,
        "mama_secure",
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    var accessToken: String?
        get() = prefs.getString("access", null)
        set(v) = prefs.edit().putString("access", v).apply()

    var refreshToken: String?
        get() = prefs.getString("refresh", null)
        set(v) = prefs.edit().putString("refresh", v).apply()

    var riderId: String?
        get() = prefs.getString("riderId", null)
        set(v) = prefs.edit().putString("riderId", v).apply()

    var installId: String
        get() = prefs.getString("installId", null) ?: java.util.UUID.randomUUID().toString()
            .also { prefs.edit().putString("installId", it).apply() }
        set(v) = prefs.edit().putString("installId", v).apply()

    fun clear() = prefs.edit().clear().apply()
}
