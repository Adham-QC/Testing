package com.adham.txanalyzer.data

import androidx.room.withTransaction
import com.adham.txanalyzer.core.model.CardType
import com.adham.txanalyzer.core.model.ParsedTransaction
import com.adham.txanalyzer.core.model.SmsMessage
import com.adham.txanalyzer.core.parse.SmsTransactionParser
import com.adham.txanalyzer.data.db.AppDatabase
import com.adham.txanalyzer.data.db.CardEntity
import com.adham.txanalyzer.data.db.RawMessageEntity
import com.adham.txanalyzer.data.db.TransactionEntity
import java.security.MessageDigest
import java.time.Instant
import javax.inject.Inject
import javax.inject.Singleton

/** What happened to one message that was offered to [IngestRepository.ingest]. */
enum class IngestOutcome {
    /** Parsed into a transaction and stored. */
    STORED,

    /** Kept as an unrecognised message, visible in Settings so a rule can be written for it. */
    UNRECOGNISED,

    /** Already ingested; the unique index rejected it. */
    DUPLICATE,

    /** Sender is not a bank, so the message was not stored at all. */
    NOT_A_BANK,
}

/**
 * The single path by which anything enters the database.
 *
 * Both the live broadcast receiver and the inbox importer call [ingest], so
 * deduplication, sender filtering and card discovery are defined once and cannot drift
 * apart between the two.
 */
@Singleton
class IngestRepository @Inject constructor(
    private val database: AppDatabase,
    private val parser: SmsTransactionParser,
    private val senderFilter: BankSenderFilter,
) {

    suspend fun ingest(message: SmsMessage): IngestOutcome {
        // Messages from people, not banks, are never written to disk at all. Filtering
        // after storage would mean the database accumulated private correspondence.
        if (!senderFilter.isBankSender(message.sender)) return IngestOutcome.NOT_A_BANK

        val parsed = parser.parse(message)

        return database.withTransaction {
            val rawId = database.rawMessageDao().insertIgnoringDuplicates(
                RawMessageEntity(
                    sender = message.sender,
                    body = message.body,
                    bodyHash = sha256(message.body),
                    receivedAtMillis = message.receivedAt.toEpochMilli(),
                    parsed = parsed != null,
                ),
            )
            // -1 means the unique (sender, bodyHash, receivedAtMillis) index rejected it.
            if (rawId == DUPLICATE_ROW_ID) return@withTransaction IngestOutcome.DUPLICATE
            if (parsed == null) return@withTransaction IngestOutcome.UNRECOGNISED

            storeTransaction(rawMessageId = rawId, parsed = parsed)
            IngestOutcome.STORED
        }
    }

    /**
     * Re-runs the parser over messages that no rule matched at the time.
     *
     * Call this after adding a rule. The messages that motivated the new rule are still
     * sitting in `raw_messages`, so the history repairs itself rather than only new
     * messages benefiting from the fix.
     *
     * @return how many previously unrecognised messages became transactions.
     */
    suspend fun reparseUnrecognised(): Int {
        var recovered = 0
        for (raw in database.rawMessageDao().allUnparsed()) {
            val parsed = parser.parse(
                SmsMessage(
                    sender = raw.sender,
                    body = raw.body,
                    receivedAt = Instant.ofEpochMilli(raw.receivedAtMillis),
                ),
            ) ?: continue

            database.withTransaction {
                val inserted = storeTransaction(rawMessageId = raw.id, parsed = parsed)
                if (inserted) {
                    database.rawMessageDao().markParsed(raw.id)
                    recovered++
                }
            }
        }
        return recovered
    }

    /**
     * Writes the transaction and makes sure its card exists. Must be called inside a
     * database transaction.
     *
     * @return false if this raw message already had a transaction (the unique
     *   `rawMessageId` index rejected the insert).
     */
    private suspend fun storeTransaction(rawMessageId: Long, parsed: ParsedTransaction): Boolean {
        parsed.cardLast4?.let { last4 ->
            // A card we have never seen becomes an UNKNOWN row, so it appears in the Cards
            // screen waiting to be classified. insertIfAbsent, never upsert: overwriting
            // would throw away a classification the user has already made.
            database.cardDao().insertIfAbsent(
                CardEntity(
                    last4 = last4,
                    type = CardType.UNKNOWN,
                    firstSeenAtMillis = parsed.occurredAt.toEpochMilli(),
                ),
            )
        }

        val rowId = database.transactionDao().insertIgnoringDuplicates(
            TransactionEntity(
                rawMessageId = rawMessageId,
                amountMinor = parsed.amountMinor,
                currency = parsed.currency,
                direction = parsed.direction,
                cardLast4 = parsed.cardLast4,
                merchant = parsed.merchant,
                balanceAfterMinor = parsed.balanceAfterMinor,
                occurredAtMillis = parsed.occurredAt.toEpochMilli(),
                ruleId = parsed.ruleId,
            ),
        )
        return rowId != DUPLICATE_ROW_ID
    }

    private fun sha256(value: String): String =
        MessageDigest.getInstance("SHA-256")
            .digest(value.toByteArray())
            .joinToString("") { byte -> "%02x".format(byte) }

    private companion object {
        const val DUPLICATE_ROW_ID = -1L
    }
}
