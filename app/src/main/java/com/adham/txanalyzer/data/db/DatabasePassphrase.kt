package com.adham.txanalyzer.data.db

import android.content.Context
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import dagger.hilt.android.qualifiers.ApplicationContext
import java.security.SecureRandom
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Generates and stores the SQLCipher passphrase.
 *
 * The passphrase itself is random bytes generated once on first launch. It is kept in
 * [EncryptedSharedPreferences], which encrypts it with a key that lives in the device's
 * hardware-backed keystore and cannot be extracted from it. So the database file is
 * useless off the device, and useless on the device to anything but this app.
 *
 * There is no recovery path by design. If the keystore entry is lost -- app uninstalled,
 * device reset -- the database cannot be decrypted and is discarded. That is the correct
 * trade for data that can be rebuilt at any time by re-importing the SMS inbox.
 */
@Singleton
class DatabasePassphrase @Inject constructor(
    @param:ApplicationContext private val context: Context,
) {

    fun getOrCreate(): ByteArray {
        val preferences = openPreferences()

        preferences.getString(KEY_PASSPHRASE, null)?.let { stored ->
            return Base64.decode(stored, Base64.NO_WRAP)
        }

        val generated = ByteArray(PASSPHRASE_BYTES).also { SecureRandom().nextBytes(it) }
        preferences.edit()
            .putString(KEY_PASSPHRASE, Base64.encodeToString(generated, Base64.NO_WRAP))
            .apply()
        return generated
    }

    private fun openPreferences() = EncryptedSharedPreferences.create(
        context,
        PREFERENCES_NAME,
        MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    private companion object {
        const val PREFERENCES_NAME = "db-key"
        const val KEY_PASSPHRASE = "passphrase"
        const val PASSPHRASE_BYTES = 32
    }
}
