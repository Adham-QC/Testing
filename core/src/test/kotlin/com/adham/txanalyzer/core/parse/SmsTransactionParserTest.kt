package com.adham.txanalyzer.core.parse

import com.adham.txanalyzer.core.model.Direction
import com.adham.txanalyzer.core.model.SmsMessage
import com.google.common.truth.Truth.assertThat
import java.time.Instant
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test

/**
 * The corpus.
 *
 * Every message format the parser is expected to handle lives here next to its expected
 * result. When a message from your bank is not recognised, add it to [Recognised] with the
 * numbers it should produce, watch it fail, then add the rule that makes it pass.
 */
class SmsTransactionParserTest {

    private val parser = SmsTransactionParser()
    private val receivedAt: Instant = Instant.parse("2026-08-04T10:15:30Z")

    private fun parse(body: String, sender: String = "CIB") =
        parser.parse(SmsMessage(sender = sender, body = body, receivedAt = receivedAt))

    @Nested
    @DisplayName("messages that are transactions")
    inner class Recognised {

        @Test
        fun `cib english purchase`() {
            val result = parse(
                "Dear Customer, a purchase transaction with amount EGP 250.00 has been " +
                    "performed on your card ending with 1234 at CARREFOUR MAADI. " +
                    "Available balance is EGP 5,000.00",
            )

            assertThat(result).isNotNull()
            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.OUT)
            assertThat(result.amountMinor).isEqualTo(25_000)
            assertThat(result.currency).isEqualTo("EGP")
            assertThat(result.cardLast4).isEqualTo("1234")
            assertThat(result.merchant).isEqualTo("CARREFOUR MAADI")
            assertThat(result.balanceAfterMinor).isEqualTo(500_000)
            assertThat(result.occurredAt).isEqualTo(receivedAt)
        }

