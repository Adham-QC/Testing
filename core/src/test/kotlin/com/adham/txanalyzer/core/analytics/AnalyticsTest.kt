package com.adham.txanalyzer.core.analytics

import com.adham.txanalyzer.core.model.AggregatableTransaction
import com.adham.txanalyzer.core.model.Direction
import com.google.common.truth.Truth.assertThat
import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.junit.jupiter.api.Test

private data class Txn(
    override val amountMinor: Long,
    override val direction: Direction,
    override val occurredAt: Instant,
) : AggregatableTransaction

class BucketCalculatorTest {

    private val cairo: ZoneId = ZoneId.of("Africa/Cairo")
    private val calculator = BucketCalculator(cairo)

    @Test
    fun `daily bucket is the calendar day in the device time zone`() {
        // 23:30 UTC on the 3rd is 01:30 on the 4th in Cairo (UTC+2). Bucketing in UTC
        // would file this purchase under the wrong day.
        val lateNightCairo = Instant.parse("2026-08-03T23:30:00Z")

        val bucket = calculator.bucketFor(lateNightCairo, Granularity.DAILY)

        assertThat(bucket.start).isEqualTo(LocalDate.of(2026, 8, 4))
        assertThat(bucket.endExclusive).isEqualTo(LocalDate.of(2026, 8, 5))
    }

    @Test
    fun `weekly buckets start on saturday by default`() {
        // 2026-08-04 is a Tuesday; the Egyptian week containing it opened on Saturday the 1st.
        val bucket = calculator.bucketFor(LocalDate.of(2026, 8, 4), Granularity.WEEKLY)

        assertThat(bucket.start.dayOfWeek).isEqualTo(DayOfWeek.SATURDAY)
        assertThat(bucket.start).isEqualTo(LocalDate.of(2026, 8, 1))
        assertThat(bucket.endExclusive).isEqualTo(LocalDate.of(2026, 8, 8))
    }

    @Test
    fun `week start is configurable`() {
        val mondayWeeks = BucketCalculator(cairo, weekStart = DayOfWeek.MONDAY)

        val bucket = mondayWeeks.bucketFor(LocalDate.of(2026, 8, 4), Granularity.WEEKLY)

        assertThat(bucket.start).isEqualTo(LocalDate.of(2026, 8, 3))
    }

    @Test
    fun `a saturday belongs to the week it opens`() {
        val bucket = calculator.bucketFor(LocalDate.of(2026, 8, 1), Granularity.WEEKLY)

        assertThat(bucket.start).isEqualTo(LocalDate.of(2026, 8, 1))
    }

    @Test
    fun `monthly bucket spans the whole calendar month`() {
        val bucket = calculator.bucketFor(LocalDate.of(2026, 2, 17), Granularity.MONTHLY)

        assertThat(bucket.start).isEqualTo(LocalDate.of(2026, 2, 1))
        assertThat(bucket.endExclusive).isEqualTo(LocalDate.of(2026, 3, 1))
    }

    @Test
    fun `monthly buckets handle a leap february`() {
        val bucket = calculator.bucketFor(LocalDate.of(2028, 2, 29), Granularity.MONTHLY)

        assertThat(bucket.start).isEqualTo(LocalDate.of(2028, 2, 1))
        assertThat(bucket.endExclusive).isEqualTo(LocalDate.of(2028, 3, 1))
        assertThat(LocalDate.of(2028, 2, 29) in bucket).isTrue()
    }

    @Test
    fun `buckets between covers the range inclusively and leaves no gaps`() {
        val buckets = calculator.bucketsBetween(
            LocalDate.of(2026, 8, 1),
            LocalDate.of(2026, 8, 5),
            Granularity.DAILY,
        )

        assertThat(buckets).hasSize(5)
        buckets.zipWithNext().forEach { (earlier, later) ->
            assertThat(earlier.endExclusive).isEqualTo(later.start)
        }
    }

    @Test
    fun `buckets between includes the partial bucket at each end`() {
        // The range opens mid-week and closes mid-week; both partial weeks must appear.
        val buckets = calculator.bucketsBetween(
            LocalDate.of(2026, 8, 4),
            LocalDate.of(2026, 8, 12),
            Granularity.WEEKLY,
        )

        assertThat(buckets).hasSize(2)
        assertThat(buckets.first().start).isEqualTo(LocalDate.of(2026, 8, 1))
        assertThat(buckets.last().start).isEqualTo(LocalDate.of(2026, 8, 8))
    }

    @Test
    fun `trailing buckets returns exactly the requested count ending at the anchor`() {
        val buckets = calculator.trailingBuckets(
            LocalDate.of(2026, 8, 4),
            Granularity.MONTHLY,
            count = 6,
        )

        assertThat(buckets).hasSize(6)
        assertThat(buckets.first().start).isEqualTo(LocalDate.of(2026, 3, 1))
        assertThat(buckets.last().start).isEqualTo(LocalDate.of(2026, 8, 1))
    }

