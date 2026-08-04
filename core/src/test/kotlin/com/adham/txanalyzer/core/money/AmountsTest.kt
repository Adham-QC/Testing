package com.adham.txanalyzer.core.money

import com.google.common.truth.Truth.assertThat
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource

class AmountsTest {

    @ParameterizedTest(name = "\"{0}\" -> {1} minor units")
    @CsvSource(
        // Plain
        "'250.00', 25000",
        "'250', 25000",
        "'0.01', 1",
        "'0', 0",
        // Grouping
        "'1,234.56', 123456",
        "'12,345,678.90', 1234567890",
        "'1,500', 150000",
        // Rule 3: a lone separator with a three digit tail is grouping, not decimals.
        "'1.500', 150000",
        // Rule 1: rightmost separator wins when both appear.
        "'1.234,56', 123456",
        // One or two decimal places.
        "'250.5', 25050",
        "'250,5', 25050",
    )
    fun `parses amount formats to exact minor units`(input: String, expected: Long) {
        assertThat(Amounts.parseToMinor(input)).isEqualTo(expected)
    }

    @ParameterizedTest(name = "\"{0}\" is not an amount")
    @ValueSource(
        strings = [
            "",
            "   ",
            "abc",
            "EGP",
            "12/08/2026",
            "1234-5678",
            "12:30",
            "1e5",
            "-",
            ".",
        ],
    )
    fun `rejects tokens that are not numbers`(input: String) {
        assertThat(Amounts.parseToMinor(input)).isNull()
    }

    @Test
    fun `normalises arabic-indic digits`() {
        assertThat(Amounts.normalizeDigits("٢٥٠٫٧٥")).isEqualTo("250.75")
        assertThat(Amounts.parseToMinor("٢٥٠٫٧٥")).isEqualTo(25075)
    }

    @Test
    fun `normalises extended arabic-indic digits`() {
        assertThat(Amounts.parseToMinor("۱۲۳۴")).isEqualTo(123400)
    }

    @Test
    fun `normalises arabic thousands separator`() {
        assertThat(Amounts.parseToMinor("١٢٬٣٤٥٫٦٧")).isEqualTo(1234567)
    }

    @Test
    fun `tolerates non-breaking and narrow spaces`() {
        assertThat(Amounts.parseToMinor("1 234.56")).isEqualTo(123456)
        assertThat(Amounts.parseToMinor("1 234.56")).isEqualTo(123456)
    }

    @Test
    fun `strips bidi control marks that surround amounts in mixed arabic text`() {
        assertThat(Amounts.parseToMinor("‏250.00‎")).isEqualTo(25000)
    }

    @Test
    fun `honours currencies that do not use two decimals`() {
        // 3 decimals: 1.234 KWD is 1234 fils, not 123 and change.
        assertThat(Amounts.parseToMinor("1.234", fractionDigits = 3)).isEqualTo(1234)
        // 0 decimals.
        assertThat(Amounts.parseToMinor("500", fractionDigits = 0)).isEqualTo(500)
    }

    @Test
    fun `does not lose precision on values that break binary floating point`() {
        // 0.1 + 0.2 territory. Any Double in the pipeline shows up here.
        assertThat(Amounts.parseToMinor("0.10")).isEqualTo(10)
        assertThat(Amounts.parseToMinor("0.20")).isEqualTo(20)
        assertThat(Amounts.parseToMinor("1234567890123.45")).isEqualTo(123456789012345)
    }

    @Test
    fun `rounds half up on over-precise values such as converted fx amounts`() {
        // A tail of four digits cannot be a thousands group, so it is read as decimals
        // and rounded to the currency's precision.
        assertThat(Amounts.parseToMinor("1.0050")).isEqualTo(101)
        assertThat(Amounts.parseToMinor("1.0049")).isEqualTo(100)
    }

    @Test
    fun `a three digit tail is a thousands group for a two decimal currency`() {
        // "1.234" in an EGP message means one thousand two hundred and thirty four
        // pounds, not one pound twenty three. The same text in a KWD message means the
        // opposite -- see the fractionDigits test above.
        assertThat(Amounts.parseToMinor("1.234")).isEqualTo(123_400)
        assertThat(Amounts.parseToMinor("1,234")).isEqualTo(123_400)
    }

    @Test
    fun `returns null instead of overflowing on absurd input`() {
        assertThat(Amounts.parseToMinor("9".repeat(40))).isNull()
    }

    @ParameterizedTest(name = "{0} minor units renders as {1}")
    @CsvSource(
        "0, '0.00'",
        "1, '0.01'",
        "25000, '250.00'",
        "123456, '1,234.56'",
        "1234567890, '12,345,678.90'",
        "-25000, '-250.00'",
    )
    fun `formats minor units for display`(minor: Long, expected: String) {
        assertThat(Amounts.formatMinor(minor)).isEqualTo(expected)
    }

    @Test
    fun `formatting round-trips through parsing`() {
        listOf(0L, 1L, 99L, 100L, 123456L, 98765432100L).forEach { minor ->
            assertThat(Amounts.parseToMinor(Amounts.formatMinor(minor))).isEqualTo(minor)
        }
    }
}
