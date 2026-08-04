package com.adham.txanalyzer.data.db

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import com.adham.txanalyzer.core.model.AggregatableTransaction
import com.adham.txanalyzer.core.model.CardType
import com.adham.txanalyzer.core.model.Direction
import java.time.Instant

/**
 * Every bank SMS we accepted, stored verbatim.
 *
 * Kept even when parsing fails -- in fact *especially* then. An unrecognised message is
 * the raw material for the next parse rule, and throwing it away would mean the only way
 * to discover a missed format is to notice money is missing from a total.
 *
 * The unique index is the deduplication mechanism. The live broadcast receiver and the
 * inbox importer will both see the same message whenever an import runs shortly after a
 * transaction, and inserting with [androidx.room.OnConflictStrategy.IGNORE] against this
 * index makes the second one a no-op.
 */
@Entity(
    tableName = "raw_messages",
    indices = [
        Index(value = ["sender", "bodyHash", "receivedAtMillis"], unique = true),
        Index(value = ["parsed"]),
    ],
)
data class RawMessageEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val sender: String,
    val body: String,
    val bodyHash: String,
    val receivedAtMillis: Long,
    val parsed: Boolean,
)

/**
 * A money source seen in at least one message: a card, or an account.
 *
 * Identified by the masked tail the bank prints. Usually four digits, but not always --
 * SAIB masks accounts as "xx10240" -- so [last4] is whatever the message showed, not
 * necessarily four characters.
 *
 * Rows appear automatically as new tails show up, always as [CardType.UNKNOWN].
 * Classifying them is the one bit of setup the app cannot do for you, because nothing in
 * an SMS says whether a card draws on your balance or on a credit line.
 */
@Entity(tableName = "cards")
data class CardEntity(
    @PrimaryKey val last4: String,
    val label: String? = null,
    val type: CardType = CardType.UNKNOWN,
    /** Excludes a source from the totals without changing its [type]. */
    val isTracked: Boolean = true,
    /**
     * Marks this source as the owner of transactions whose message named no account.
     *
     * Instant-payment alerts frequently carry no identifier: SAIB's InstaPay messages give
     * an amount, a counterparty and a reference, and nothing else. Without somewhere to
     * attribute them they are excluded from every figure, which for a heavy InstaPay user
     * means the totals are quietly wrong. At most one row should have this set.
     */
    val isDefault: Boolean = false,
    /**
     * Points at another source that this one is merely a second name for.
     *
     * A debit card and the account behind it are one pot of money with two identifiers:
     * purchases quote the card's tail, the salary credit quotes the account's. Modelling
     * them as separate sources would make you classify the same account twice, and
     * forgetting the second one silently drops your entire income from the totals.
     *
     * Linking is resolved at query time, so classification, tracking and the totals all
     * follow the source this points to. Only one level is supported -- a link must point
     * at a real source, never at another link.
     */
    val aliasOf: String? = null,
    val firstSeenAtMillis: Long,
)

/**
 * A successfully parsed transaction.
 *
 * Implements [AggregatableTransaction] so rows can go straight into
 * [com.adham.txanalyzer.core.analytics.Aggregator] without a mapping layer.
 */
@Entity(
    tableName = "transactions",
    indices = [
        Index(value = ["occurredAtMillis"]),
        Index(value = ["cardLast4"]),
        Index(value = ["rawMessageId"], unique = true),
    ],
)
data class TransactionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    /** Links back to the message this was read from, and stops one message yielding two rows. */
    val rawMessageId: Long,
    override val amountMinor: Long,
    val currency: String,
    override val direction: Direction,
    val cardLast4: String?,
    val merchant: String?,
    val balanceAfterMinor: Long?,
    val occurredAtMillis: Long,
    /** Which [com.adham.txanalyzer.core.parse.ParseRule] produced this, for diagnosing bad reads. */
    val ruleId: String,
    /** Set by hand in the UI to keep a one-off out of the totals. */
    val isExcluded: Boolean = false,
) : AggregatableTransaction {

    /**
     * Computed, so Room sees no backing field and does not try to persist it. The epoch
     * millis column is the stored form; it is what the range queries and the
     * `occurredAtMillis` index operate on.
     */
    override val occurredAt: Instant get() = Instant.ofEpochMilli(occurredAtMillis)
}
