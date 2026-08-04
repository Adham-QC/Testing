package com.adham.txanalyzer.core.parse

import com.adham.txanalyzer.core.model.Direction
import com.adham.txanalyzer.core.money.Amounts
import com.adham.txanalyzer.core.money.Currencies

/**
 * The shipped rule set.
 *
 * ### How to add support for a message your bank sends that is not being picked up
 *
 * Open the app's *Settings -> Unrecognised messages* screen, copy the text, and add a
 * [ParseRule] to [DEFAULT] (or to [bankSpecific] if it should only apply to one sender).
 * Then add the message to `core/src/test/resources/sms_samples/` with its expected result
 * so it stays working.
 *
 * ### Why credit rules outrank debit rules
 *
 * Incoming-money vocabulary is unambiguous -- *credited*, *deposit*, *salary*, *refund*
 * mean exactly one thing. Outgoing vocabulary is not: *payment* appears in both
 * "payment of EGP 500 has been debited" and "payment of EGP 500 was credited to your
 * account". When a message contains signals for both directions, the credit reading is
 * the safer one, so those rules are tried first.
 */
object ParseRules {

    /**
     * Guard against the words "debit" and "credit" appearing in a card's *brand name*
     * rather than as a direction.
     *
     * A naive `(?!\s*card)` is not enough. SAIB brands its card the "Debit **Titanium**
     * Card", so the word `card` is three tokens away and the guard sails straight past it.
     * The consequence is not cosmetic: on a "Credit Titanium Card was charged" message the
     * word `Credit` matches as an incoming-money keyword, credit rules outrank debit rules,
     * and every credit card purchase is booked as income.
     *
     * Allowing up to three intervening words covers "Debit Titanium Card", "Credit Gold
     * Card" and the like without swallowing a genuine sentence.
     */
    private const val NOT_A_CARD_BRAND: String = """(?!(?:\s+\w+){0,3}\s+card)"""

    /**
     * Outgoing-money vocabulary.
     *
     * Bare `transfer` is here because SAIB's outgoing InstaPay alert -- "your IPN transfer
     * with value of EGP106.00 ... executed successfully" -- contains no other clue that
     * money left. It is safe despite being ambiguous only because credit rules are tried
     * first: the incoming variant says "you *received* IPN transfer", and `received` wins
     * before any debit rule is reached.
     */
    private const val DEBIT_KEYWORDS: String =
        """(?:purchase(?:d|s)?|debited|debit(?!\s*acc)$NOT_A_CARD_BRAND|withdraw(?:als?|n)?|""" +
            """pos\b|atm\b|spent|charged|deducted|paid|payment|transfer(?:red|s)?|sent\s+to|""" +
            """خصم|شراء|سحب|دفع|مشتريات)"""

    /** Incoming-money vocabulary. `credit` is guarded for the same reason as `debit`. */
    private const val CREDIT_KEYWORDS: String =
        """(?:credited|credit(?!\s*(?:limit|acc))$NOT_A_CARD_BRAND|deposit(?:ed)?|salary|""" +
            """refund(?:ed)?|reversal|received|incoming|transferred\s+from|added\s+to|""" +
            """إيداع|إضافة|راتب|استرداد|وارد)"""

    /**
     * How far a keyword may sit from the amount it describes. Long enough to span
     * "A purchase transaction has been performed on your card ending with 1234 at" and
     * still reach the amount; short enough not to leak into the next sentence.
     */
    private const val GAP = """[\s\S]{0,100}?"""

    private val REGEX_OPTIONS = setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)

    private const val AMOUNT = """(?<amount>${Amounts.NUMBER_PATTERN})"""
    private val CURRENCY = """(?<currency>${Currencies.PATTERN})"""

    /** An amount written with exactly two decimals -- strong enough evidence to trust without a currency token. */
    private const val DECIMAL_AMOUNT = """(?<amount>\d[\d,]*\.\d{2})"""

    val DEFAULT: List<ParseRule> = buildList {
        addAll(bankSpecific())
        addAll(generic(Direction.IN, CREDIT_KEYWORDS, "generic-credit", basePriority = 60))
        addAll(generic(Direction.OUT, DEBIT_KEYWORDS, "generic-debit", basePriority = 50))
        add(withoutCurrency(Direction.IN, CREDIT_KEYWORDS, "generic-credit-nocur", priority = 30))
        add(withoutCurrency(Direction.OUT, DEBIT_KEYWORDS, "generic-debit-nocur", priority = 20))
    }

    /**
     * Sender-scoped rules, tried before the generic ones.
     *
     * These are templates showing the extension point. They are intentionally narrower
     * than the generic rules -- a rule that only fires for one sender can afford to be
     * precise about merchant placement and phrasing.
     */
    private fun bankSpecific(): List<ParseRule> = listOf(
        ParseRule(
            id = "cib-card-transaction-en",
            bank = "CIB",
            direction = Direction.OUT,
            senderPattern = Regex("""CIB""", RegexOption.IGNORE_CASE),
            bodyPattern = Regex(
                """\b(?:purchase|pos)\s+transaction\s+(?:with\s+amount|of|for)\s+""" +
                    """$CURRENCY\s*$AMOUNT""",
                REGEX_OPTIONS,
            ),
            priority = 100,
        ),
        ParseRule(
            id = "nbe-debit-ar",
            bank = "NBE",
            direction = Direction.OUT,
            senderPattern = Regex("""NBE|الاهلي|الأهلي""", RegexOption.IGNORE_CASE),
            bodyPattern = Regex(
                """تم\s+خصم\s+مبلغ\s*$AMOUNT\s*$CURRENCY""",
                REGEX_OPTIONS,
            ),
            priority = 100,
        ),
    )

    /**
     * Builds the four orderings a bank might use for a keyword, a currency and an amount.
     *
     * The currency token is required to sit directly against the amount. That adjacency is
     * what keeps a lazy [GAP] honest: in "purchase on card ending 1234 of EGP 250.00" the
     * nearest run of digits after the keyword is the card number, but it is not preceded
     * by a currency, so the match skips past it to the real amount.
     */
    private fun generic(
        direction: Direction,
        keywords: String,
        idPrefix: String,
        basePriority: Int,
    ): List<ParseRule> = listOf(
        // "debited with EGP 250.00"
        rule("$idPrefix-kw-cur-amt", direction, """$keywords$GAP$CURRENCY\s*$AMOUNT""", basePriority),
        // "debited with 250.00 EGP"
        rule("$idPrefix-kw-amt-cur", direction, """$keywords$GAP$AMOUNT\s*$CURRENCY""", basePriority - 1),
        // "EGP 250.00 has been debited"
        rule("$idPrefix-cur-amt-kw", direction, """$CURRENCY\s*$AMOUNT$GAP$keywords""", basePriority - 2),
        // "250.00 EGP has been debited"
        rule("$idPrefix-amt-cur-kw", direction, """$AMOUNT\s*$CURRENCY$GAP$keywords""", basePriority - 3),
    )

    /** Last resort for messages that name no currency at all. */
    private fun withoutCurrency(
        direction: Direction,
        keywords: String,
        idPrefix: String,
        priority: Int,
    ): ParseRule = rule(idPrefix, direction, """$keywords$GAP$DECIMAL_AMOUNT""", priority)

    private fun rule(id: String, direction: Direction, pattern: String, priority: Int) = ParseRule(
        id = id,
        bank = "generic",
        direction = direction,
        bodyPattern = Regex(pattern, REGEX_OPTIONS),
        priority = priority,
    )
}
