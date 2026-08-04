package com.adham.txanalyzer.ui.settings

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.adham.txanalyzer.TxAnalyzerApplication
import com.adham.txanalyzer.capture.SmsImportWorker
import com.adham.txanalyzer.data.IngestRepository
import com.adham.txanalyzer.data.SettingsStore
import com.adham.txanalyzer.data.db.RawMessageDao
import com.adham.txanalyzer.data.db.RawMessageEntity
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.DayOfWeek
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class SettingsUiState(
    val unrecognised: List<RawMessageEntity> = emptyList(),
    val weekStart: DayOfWeek = DayOfWeek.SATURDAY,
    val allowedSenders: Set<String> = emptySet(),
    val blockedSenders: Set<String> = emptySet(),
)

@HiltViewModel
class SettingsViewModel @Inject constructor(
    application: Application,
    private val settingsStore: SettingsStore,
    private val ingestRepository: IngestRepository,
    rawMessageDao: RawMessageDao,
) : AndroidViewModel(application) {

    val unrecognised: StateFlow<List<RawMessageEntity>> =
        rawMessageDao.observeUnparsed(UNRECOGNISED_LIMIT)
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = emptyList(),
            )

    private val _status = MutableStateFlow<String?>(null)

    /** One-line result of the last action, shown under the buttons. */
    val status: StateFlow<String?> = _status.asStateFlow()

    private val _settings = MutableStateFlow(currentSettings())
    val settings: StateFlow<SettingsUiState> = _settings.asStateFlow()

    fun runImport() {
        SmsImportWorker.enqueue(getApplication())
        _status.value = "Import started. It keeps running if you leave the app."
    }

    /**
     * Retries every message no rule matched. Useful straight after editing the rule set:
     * the history repairs itself instead of only new messages benefiting.
     */
    fun reparse() {
        viewModelScope.launch {
            val recovered = ingestRepository.reparseUnrecognised()
            _status.value = if (recovered == 0) {
                "Nothing new could be read from the unrecognised messages."
            } else {
                "Recovered $recovered transaction(s) from previously unrecognised messages."
            }
        }
    }

    fun setWeekStart(day: DayOfWeek) {
        settingsStore.weekStart = day
        _settings.value = currentSettings()
        _status.value = "Weeks now start on ${day.name.lowercase().replaceFirstChar { it.uppercase() }}."
    }

    fun setAllowedSenders(senders: Set<String>) {
        settingsStore.allowedSenders = senders
        applySenderSettings()
    }

    fun setBlockedSenders(senders: Set<String>) {
        settingsStore.blockedSenders = senders
        applySenderSettings()
    }

    private fun applySenderSettings() {
        (getApplication<Application>() as TxAnalyzerApplication).applySenderSettings()
        _settings.value = currentSettings()
    }

    private fun currentSettings() = SettingsUiState(
        weekStart = settingsStore.weekStart,
        allowedSenders = settingsStore.allowedSenders,
        blockedSenders = settingsStore.blockedSenders,
    )

    private companion object {
        const val UNRECOGNISED_LIMIT = 200
        const val STOP_TIMEOUT_MILLIS = 5_000L
    }
}
