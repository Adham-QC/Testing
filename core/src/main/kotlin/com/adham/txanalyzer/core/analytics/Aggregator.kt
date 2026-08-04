package com.adham.txanalyzer.core.analytics

import com.adham.txanalyzer.core.model.AggregatableTransaction
import com.adham.txanalyzer.core.model.Direction

/**
 * Money in and money out over some window. Both figures are non-negative minor units;
 * the sign lives in [netMinor].
 */
data class MoneyFlow(
    val incomeMinor: Long = 0L,
    val expenseMinor: Long = 0L,
    val transactionCount: Int = 0,
) {
    val netMinor: Long get() = incomeMinor - expenseMinor

    operator fun plus(other: MoneyFlow): MoneyFlow = MoneyFlow(
        incomeMinor = incomeMinor + other.incomeMinor,
        expenseMinor = expenseMinor + other.expenseMinor,
        transactionCount = transactionCount + other.transactionCount,
    )

    companion object {
        val EMPTY = MoneyFlow()
    }
}

/** One chart bar: a bucket and what happened in it. */
data class BucketFlow(
    val bucket: DateBucket,
    val flow: MoneyFlow,
)

/**
 * Rolls transactions up into totals and per-bucket series.
 *
 * The app also computes the headline totals in SQL, which is faster over a long history.
 * This exists because the chart needs a dense series -- including the empty buckets SQL
 * `GROUP BY` will not produce -- and because arithmetic that decides what the user
 * believes about their money should be covered by tests that run without a device.
 */
object Aggregator {

    fun total(transactions: Iterable<AggregatableTransaction>): MoneyFlow =
        transactions.fold(MoneyFlow.EMPTY) { acc, transaction -> acc + flowOf(transaction) }

    private fun flowOf(transaction: AggregatableTransaction): MoneyFlow = when (transaction.direction) {
        Direction.IN -> MoneyFlow(incomeMinor = transaction.amountMinor, transactionCount = 1)
        Direction.OUT -> MoneyFlow(expenseMinor = transaction.amountMinor, transactionCount = 1)
    }

    /**
     * Distributes [transactions] across [buckets], preserving bucket order and keeping
     * empty buckets in the result.
     *
     * Transactions outside every bucket are dropped rather than folded into the nearest
     * one; the caller controls the window, and quietly widening it would misreport the
     * period the user asked for.
     */
    fun byBucket(
        transactions: Iterable<AggregatableTransaction>,
        buckets: List<DateBucket>,
        calculator: BucketCalculator,
    ): List<BucketFlow> {
        if (buckets.isEmpty()) return emptyList()

        val accumulator = LinkedHashMap<DateBucket, MoneyFlow>(buckets.size)
        buckets.forEach { accumulator[it] = MoneyFlow.EMPTY }

        for (transaction in transactions) {
            val date = calculator.toLocalDate(transaction.occurredAt)
            val bucket = buckets.firstOrNull { date in it } ?: continue
            accumulator[bucket] = accumulator.getValue(bucket) + flowOf(transaction)
        }

        return buckets.map { BucketFlow(it, accumulator.getValue(it)) }
    }
}
