package com.adham.txanalyzer.data

import android.content.Context
import android.content.SharedPreferences
import dagger.hilt.android.qualifiers.ApplicationContext
import java.time.DayOfWeek
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.onStart

/**
 * App preferences.
 *
 * Plain [SharedPreferences] rather than DataStore: there are a handful of scalar settings
 * here and nothing sensitive -- the bank data lives in the encrypted database, and the
 * database key lives in the keystore-backed store in
 * [com.adham.txanalyzer.data.db.DatabasePassphrase].
 */
@Singleton
class SettingsStore @Inject constructor(
    @param:ApplicationContext private val context: Context,
) {

    private val preferences: SharedPreferences by lazy {
        context.getSharedPreferences(NAME, Context.MODE_PRIVATE)
    }

    var onboardingComplete: Boolean
        get() = preferences.getBoolean(KEY_ONBOARDED, false)
        set(value) = preferences.edit().putBoolean(KEY_ONBOARDED, value).apply()

    var hasRunInitialImport: Boolean
        get() = preferences.getBoolean(KEY_INITIAL_IMPORT, false)
        set(value) = preferences.edit().putBoolean(KEY_INITIAL_IMPORT, value).apply()

    var allowedSenders: Set<String>
        get() = preferences.getStringSet(KEY_ALLOWED_SENDERS, emptySet()).orEmpty()
        set(value) = preferences.edit().putStringSet(KEY_ALLOWED_SENDERS, value).apply()

    var blockedSenders: Set<String>
        get() = preferences.getStringSet(KEY_BLOCKED_SENDERS, emptySet()).orEmpty()
        set(value) = preferences.edit().putStringSet(KEY_BLOCKED_SENDERS, value).apply()

    /**
     * First day of the week for the weekly view. Defaults to Saturday, the Egyptian
     * working week.
     */
    var weekStart: DayOfWeek
        get() = preferences.getString(KEY_WEEK_START, null)
            ?.let { runCatching { DayOfWeek.valueOf(it) }.getOrNull() }
            ?: DayOfWeek.SATURDAY
        set(value) = preferences.edit().putString(KEY_WEEK_START, value.name).apply()

    /** Emits on every preference change so screens can react without a manual refresh. */
    fun changes(): Flow<Unit> = callbackFlow {
        val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, _ ->
            trySend(Unit)
        }
        preferences.registerOnSharedPreferenceChangeListener(listener)
        awaitClose { preferences.unregisterOnSharedPreferenceChangeListener(listener) }
    }.onStart { emit(Unit) }

    private companion object {
        const val NAME = "settings"
        const val KEY_ONBOARDED = "onboarding_complete"
        const val KEY_INITIAL_IMPORT = "initial_import_done"
        const val KEY_ALLOWED_SENDERS = "allowed_senders"
        const val KEY_BLOCKED_SENDERS = "blocked_senders"
        const val KEY_WEEK_START = "week_start"
    }
}
