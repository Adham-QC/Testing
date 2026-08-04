package com.adham.txanalyzer.capture

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import android.util.Log
import com.adham.txanalyzer.core.model.SmsMessage
import com.adham.txanalyzer.data.IngestRepository
import dagger.hilt.android.AndroidEntryPoint
import java.time.Instant
import javax.inject.Inject
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Catches bank SMS as they arrive.
 *
 * Multipart messages arrive as several PDUs that each carry a fragment of the text. A
 * long transaction alert -- and Arabic ones are almost always long, because non-GSM
 * alphabets halve the per-part limit -- will be split. Concatenating the parts before
 * parsing is not an optimisation; parsing a fragment would produce a wrong amount or a
 * missing card number.
 */
@AndroidEntryPoint
class SmsBroadcastReceiver : BroadcastReceiver() {

    @Inject
    lateinit var ingestRepository: IngestRepository

    override fun onReceive(context: Context, intent: Intent) {
        // Hilt's generated base class performs the field injection here and is annotated
        // @CallSuper. Skipping this leaves ingestRepository uninitialised.
        super.onReceive(context, intent)

        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (parts.isNullOrEmpty()) return

        val sender = parts.first().displayOriginatingAddress ?: return
        val body = parts.joinToString(separator = "") { it.displayMessageBody.orEmpty() }
        if (body.isBlank()) return

        val receivedAt = Instant.ofEpochMilli(
            parts.first().timestampMillis.takeIf { it > 0 } ?: System.currentTimeMillis(),
        )

        // goAsync keeps the broadcast alive across the database write. Without it the
        // process can be killed the moment onReceive returns and the message is lost.
        val pendingResult = goAsync()
        scope.launch {
            try {
                ingestRepository.ingest(
                    SmsMessage(sender = sender, body = body, receivedAt = receivedAt),
                )
            } catch (throwable: Throwable) {
                // A crash here would be a crash in the system's broadcast dispatch. Log
                // and drop: the message stays in the phone's inbox, so a later import
                // from Settings picks it up again.
                Log.e(TAG, "Failed to ingest incoming SMS", throwable)
            } finally {
                pendingResult.finish()
            }
        }
    }

    private companion object {
        const val TAG = "SmsBroadcastReceiver"

        /**
         * Outlives any single receiver instance, which is what makes the goAsync window
         * usable -- the framework discards the receiver object as soon as onReceive
         * returns, so the scope cannot belong to it.
         */
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    }
}