    @Test
    fun `trailing monthly buckets cross a year boundary`() {
        val buckets = calculator.trailingBuckets(
            LocalDate.of(2026, 2, 10),
            Granularity.MONTHLY,
            count = 4,
        )

        assertThat(buckets.first().start).isEqualTo(LocalDate.of(2025, 11, 1))
    }
}

class AggregatorTest {

    private val cairo: ZoneId = ZoneId.of("Africa/Cairo")
    private val calculator = BucketCalculator(cairo)

    private fun at(date: String, hour: Int = 12): Instant =
        LocalDate.parse(date).atTime(hour, 0).atZone(cairo).toInstant()

    @Test
    fun `totals separate income from expense and keep both positive`() {
        val flow = Aggregator.total(
            listOf(
                Txn(2_000_000, Direction.IN, at("2026-08-01")),
                Txn(25_000, Direction.OUT, at("2026-08-02")),
                Txn(150_000, Direction.OUT, at("2026-08-03")),
            ),
        )

        assertThat(flow.incomeMinor).isEqualTo(2_000_000)
        assertThat(flow.expenseMinor).isEqualTo(175_000)
        assertThat(flow.netMinor).isEqualTo(1_825_000)
        assertThat(flow.transactionCount).isEqualTo(3)
    }

    @Test
    fun `net goes negative when spending exceeds income`() {
        val flow = Aggregator.total(
            listOf(
                Txn(10_000, Direction.IN, at("2026-08-01")),
                Txn(35_000, Direction.OUT, at("2026-08-01")),
            ),
        )

        assertThat(flow.netMinor).isEqualTo(-25_000)
    }

    @Test
    fun `empty input totals to zero rather than failing`() {
        assertThat(Aggregator.total(emptyList())).isEqualTo(MoneyFlow.EMPTY)
    }

    @Test
    fun `bucketing keeps empty buckets so quiet days show as gaps`() {
        val buckets = calculator.bucketsBetween(
            LocalDate.of(2026, 8, 1),
            LocalDate.of(2026, 8, 3),
            Granularity.DAILY,
        )

        val series = Aggregator.byBucket(
            transactions = listOf(Txn(25_000, Direction.OUT, at("2026-08-02"))),
            buckets = buckets,
            calculator = calculator,
        )

        assertThat(series).hasSize(3)
        assertThat(series[0].flow).isEqualTo(MoneyFlow.EMPTY)
        assertThat(series[1].flow.expenseMinor).isEqualTo(25_000)
        assertThat(series[2].flow).isEqualTo(MoneyFlow.EMPTY)
    }

    @Test
    fun `transactions outside the window are dropped rather than folded into an edge bucket`() {
        val buckets = calculator.bucketsBetween(
            LocalDate.of(2026, 8, 2),
            LocalDate.of(2026, 8, 3),
            Granularity.DAILY,
        )

        val series = Aggregator.byBucket(
            transactions = listOf(
                Txn(99_999, Direction.OUT, at("2026-07-15")),
                Txn(25_000, Direction.OUT, at("2026-08-02")),
                Txn(88_888, Direction.OUT, at("2026-09-01")),
            ),
            buckets = buckets,
            calculator = calculator,
        )

        val total = series.fold(MoneyFlow.EMPTY) { acc, it -> acc + it.flow }
        assertThat(total.expenseMinor).isEqualTo(25_000)
        assertThat(total.transactionCount).isEqualTo(1)
    }

    @Test
    fun `weekly bucketing groups a whole egyptian week together`() {
        val buckets = calculator.trailingBuckets(
            LocalDate.of(2026, 8, 7),
            Granularity.WEEKLY,
            count = 1,
        )

        val series = Aggregator.byBucket(
            transactions = listOf(
                Txn(10_000, Direction.OUT, at("2026-08-01")), // Saturday, week opens
                Txn(20_000, Direction.OUT, at("2026-08-07")), // Friday, week closes
                Txn(30_000, Direction.OUT, at("2026-08-08")), // next Saturday, excluded
            ),
            buckets = buckets,
            calculator = calculator,
        )

        assertThat(series).hasSize(1)
        assertThat(series.single().flow.expenseMinor).isEqualTo(30_000)
        assertThat(series.single().flow.transactionCount).isEqualTo(2)
    }

    @Test
    fun `bucketing an empty bucket list returns nothing`() {
        val series = Aggregator.byBucket(
            transactions = listOf(Txn(1, Direction.IN, at("2026-08-02"))),
            buckets = emptyList(),
            calculator = calculator,
        )

        assertThat(series).isEmpty()
    }
}
