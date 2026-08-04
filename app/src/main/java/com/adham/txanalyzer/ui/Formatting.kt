package com.adham.txanalyzer.ui

import com.adham.txanalyzer.core.analytics.DateBucket
import com.adham.txanalyzer.core.analytics.Granularity
import com.adham.txanalyzer.core.money.Amounts
import com.adham.txanalyzer.core.money.Currencies
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Display helpers shared by every screen. */
object Format {

    private val dayMonth = DateTimeFormatter.ofPattern("d MMM", Locale.getDefault())
    private val dayMonthYear = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.getDefault())
    private val month = DateTimeFormatter.ofPattern("MMM", Locale.getDefault())
    private val monthYear = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.getDefault())
    private val dayMonthTime = DateTimeFormatter.ofPattern("d MMM, HH:mm", Locale.getDefault())

    fun money(minor: Long, currency: String = Currencies.DEFAULT): String =
        "$currency ${Amounts.formatMinor(minor, Currencies.fractionDigits(currency))}"

    /** Signed, for the net figure, where the direction of the total is the point. */
    fun signedMoney(minor: Long, currency: String = Currencies.DEFAULT): String {
        val sign = if (minor > 0) "+" else ""
        return "$sign${money(minor, currency)}"
    }

    fun timestamp(instant: Instant, zone: ZoneId): String =
        dayMonthTime.format(instant.atZone(zone))

    /** Short label for a chart axis, where horizontal space is scarce. */
    fun bucketTick(bucket: DateBucket, granularity: Granularity): String = when (granularity) {
        Granularity.DAILY -> bucket.start.dayOfMonth.toString()
        Granularity.WEEKLY -> dayMonth.format(bucket.start)
        Granularity.MONTHLY -> month.format(bucket.start)
    }

    /** Full label for the currently selected period, shown above the totals. */
    fun bucketTitle(bucket: DateBucket, granularity: Granularity): String = when (granularity) {
        Granularity.DAILY -> dayMonthYear.format(bucket.start)
        Granularity.WEEKLY ->
            "${dayMonth.format(bucket.start)} - ${dayMonth.format(bucket.endExclusive.minusDays(1))}"
        Granularity.MONTHLY -> monthYear.format(bucket.start)
    }

    fun granularityLabel(granularity: Granularity): String = when (granularity) {
        Granularity.DAILY -> "Day"
        Granularity.WEEKLY -> "Week"
        Granularity.MONTHLY -> "Month"
    }
}
