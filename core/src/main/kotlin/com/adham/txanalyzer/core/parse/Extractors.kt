package com.adham.txanalyzer.core.parse

import com.adham.txanalyzer.core.money.Amounts
import com.adham.txanalyzer.core.money.Currencies

/**
 * Field extractors that run over the whole message body, independently of which
 * [ParseRule] matched.
 *
 * Keeping these separate from the rules is what stops the rule set from exploding: a rule
 * only has to locate the transaction amount and establish the direction. The card, the
 * balance and the merchant are then picked up by these shared extractors, so adding
 * support for a new bank phrasing is one rule, not one rule per field combination.
 *
 * All extractors assume the body has already been passed through [Amounts.normalizeDigits].
 */
internal object CardExtractor {

    /**
     * How many digits a masked tail may have.
     *
     * Four is the card convention, but accounts are masked differently: SAIB writes
     * "account ending xx10240", five digits behind two x's. Pinning this to exactly four
     * drops the account identifier entirely, and a transaction with no identifier is
     * excluded from every total -- so the salary would vanish from the numbers.
     */
    private const val TAIL = """(\d{4,6})"""

    private val PATTERNS: List<Regex> = listOf(
        // "ending with 1234", "ends in 1234", "ending 1234"
        Regex("""\bend(?:ing|s)?\s*(?:with|in)?\s*[:#]?\s*$TAIL\b""", RegexOption.IGNORE_CASE),
        // "**1234", "****1234"
        Regex("""\*{2,}\s*$TAIL\b"""),
        // "xx10240", "xxxx1234", "XXXX-1234". Two x's is a real masking style, not a typo.
        Regex("""[xX]{2,}[\s-]*$TAIL\b"""),
        // "card no. 1234", "card #1234", "card 1234"
        Regex("""\bcard\s*(?:no\.?|number|#)?\s*[:]?\s*$TAIL\b""", RegexOption.IGNORE_CASE),
        // "account ...1234"
        Regex("""\bacc(?:ount|t)?\.?\s*(?:no\.?|number)?\s*[:#]?\s*\.{2,}\s*$TAIL\b""", RegexOption.IGNORE_CASE),
        // Arabic: "المنتهية بـ 1234" / "المنتهيه ب1234"
        Regex("""المنتهي[ةه]\s*بـ?\s*$TAIL"""),
        // Arabic: "بطاقتك 1234"
        Regex("""بطاقت[كك]\s*(?:رقم)?\s*$TAIL"""),
    )

    fun extract(body: String): String? =
        PATTERNS.firstNotNullOfOrNull { it.find(body)?.groupValues?.getOrNull(1) }
}

/** The balance reported at the end of a transaction alert, with where it sat in the text. */
internal data class BalanceMatch(
    val minor: Long,
    /** Index range of the *amount* itself, used to stop a rule reading the balance as the amount. */
    val amountRange: IntRange,
)

internal object BalanceExtractor {

    private val PATTERNS: List<Regex> = listOf(
        Regex(
            """(?:available|current|remaining|new)?\s*\bbal(?:ance)?\b[^0-9]{0,25}?""" +
                """(?:${Currencies.PATTERN})?\s*(${Amounts.NUMBER_PATTERN})""",
            RegexOption.IGNORE_CASE,
        ),
        Regex(
            """(?:الرصيد|رصيد)(?:\s+\S+){0,3}?[^0-9]{0,15}?(${Amounts.NUMBER_PATTERN})""",
        ),
    )

    fun find(body: String): BalanceMatch? {
        for (pattern in PATTERNS) {
            val match = pattern.find(body) ?: continue
            val group = match.groups[1] ?: continue
            val minor = Amounts.parseToMinor(group.value) ?: continue
            return BalanceMatch(minor = minor, amountRange = group.range)
        }
        return null
    }
}

internal object MerchantExtractor {

    private val PATTERNS: List<Regex> = listOf(
        Regex("""\bat\s+([^.,;:\n]{2,40})""", RegexOption.IGNORE_CASE),
        Regex("""\b(?:to|from)\s+merchant\s+([^.,;:\n]{2,40})""", RegexOption.IGNORE_CASE),
        Regex("""لدى\s+([^.,;:\n]{2,40})"""),
    )

    /** Trailing connectives that get swept up by the greedy capture and are not part of a name. */
    private val TRAILING_NOISE = Regex(
        """\s+\b(?:on|for|using|with|dated?|at|بتاريخ|في)\b.*$""",
        RegexOption.IGNORE_CASE,
    )

    /** Dates and times must never be mistaken for a merchant name. */
    private val LOOKS_LIKE_DATE_OR_TIME = Regex("""^\s*\d{1,4}\s*[-/:.]""")

    fun extract(body: String): String? {
        for (pattern in PATTERNS) {
            val raw = pattern.find(body)?.groupValues?.getOrNull(1) ?: continue
            if (LOOKS_LIKE_DATE_OR_TIME.containsMatchIn(raw)) continue
            val cleaned = raw.replace(TRAILING_NOISE, "").trim().trim('-', '*', '#')
            // A merchant name has to contain a letter; "1234" or "5 00" is not a name.
            if (cleaned.length < 2 || cleaned.none { it.isLetter() }) continue
            return cleaned
        }
        return null
    }
}

/**
 * Messages that must never produce a transaction, checked before any rule runs.
 *
 * Banks send far more non-transactional SMS than transactional ones -- one-time passwords
 * above all -- and an OTP containing a six digit code is exactly the shape of text a loose
 * amount regex loves. Rejecting them up front is cheaper and safer than trying to make
 * every rule immune.
 */
internal object Rejections {

    private val PATTERNS: List<Regex> = listOf(
        Regex(
            """\b(?:otp|one[\s-]?time\s+(?:password|pin|code)|verification\s+code|""" +
                """activation\s+code|security\s+code|login\s+code|passcode|""" +
                """do\s+not\s+share|never\s+share)\b""",
            RegexOption.IGNORE_CASE,
        ),
        Regex("""رمز\s+(?:التحقق|التفعيل|الدخول)|كلمة\s+المرور|لا\s+تشارك"""),
        // Attempted-but-not-settled transactions. Without this, "Purchase of EGP 250
        // declined" trips the debit keyword and is counted as real spending.
        Regex(
            """\b(?:declined|unsuccessful|insufficient\s+(?:funds|balance)|""" +
                """(?:was|has\s+been)\s+rejected|could\s+not\s+be\s+(?:completed|processed)|""" +
                """(?:transaction|payment|purchase)\s+failed)\b""",
            RegexOption.IGNORE_CASE,
        ),
        Regex("""مرفوضة|لم\s+تتم|فشلت|رصيد\s+غير\s+كاف"""),
        // Marketing.
        Regex(
            """\b(?:congratulations|you\s+(?:have\s+)?won|special\s+offer|limited\s+offer|""" +
                """promo(?:tion|\s+code)?|discount\s+(?:up\s+to|of)|apply\s+now|""" +
                """click\s+(?:here|the\s+link)|unsubscribe)\b""",
            RegexOption.IGNORE_CASE,
        ),
        Regex("""تهانينا|عرض\s+خاص|اشترك\s+الآن"""),
    )

    fun isRejected(body: String): Boolean = PATTERNS.any { it.containsMatchIn(body) }
}
