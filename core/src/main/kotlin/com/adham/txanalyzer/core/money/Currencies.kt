package com.adham.txanalyzer.core.money

/**
 * Recognises the currency tokens Egyptian banks actually put in SMS text.
 *
 * `EGP`, `LE`, `L.E.` and `ج.م` all mean the same thing and are folded to the ISO code.
 */
object Currencies {

    const val DEFAULT: String = "EGP"

    /**
     * Regex fragment matching any known currency token. Ordered longest-first so that
     * `L.E.` is preferred over a bare `L`, and the multi-character Arabic forms win over
     * their prefixes.
     *
     * Every latin-alphabet alternative is word-anchored. Without the leading `\b`, the
     * `LE` alias matches the tail of ordinary words -- "SALE 250" would otherwise be read
     * as 250 pounds.
     */
    const val PATTERN: String =
        """(?:\bEGP\b|\bE\.G\.P\b|\bL\.E\.?|\bLE\b|جنيها|جنيه|ج\.م\.?|\bUSD\b|\bUS\$|""" +
            """\bEUR\b|\bGBP\b|\bSAR\b|\bAED\b|\bKWD\b|\$|€|£)"""

    private val ALIASES: Map<String, String> = mapOf(
        "EGP" to "EGP",
        "EGP." to "EGP",
        "E.G.P" to "EGP",
        "EG P" to "EGP",
        "LE" to "EGP",
        "L.E" to "EGP",
        "L.E." to "EGP",
        "جنيه" to "EGP",
        "جنيها" to "EGP",
        "ج.م" to "EGP",
        "ج.م." to "EGP",
        "USD" to "USD",
        "US$" to "USD",
        "$" to "USD",
        "EUR" to "EUR",
        "€" to "EUR",
        "GBP" to "GBP",
        "£" to "GBP",
        "SAR" to "SAR",
        "AED" to "AED",
        "KWD" to "KWD",
    )

    private val DETECTION_REGEX = Regex(PATTERN, RegexOption.IGNORE_CASE)

    /** Folds a matched currency token to its ISO 4217 code, or null if unrecognised. */
    fun normalize(token: String): String? {
        val trimmed = token.trim().trim('.', ' ')
        ALIASES[trimmed.uppercase()]?.let { return it }
        ALIASES[trimmed]?.let { return it }
        return null
    }

    /** Finds the first currency token anywhere in the body, for rules that do not capture one. */
    fun detect(body: String): String? =
        DETECTION_REGEX.find(body)?.value?.let(::normalize)

    /**
     * Minor-unit exponent. Every currency this app is likely to meet uses 2, but KWD uses 3
     * and getting that wrong would silently inflate amounts by 10x.
     */
    fun fractionDigits(currency: String): Int = when (currency.uppercase()) {
        "KWD", "BHD", "OMR", "TND", "JOD" -> 3
        "JPY", "KRW" -> 0
        else -> 2
    }
}
