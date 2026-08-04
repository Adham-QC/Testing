package com.adham.txanalyzer.core.model

import java.time.Instant

/** Which way the money moved, from the account holder's point of view. */
enum class Direction {
    /** Money arrived: salary, deposit, refund, incoming transfer. */
    IN,

    /** Money left: purchase, ATM withdrawal, outgoing transfer, fee. */
    OUT,
}

/**
 * How a card is treated by the analytics.
 *
 * Only [DEBIT] cards are counted in the income/expense totals. Everything else is still
 * captured and browsable, it just never reaches the numbers.
 */
enum class CardType {
    DEBIT,
    CREDIT,

    /** A card we have seen in a message but that has not been classified yet. */
    UNKNOWN,
}

/** A single SMS as it arrived on the device, before any interpretation. */
data class SmsMessage(
    val sender: String,
    val body: String,
    val receivedAt: Instant,
)

/**
 * The result of successfully interpreting an [SmsMessage] as a bank transaction.
 *
 * Amounts are held as **minor units** (piastres for EGP, cents for USD) in a [Long].
 * Money is never represented as a floating point number anywhere in this project.
 */
data class ParsedTransaction(
    val amountMinor: Long,
    val currency: String,
    val direction: Direction,
    val cardLast4: String?,
    val merchant: String?,
    val balanceAfterMinor: Long?,
    val occurredAt: Instant,
    /** Id of the [com.adham.txanalyzer.core.parse.ParseRule] that produced this result. */
    val ruleId: String,
)

/**
 * The minimum a record needs to expose to be aggregated by
 * [com.adham.txanalyzer.core.analytics.Aggregator].
 *
 * Implemented by the Room entity in the app module so that stored rows can be fed
 * straight into the analytics without an intermediate mapping step.
 */
interface AggregatableTransaction {
    val amountMinor: Long
    val direction: Direction
    val occurredAt: Instant
}
