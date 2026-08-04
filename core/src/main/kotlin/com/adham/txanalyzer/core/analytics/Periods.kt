package com.adham.txanalyzer.core.analytics

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.TemporalAdjusters

/** The three reporting windows the dashboard offers. */
enum class Granularity {
    DAILY,
    WEEKLY,
    MONTHLY,
}

/**
 * A half-open date range `[start, endExclusive)` that one bar of the chart covers.
 *
 * Half-open is not an implementation detail worth hiding: it is the only representation
 * that makes "the last day of the month" and "the first day of the next month" behave
 * correctly without off-by-one corrections at every call site.
 */
data class DateBucket(
    val start: LocalDate,
    val endExclusive: LocalDate,
) {
    init {
        require(start < endExclusive) { "bucket start $start must precede end $endExclusive" }
    }

    operator fun contains(date: LocalDate): Boolean = date >= start && date < endExclusive
}

/**
 * Maps instants onto reporting buckets.
 *
 * @param zone the device time zone. Every boundary is a wall-clock boundary for the user,
 *   not a UTC one -- a purchase at 1am Cairo time belongs to that day, not the previous one.
 * @param weekStart first day of the week. Defaults to Saturday, which is the Egyptian
 *   working week. Change it and the weekly view re-buckets with no other code affected.
 */
class BucketCalculator(
    private val zone: ZoneId,
    private val weekStart: DayOfWeek = DayOfWeek.SATURDAY,
) {

    fun toLocalDate(instant: Instant): LocalDate = instant.atZone(zone).toLocalDate()

    /** The first day of the bucket that [date] falls in. */
    fun startOf(date: LocalDate, granularity: Granularity): LocalDate = when (granularity) {
        Granularity.DAILY -> date
        Granularity.WEEKLY -> date.with(TemporalAdjusters.previousOrSame(weekStart))
        Granularity.MONTHLY -> date.withDayOfMonth(1)
    }

    private fun advance(date: LocalDate, granularity: Granularity): LocalDate = when (granularity) {
        Granularity.DAILY -> date.plusDays(1)
        Granularity.WEEKLY -> date.plusWeeks(1)
        Granularity.MONTHLY -> date.plusMonths(1)
    }

    /** The bucket containing [date]. */
    fun bucketFor(date: LocalDate, granularity: Granularity): DateBucket {
        val start = startOf(date, granularity)
        return DateBucket(start, advance(start, granularity))
    }

    fun bucketFor(instant: Instant, granularity: Granularity): DateBucket =
        bucketFor(toLocalDate(instant), granularity)

    /**
     * Every bucket touching the inclusive date range, oldest first.
     *
     * Buckets are produced even when they contain no transactions, so that a quiet week
     * shows as a gap in the chart rather than being silently collapsed away.
     */
    fun bucketsBetween(
        fromInclusive: LocalDate,
        toInclusive: LocalDate,
        granularity: Granularity,
    ): List<DateBucket> {
        require(fromInclusive <= toInclusive) {
            "range start $fromInclusive must not be after end $toInclusive"
        }
        val buckets = mutableListOf<DateBucket>()
        var cursor = startOf(fromInclusive, granularity)
        while (cursor <= toInclusive) {
            val next = advance(cursor, granularity)
            buckets += DateBucket(cursor, next)
            cursor = next
        }
        return buckets
    }

    /** The last [count] buckets ending with the one containing [anchor]. */
    fun trailingBuckets(
        anchor: LocalDate,
        granularity: Granularity,
        count: Int,
    ): List<DateBucket> {
        require(count > 0) { "count must be positive, was $count" }
        var start = startOf(anchor, granularity)
        repeat(count - 1) {
            start = when (granularity) {
                Granularity.DAILY -> start.minusDays(1)
                Granularity.WEEKLY -> start.minusWeeks(1)
                Granularity.MONTHLY -> start.minusMonths(1)
            }
        }
        return bucketsBetween(start, anchor, granularity)
    }
}
