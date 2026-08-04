package com.adham.txanalyzer.ui.transactions

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.adham.txanalyzer.data.db.CardDao
import com.adham.txanalyzer.data.db.TransactionDao
import com.adham.txanalyzer.data.db.TransactionEntity
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class TransactionsUiState(
    val transactions: List<TransactionEntity> = emptyList(),
    val knownCards: List<String> = emptyList(),
    val zone: ZoneId = ZoneId.systemDefault(),
)

@HiltViewModel
class TransactionsViewModel @Inject constructor(
    private val transactionDao: TransactionDao,
    cardDao: CardDao,
) : ViewModel() {

    private val query = MutableStateFlow("")

    /**
     * What the search field shows. Bound directly to keystrokes -- the debounce below
     * applies only to the database query, so the field never lags behind typing.
     */
    val queryText: StateFlow<String> = query.asStateFlow()

    @OptIn(ExperimentalCoroutinesApi::class, FlowPreview::class)
    val uiState: StateFlow<TransactionsUiState> = query
        // Without a debounce every keystroke re-runs a LIKE scan over the whole table.
        .debounce(SEARCH_DEBOUNCE_MILLIS)
        .flatMapLatest { text ->
            combine(
                transactionDao.observeRecent(text.trim(), PAGE_SIZE),
                cardDao.observeAll(),
            ) { transactions, cards ->
                TransactionsUiState(
                    transactions = transactions,
                    knownCards = cards.map { it.last4 },
                )
            }
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = TransactionsUiState(),
        )

    fun setQuery(value: String) {
        query.value = value
    }

    fun save(transaction: TransactionEntity) {
        viewModelScope.launch {
            transactionDao.update(transaction)
        }
    }

    private companion object {
        const val SEARCH_DEBOUNCE_MILLIS = 250L
        const val PAGE_SIZE = 500
        const val STOP_TIMEOUT_MILLIS = 5_000L
    }
}