        @Test
        fun `salary credited to account`() {
            val result = parse(
                "Your account has been credited with EGP 20,000.00 - Salary. " +
                    "Available balance EGP 25,000.00",
            )

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.IN)
            assertThat(result.amountMinor).isEqualTo(2_000_000)
            assertThat(result.balanceAfterMinor).isEqualTo(2_500_000)
        }

        @Test
        fun `atm withdrawal with masked card`() {
            val result = parse("ATM withdrawal of EGP 1,500.00 from card **5678. Balance: EGP 3,500.00")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.OUT)
            assertThat(result.amountMinor).isEqualTo(150_000)
            assertThat(result.cardLast4).isEqualTo("5678")
            assertThat(result.balanceAfterMinor).isEqualTo(350_000)
        }

        @Test
        fun `amount written before the currency`() {
            val result = parse("250.00 EGP has been debited from your card ending 1234")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.OUT)
            assertThat(result.amountMinor).isEqualTo(25_000)
        }

        @Test
        fun `arabic debit from nbe`() {
            val result = parse(
                body = "تم خصم مبلغ ٢٥٠٫٠٠ جنيه من بطاقتك المنتهية بـ ١٢٣٤",
                sender = "NBE",
            )

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.OUT)
            assertThat(result.amountMinor).isEqualTo(25_000)
            assertThat(result.currency).isEqualTo("EGP")
            assertThat(result.cardLast4).isEqualTo("1234")
        }

        @Test
        fun `arabic deposit`() {
            val result = parse(body = "تم إيداع مبلغ ٢٠٬٠٠٠٫٠٠ جنيه في حسابك", sender = "NBE")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.IN)
            assertThat(result.amountMinor).isEqualTo(2_000_000)
        }

        @Test
        fun `refund counts as incoming`() {
            val result = parse("A refund of EGP 99.99 has been credited to your card ending with 1234.")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.IN)
            assertThat(result.amountMinor).isEqualTo(9_999)
        }

        @Test
        fun `falls back to the default currency when none is named`() {
            val result = parse("Purchase of 75.50 on card ending 9012")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.OUT)
            assertThat(result.amountMinor).isEqualTo(7_550)
            assertThat(result.currency).isEqualTo("EGP")
            assertThat(result.cardLast4).isEqualTo("9012")
        }

        @Test
        fun `foreign currency is preserved rather than assumed to be pounds`() {
            val result = parse("USD 100.00 was debited from your card ending 1234")

            requireNotNull(result)
            assertThat(result.currency).isEqualTo("USD")
            assertThat(result.amountMinor).isEqualTo(10_000)
        }

        @Test
        fun `three-decimal currency uses the right minor unit`() {
            val result = parse("KWD 1.234 was debited from your card ending 1234")

            requireNotNull(result)
            assertThat(result.currency).isEqualTo("KWD")
            // 1.234 KWD is 1234 fils. Assuming two decimals would report it as 123.
            assertThat(result.amountMinor).isEqualTo(1_234)
        }

        @Test
        fun `records which rule produced the result`() {
            val result = parse("ATM withdrawal of EGP 1,500.00 from card **5678")

            requireNotNull(result)
            assertThat(result.ruleId).isNotEmpty()
        }
    }

    @Nested
    @DisplayName("direction must not be flipped by the words 'debit card' and 'credit card'")
    inner class CardWordingTraps {

        @Test
        fun `money arriving on a debit card is income`() {
            val result = parse("Your debit card ending 1234 has been credited with EGP 500.00")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.IN)
            assertThat(result.amountMinor).isEqualTo(50_000)
        }

        @Test
        fun `money leaving a credit card is an expense`() {
            val result = parse("EGP 500.00 has been debited from your credit card ending 5678")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.OUT)
            assertThat(result.amountMinor).isEqualTo(50_000)
            assertThat(result.cardLast4).isEqualTo("5678")
        }
    }

    @Nested
    @DisplayName("the closing balance is never mistaken for the transaction amount")
    inner class BalanceConfusion {

        @Test
        fun `picks the transaction amount when both numbers are present`() {
            val result = parse("Purchase EGP 250.00. Available balance EGP 5,000.00")

            requireNotNull(result)
            assertThat(result.amountMinor).isEqualTo(25_000)
            assertThat(result.balanceAfterMinor).isEqualTo(500_000)
        }

        @Test
        fun `refuses to invent an amount from a balance alone`() {
            // The only number here is the balance. Reporting a 5,000 purchase would be
            // far worse than reporting nothing.
            assertThat(parse("Your balance is EGP 5,000.00 after your purchase")).isNull()
        }
    }

    @Nested
    @DisplayName("messages that must never become transactions")
    inner class Rejected {

        @Test
        fun `one time password`() {
            assertThat(parse("Your OTP is 123456. Do not share it with anyone.")).isNull()
        }

        @Test
        fun `arabic one time password`() {
            assertThat(parse("رمز التحقق الخاص بك هو ١٢٣٤٥٦")).isNull()
        }

        @Test
        fun `marketing`() {
            assertThat(
                parse("Congratulations! A special offer just for you: apply now for an EGP 50,000.00 loan."),
            ).isNull()
        }

        @Test
        fun `declined transaction`() {
            assertThat(
                parse("Your purchase of EGP 250.00 at CARREFOUR was declined due to insufficient funds."),
            ).isNull()
        }

        @Test
        fun `balance enquiry with no transaction`() {
            assertThat(parse("Your available balance is EGP 5,000.00 as of 04/08/2026.")).isNull()
        }

        @Test
        fun `credit card statement notice`() {
            assertThat(parse("Your credit card statement is ready. Total due EGP 3,200.00")).isNull()
        }

        @Test
        fun `ordinary personal message`() {
            assertThat(parse("Hey, can you send me 200 pounds tomorrow?", sender = "+201000000000")).isNull()
        }

        @Test
        fun `empty body`() {
            assertThat(parse("   ")).isNull()
        }
    }

    @Nested
    @DisplayName("sender scoping")
    inner class SenderScoping {

        @Test
        fun `a sender-scoped rule does not fire for a different sender`() {
            // The Arabic NBE rule is scoped to NBE. Sent from another bank the generic
            // rules must still handle it, and still get the direction right.
            val result = parse("تم خصم مبلغ ٢٥٠٫٠٠ جنيه من بطاقتك", sender = "QNB")

            requireNotNull(result)
            assertThat(result.direction).isEqualTo(Direction.OUT)
            assertThat(result.amountMinor).isEqualTo(25_000)
            assertThat(result.ruleId).doesNotContain("nbe")
        }
    }

    @Nested
    @DisplayName("rule set integrity")
    inner class RuleSet {

        @Test
        fun `every rule id is unique`() {
            val ids = ParseRules.DEFAULT.map { it.id }
            assertThat(ids).containsNoDuplicates()
        }

        @Test
        fun `rule set is not empty`() {
            assertThat(ParseRules.DEFAULT).isNotEmpty()
        }
    }
}
