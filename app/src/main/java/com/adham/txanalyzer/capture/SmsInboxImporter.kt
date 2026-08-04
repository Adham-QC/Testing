package com.adham.txanalyzer.capture

import android.content.Context
import android.database.Cursor
import android.provider.Telephony
import com.adham.txanalyzer.core.model.SmsMessage
import com.adham.txanalyzer.data.IngestOutcome
import com.adham.txanalyzer.data.IngestRepository
import dagger.hilt.android.qualifiers.ApplicationContext
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import kotlin.coroutines.coroutineContext

/** Tally of one import pass. */
data class ImportSummary(
    val examined: Int = 0,
    val stored: Int = 0,
    val unrecognised: Int = 0,
    val duplicates: Int = 0,
    val skipped: Int = 0,
)

/**
 * Reads the phone's existing SMS inbox and feeds it through [IngestRepository].
 *
 * This is the reason the app is useful on the day it is installed rather than three
 * months later. A notification listener can only ever see messages that arrive after it
 * is switched on; the SMS inbox already holds years of them.
 *
 * Re-running is safe and expected -- deduplication happens in the repository, so a second
 * import over the same inbox adds nothing.
 */
@Singleton
class SmsInboxImporter @Inject constructor(
    @param:ApplicationContext private val context: Context,
    private val ingestRepository: IngestRepository,
) {

    /**
     * @param onProgress invoked as rows are consumed, for the progress indicator.
     */
    suspend fun importInbox(
        dispatcher: CoroutineDispatcher = Dispatchers.IO,
        onProgress: suspend (examined: Int) -> Unit = {},
    ): ImportSummary = withContext(dispatcher) {
        var summary = ImportSummary()

        queryInbox()?.use { cursor ->
            val addressColumn = cursor.getColumnIndex(Telephony.Sms.ADDRESS)
            val bodyColumn = cursor.getColumnIndex(Telephony.Sms.BODY)
            val dateColumn = cursor.getColumnIndex(Telephony.Sms.DATE)
            if (addressColumn < 0 || bodyColumn < 0 || dateColumn < 0) {
                return@use
            }

            while (cursor.moveToNext()) {
                // Importing an inbox with tens of thousands of messages takes a while;
                // honour cancellation so the work can be stopped.
                coroutineContext.ensureActive()

                val sender = cursor.getString(addressColumn) ?: continue
                val body = cursor.getString(bodyColumn) ?: continue
                val dateMillis = cursor.getLong(dateColumn)

                val outcome = ingestRepository.ingest(
                    SmsMessage(
                        sender = sender,
                        body = body,
                        receivedAt = Instant.ofEpochMilli(dateMillis),
                    ),
                )

                summary = summary.copy(
                    examined = summary.examined + 1,
                    stored = summary.stored + if (outcome == IngestOutcome.STORED) 1 else 0,
                    unrecognised = summary.unrecognised +
                        if (outcome == IngestOutcome.UNRECOGNISED) 1 else 0,
                    duplicates = summary.duplicates + if (outcome == IngestOutcome.DUPLICATE) 1 else 0,
                    skipped = summary.skipped + if (outcome == IngestOutcome.NOT_A_BANK) 1 else 0,
                )

                if (summary.examined % PROGRESS_INTERVAL == 0) {
                    onProgress(summary.examined)
                }
            }
        }

        onProgress(summary.examined)
        summary
    }

    private fun queryInbox(): Cursor? = context.contentResolver.query(
        Telephony.Sms.Inbox.CONTENT_URI,
        arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE),
        null,
        null,
        "${Telephony.Sms.DATE} ASC",
    )

    private companion object {
        const val PROGRESS_INTERVAL = 50
    }
}
