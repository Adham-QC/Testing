package com.adham.txanalyzer.ui.cards

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.adham.txanalyzer.core.model.CardType
import com.adham.txanalyzer.data.db.CardDao
import com.adham.txanalyzer.data.db.CardEntity
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

@HiltViewModel
class CardsViewModel @Inject constructor(
    private val cardDao: CardDao,
) : ViewModel() {

    val cards: StateFlow<List<CardEntity>> = cardDao.observeAll()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList(),
        )

    fun setLabel(card: CardEntity, label: String) =
        update(card.copy(label = label.takeIf { it.isNotBlank() }))

    fun setType(card: CardEntity, type: CardType) = update(card.copy(type = type))

    fun setTracked(card: CardEntity, tracked: Boolean) = update(card.copy(isTracked = tracked))

    /**
     * Points transactions that named no account at this source.
     *
     * Goes through [CardDao.makeDefault] rather than a plain update so the previous
     * default is cleared in the same database transaction.
     */
    fun makeDefault(card: CardEntity) {
        viewModelScope.launch { cardDao.makeDefault(card.last4) }
    }

    fun clearDefault() {
        viewModelScope.launch { cardDao.clearDefaults() }
    }

    /**
     * Declares [card] to be another name for [targetLast4] -- a debit card and the account
     * behind it, typically. Pass null to unlink.
     *
     * Refuses to build a chain. The query that resolves links takes exactly one hop, so a
     * link pointing at another link would leave transactions attributed to something that
     * is itself not a real source, and they would silently stop counting.
     */
    fun setLink(card: CardEntity, targetLast4: String?) {
        if (targetLast4 == card.last4) return
        viewModelScope.launch {
            if (targetLast4 != null) {
                val target = cardDao.byLast4(targetLast4) ?: return@launch
                if (target.aliasOf != null) return@launch
                if (cardDao.countLinksTo(card.last4) > 0) return@launch
            }
            cardDao.setAliasOf(card.last4, targetLast4)
        }
    }

    private fun update(card: CardEntity) {
        viewModelScope.launch { cardDao.update(card) }
    }

    private companion object {
        const val STOP_TIMEOUT_MILLIS = 5_000L
    }
}
