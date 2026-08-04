package com.adham.txanalyzer.core.money

import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.math.absoluteValue

/**
 * Parsing and formatting of monetary amounts as **minor units** (piastres, cents).
 *
 * Bank SMS text is messy: it mixes ASCII and Arabic-Indic digits, uses either `.` or `,`
 * for grouping, and sprinkles non-breaking spaces around. Everything here funnels that
 * into an exact [Long]; [BigDecimal] is used for the conversion so no binary floating
 * point ever touches a balance.
 */
object Amounts {

    private const val ARABIC_INDIC_ZERO = '٠' // ٠
    private const val ARABIC_INDIC_NINE = '٩' // ٩
    private const val EXTENDED_ARABIC_INDIC_ZERO = '۰' // ۰
    private const val EXTENDED_ARABIC_INDIC_NINE = '۹' // ۹
    private const val ARABIC_DECIMAL_SEPARATOR = '٫' // ٫
    private const val ARABIC_THOUSANDS_SEPARATOR = '٬' // ٬
    private const val NARROW_NO_BREAK_SPACE = ' '
    private const val NO_BREAK_SPACE = ' '
    private const val ARABIC_LETTER_MARK = '؜'
    private val BIDI_MARKS = charArrayOf('‎', '‏', '‪', '‫', '‬', ARABIC_LETTER_MARK)

    /** Digits per thousands group. Also, not coincidentally, the precision of a dinar. */
    private const val GROUP_SIZE = 3

    /**
     * A permissive regex fragment for "something that looks like a number", intended to be
     * embedded in the parse rules. Deliberately loose -- [parseToMinor] is the real
     * validator, and a rule that captures junk simply yields null and falls through to the
     * next rule.
     */
    const val NUMBER_PATTERN: String = """\d[\d.,]*\d|\d"""

    /**
     * Converts Arabic-Indic and extended Arabic-Indic digits to ASCII, and the Arabic
     * decimal/thousands separators to `.` and `,`. Bidi control marks are dropped.
     *
     * Applied once to the whole message body before any pattern matching, so every
     * downstream regex only has to deal with ASCII digits.
     */
    fun normalizeDigits(input: String): String = buildString(input.length) {
        for (ch in input) {
            when (ch) {
                in ARABIC_INDIC_ZERO..ARABIC_INDIC_NINE -> append('0' + (ch - ARABIC_INDIC_ZERO))
                in EXTENDED_ARABIC_INDIC_ZERO..EXTENDED_ARABIC_INDIC_NINE ->
                    append('0' + (ch - EXTENDED_ARABIC_INDIC_ZERO))
                ARABIC_DECIMAL_SEPARATOR -> append('.')
                ARABIC_THOUSANDS_SEPARATOR -> append(',')
                in BIDI_MARKS -> Unit
                else -> append(ch)
            }
        }
    }

    /**
     * Parses a raw amount token into minor units, or returns null if it is not a number.
     *
     * Separator disambiguation, in order:
     * 1. Both `.` and `,` present -- the **rightmost** one is the decimal separator
     *    (`1,234.56` and `1.234,56` both parse correctly).
     * 2. One separator, appearing more than once -- it is a grouping separator (`1,234,567`).
     * 3. One separator, appearing once, decided by the length of the tail after it:
     *    - 1 or 2 digits -> decimal, so `250.5` is 250.50;
     *    - exactly 3 digits -> **grouping**, so `1,500` and `1.500` are both 1500 --
     *      unless [fractionDigits] is also 3, in which case a three-digit tail is exactly
     *      the currency's precision and reads as decimal (`1.234` KWD is 1234 fils);
     *    - 4 or more digits -> decimal, because thousands groups are never longer than 3;
     *    - none -> a trailing separator, ignored.
     *
     * Rule 3's three-digit case is the only judgement call, and it is why this function
     * needs to know the currency. Egyptian bank formatting writes thousands as `1,500.00`,
     * so a bare three-digit tail is a group; Kuwaiti dinars carry three decimals, so there
     * the same shape is the fractional part. Guessing one convention for both would inflate
     * or deflate amounts by 1000x.
     */
    fun parseToMinor(raw: String, fractionDigits: Int = 2): Long? {
        require(fractionDigits >= 0) { "fractionDigits must not be negative" }

        val cleaned = normalizeDigits(raw)
            .filterNot { it.isWhitespace() || it == NO_BREAK_SPACE || it == NARROW_NO_BREAK_SPACE }
        if (cleaned.isEmpty()) return null
        // Reject anything that is not purely digits and separators, so that tokens like
        // "12/08" or "1234-5678" never masquerade as amounts.
        if (cleaned.any { !it.isDigit() && it != '.' && it != ',' }) return null
        if (cleaned.none { it.isDigit() }) return null

        val separatorIndex = decimalSeparatorIndex(cleaned, fractionDigits)
        val canonical = if (separatorIndex != null) {
            val whole = cleaned.take(separatorIndex).filter { it.isDigit() }
            val fraction = cleaned.substring(separatorIndex + 1).filter { it.isDigit() }
            "${whole.ifEmpty { "0" }}.$fraction"
        } else {
            cleaned.filter { it.isDigit() }
        }

        return runCatching {
            BigDecimal(canonical)
                .movePointRight(fractionDigits)
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact()
        }.getOrNull()
    }

    private fun decimalSeparatorIndex(cleaned: String, fractionDigits: Int): Int? {
        val lastDot = cleaned.lastIndexOf('.')
        val lastComma = cleaned.lastIndexOf(',')
        if (lastDot < 0 && lastComma < 0) return null

        // Rule 1: both kinds present -- the rightmost wins.
        if (lastDot >= 0 && lastComma >= 0) return maxOf(lastDot, lastComma)

        val index = maxOf(lastDot, lastComma)
        val separator = cleaned[index]

        // Rule 2: repeated separator is always grouping.
        if (cleaned.count { it == separator } > 1) return null

        // Rule 3: decide by the length of the tail.
        val tailLength = cleaned.length - index - 1
        return when {
            tailLength == 0 -> null
            tailLength == GROUP_SIZE && fractionDigits != GROUP_SIZE -> null
            else -> index
        }
    }

    /**
     * Renders minor units for display, e.g. `1234567` -> `"12,345.67"`.
     *
     * The currency code is not included; callers place it themselves so that the UI can
     * lay out the symbol and the number independently.
     */
    fun formatMinor(minor: Long, fractionDigits: Int = 2): String {
        val negative = minor < 0
        val digits = minor.absoluteValue.toString().padStart(fractionDigits + 1, '0')
        val whole = digits.dropLast(fractionDigits).ifEmpty { "0" }
        val fraction = digits.takeLast(fractionDigits)

        val grouped = whole.reversed().chunked(3).joinToString(",").reversed()
        val sign = if (negative) "-" else ""
        return if (fractionDigits == 0) "$sign$grouped" else "$sign$grouped.$fraction"
    }
}
