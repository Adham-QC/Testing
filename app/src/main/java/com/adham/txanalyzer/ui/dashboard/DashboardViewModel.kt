package com.adham.txanalyzer.ui.dashboard

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.adham.txanalyzer.core.analytics.Aggregator
import com.adham.txanalyzer.core.analytics.BucketCalculator
import com.adham.txanalyzer.core.analytics.BucketFlow
import com.adham.txanalyzer.core.analytics.Granularity
import com.adham.txanalyzer.core.analytics.MoneyFlow
import com.adham.txanalyzer.data.SettingsStore
import com.adham.txanalyzer.ui.Format
import com.adham.txanalyzer.data.db.CardDao
import com.adham.txanalyzer.data.db.TransactionDao
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import javax.inject.Inject
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.stateIn

data class DashboardUiState(
    val granularity: Granularity = Granularity.MONTHLY,
    val periodTitle: String = "",
    val currentPeriod: MoneyFlow = MoneyFlow.EMPTY,
    val series: List<BucketFlow> = emptyList(),
    /** Transactions whose card could not be read; invisible to every total. */
    val unassignedCount: Int = 0,
    /** Cards seen but not yet marked debit or credit; also invisible to every total. */
    val unclassifiedCardCount: Int = 0,
    val loading: Boolean = true,
)

@HiltViewModel
class DashboardViewModel @Inject constructor(
    private val transactionDao: TransactionDao,
    private val cardDao: CardDao,
    settingsStore: SettingsStore,
) : ViewModel() {

    private val zone: ZoneId = ZoneId.systemDefault()
    private val calculator = BucketCalculator(zone, settingsStore.weekStart)

    private val granularity = MutableStateFlow(Granularity.MONTHLY)

    @OptIn(ExperimentalCoroutinesApi::class)
    val uiState: StateFlow<DashboardUiState> =
        // The default source participates in every query below, so a change to it has to
        // restart them the same way a change of granularity does.
        combine(granularity, cardDao.observeDefaultLast4()) { selected, default -> selected to default }
            .flatMapLatest { (selected, defaultLast4) ->
                val today = LocalDate.now(zone)
                val current = calculator.bucketFor(today, selected)
                val trend = calculator.trailingBuckets(today, selected, trendLength(selected))
                val windowStart = trend.first().start.toEpochMillis()
                val windowEnd = trend.last().endExclusive.toEpochMillis()

                combine(
                    transactionDao.observeTotals(
                        current.start.toEpochMillis(),
                        current.endExclusive.toEpochMillis(),
                        defaultLast4,
                    ),
                    transactionDao.observeCountedBetween(windowStart, windowEnd, defaultLast4),
                    transactionDao.observeUnassignedCount(defaultLast4),
                    cardDao.observeUnclassifiedCount(),
                ) { totals, windowTransactions, unassigned, unclassified ->
                    DashboardUiState(
                        granularity = selected,
                        periodTitle = Format.bucketTitle(current, selected),
                        currentPeriod = MoneyFlow(
                            incomeMinor = totals.incomeMinor,
                            expenseMinor = totals.expenseMinor,
                            transactionCount = totals.transactionCount,
                        ),
                        series = Aggregator.byBucket(windowTransactions, trend, calculator),
                        unassignedCount = unassigned,
                        unclassifiedCardCount = unclassified,
                        loading = false,
                    )
                }
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = DashboardUiState(),
            )

    fun selectGranularity(value: Granularity) {
        granularity.value = value
    }

    private fun LocalDate.toEpochMillis(): Long =
        atStartOfDay(zone).toInstant().toEpochMilli()

    /**
     * How many buckets of history the chart shows. Two weeks of days, a quarter of weeks,
     * a year of months -- each is about as much as fits legibly on a phone.
     */
    private fun trendLength(granularity: Granularity): Int = when (granularity) {
        Granularity.DAILY -> 14
        Granularity.WEEKLY -> 12
        Granularity.MONTHLY -> 12
    }

    private companion object {
        const val STOP_TIMEOUT_MILLIS = 5_000L
    }
}

/** Convenience for the chart, which needs the tallest bar to scale everything else. */
val List<BucketFlow>.peakMinor: Long
    get() = maxOfOrNull { maxOf(it.flow.incomeMinor, it.flow.expenseMinor) } ?: 0L
