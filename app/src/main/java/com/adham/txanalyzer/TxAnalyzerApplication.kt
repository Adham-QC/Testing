package com.adham.txanalyzer

import android.app.Application
import androidx.hilt.work.HiltWorkerFactory
import androidx.work.Configuration
import com.adham.txanalyzer.data.BankSenderFilter
import com.adham.txanalyzer.data.SettingsStore
import dagger.hilt.android.HiltAndroidApp
import javax.inject.Inject

@HiltAndroidApp
class TxAnalyzerApplication : Application(), Configuration.Provider {

    @Inject
    lateinit var workerFactory: HiltWorkerFactory

    @Inject
    lateinit var settingsStore: SettingsStore

    @Inject
    lateinit var senderFilter: BankSenderFilter

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder()
            .setWorkerFactory(workerFactory)
            .build()

    override fun onCreate() {
        super.onCreate()
        // The filter is consulted from a broadcast receiver, where there is no good moment
        // to read preferences, so it is primed here and refreshed whenever settings change.
        applySenderSettings()
    }

    /** Called by the settings screen after the allow/block lists are edited. */
    fun applySenderSettings() {
        senderFilter.configure(
            allowed = settingsStore.allowedSenders,
            blocked = settingsStore.blockedSenders,
        )
    }
}
