package com.adham.txanalyzer.core.parse

import com.adham.txanalyzer.core.model.ParsedTransaction
import com.adham.txanalyzer.core.model.SmsMessage
import com.adham.txanalyzer.core.money.Amounts
import com.adham.txanalyzer.core.money.Currencies
import com.adham.txanalyzer.core.parse.ParseRule.Companion.AMOUNT_GROUP
import com.adham.txanalyzer.core.parse.ParseRule.Companion.CURRENCY_GROUP

/**
 * Turns a bank SMS into a [ParsedTransaction], or returns null if the message is not a
 * transaction alert.
 *
 * Returning null is a completely normal outcome: most SMS a bank sends are one-time
 * passwords, marketing, or declined-transaction notices. The caller is expected to keep
 * the unparsed message around so unrecognised formats can be surfaced and turned into new
 * rules, rather than silently disappearing.
 *
 * Thread-safe and stateless; create one and reuse it.
 */
class SmsTransactionParser(
    rules: List<ParseRule> = ParseRules.DEFAULT,
) {

    private val orderedRules: List<ParseRule> =
        rules.sortedWith(compareByDescending<ParseRule> { it.priority }.thenBy { it.id })

    private val whitespace = Regex("""\s+""")

    fun parse(message: SmsMessage): ParsedTransaction? {
        val body = normalizeBody(message.body)
        if (body.isBlank()) return null
        if (Rejections.isRejected(body)) return null

        val balance = BalanceExtractor.find(body)

        for (rule in orderedRules) {
            if (rule.senderPattern?.containsMatchIn(message.sender) == false) continue

            val match = rule.bodyPattern.find(body) ?: continue
            val amountGroup = match.groupOrNull(AMOUNT_GROUP) ?: continue

            // The closing balance is the largest, most eye-catching number in a
            // transaction alert, and several phrasings put it within reach of the
            // direction keyword. If a rule landed on it, that rule is wrong for this
            // message -- fall through and let a more specific one try.
            if (balance != null && amountGroup.range.first in balance.amountRange) continue

            val currency = match.groupOrNull(CURRENCY_GROUP)?.value?.let(Currencies::normalize)
                ?: Currencies.detect(body)
                ?: Currencies.DEFAULT

            val amountMinor = Amounts.parseToMinor(
                raw = amountGroup.value,
                fractionDigits = Currencies.fractionDigits(currency),
            ) ?: continue
            if (amountMinor <= 0L) continue

            return ParsedTransaction(
                amountMinor = amountMinor,
                currency = currency,
                direction = rule.direction,
                cardLast4 = CardExtractor.extract(body),
                merchant = MerchantExtractor.extract(body),
                balanceAfterMinor = balance?.minor,
                // The SMS arrival time is the transaction time for practical purposes --
                // banks send these within seconds. Parsing the date out of the body would
                // add a large surface of locale-specific formats for no real gain, and
                // would be wrong more often than the arrival time is.
                occurredAt = message.receivedAt,
                ruleId = rule.id,
            )
        }
        return null
    }

    /**
     * Folds the body into the single canonical form every rule and extractor expects:
     * ASCII digits, ASCII separators, single spaces.
     *
     * This happens exactly once, here. Because every extractor then works on the same
     * string, the character offsets they report are directly comparable -- which is what
     * makes the balance-overlap check above valid.
     */
    private fun normalizeBody(raw: String): String =
        Amounts.normalizeDigits(raw).replace(whitespace, " ").trim()

    /**
     * Named-group lookup that tolerates the group being absent from the pattern.
     *
     * `MatchResult.groups["name"]` throws on the JVM when the regex has no such group, and
     * rules are not required to capture a currency.
     */
    private fun MatchResult.groupOrNull(name: String): MatchGroup? =
        runCatching { groups[name] }.getOrNull()
}
