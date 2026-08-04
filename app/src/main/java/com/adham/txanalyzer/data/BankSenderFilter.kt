package com.adham.txanalyzer.data

import javax.inject.Inject
import javax.inject.Singleton

/**
 * Decides whether a message is worth looking at, before it is stored.
 *
 * This is a privacy control first and a performance one second. The app holds
 * `READ_SMS`, which means the importer walks past every private conversation on the
 * phone. Those must never reach the database, so the filter runs ahead of any write
 * rather than being a query-time predicate.
 *
 * The default heuristic: banks send from **alphanumeric sender ids** ("CIB", "NBE",
 * "QNB-ALAHLI") because those cannot be replied to, while people send from phone numbers.
 * So a sender containing a letter is treated as an organisation. That over-includes --
 * airlines and delivery services get through too -- which is the right direction to err,
 * because an unrecognised non-bank message is a harmless row in the "unrecognised" list,
 * whereas a missed bank message is a hole in the totals.
 *
 * [blockedSenders] takes precedence, for muting whichever chatty services turn up.
 */
@Singleton
class BankSenderFilter @Inject constructor() {

    @Volatile
    private var allowedSenders: Set<String> = emptySet()

    @Volatile
    private var blockedSenders: Set<String> = emptySet()

    /**
     * @param allowed when non-empty, only these senders are accepted (case-insensitive
     *   substring match) and the alphanumeric heuristic is bypassed entirely.
     * @param blocked always rejected, checked first.
     */
    fun configure(allowed: Set<String>, blocked: Set<String>) {
        allowedSenders = allowed.map { it.trim().uppercase() }.filter { it.isNotEmpty() }.toSet()
        blockedSenders = blocked.map { it.trim().uppercase() }.filter { it.isNotEmpty() }.toSet()
    }

    fun isBankSender(sender: String): Boolean {
        val normalized = sender.trim().uppercase()
        if (normalized.isEmpty()) return false
        if (blockedSenders.any { normalized.contains(it) }) return false

        val allowed = allowedSenders
        if (allowed.isNotEmpty()) return allowed.any { normalized.contains(it) }

        return normalized.any { it.isLetter() }
    }

    companion object {
        /**
         * Seeded into settings on first launch so the Settings screen has something to
         * show and edit. Not used as a hard allowlist -- the heuristic above is what
         * actually runs until the user narrows it.
         */
        val SUGGESTED_EGYPTIAN_BANK_SENDERS: List<String> = listOf(
            "CIB",
            "NBE",
            "QNB",
            "BANQUE MISR",
            "BM",
            "AAIB",
            "ADIB",
            "HSBC",
            "CAE",
            "ALEXBANK",
            "BANQUE DU CAIRE",
            "EGBANK",
            "FABMISR",
            "SAIB",
            "INSTAPAY",
            "MEEZA",
        )
    }
}
