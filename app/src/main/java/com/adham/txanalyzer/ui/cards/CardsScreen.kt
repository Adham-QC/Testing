package com.adham.txanalyzer.ui.cards

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.adham.txanalyzer.core.model.CardType
import com.adham.txanalyzer.data.db.CardEntity

/**
 * Where the "debit only" requirement is actually configured.
 *
 * Nothing in an SMS distinguishes a debit card from a credit card, so this is the one
 * piece of setup the app cannot infer. Until a source is classified, its transactions are
 * excluded from every total -- which is why the dashboard nags about unclassified ones.
 *
 * Sources are cards *and* accounts: a salary credit names the account it landed in, a
 * purchase names the card it came off. Both are usually the same money, and both need
 * marking as debit for the totals to add up.
 */
@Composable
fun CardsScreen(
    modifier: Modifier = Modifier,
    viewModel: CardsViewModel = hiltViewModel(),
) {
    val cards by viewModel.cards.collectAsStateWithLifecycle()

    if (cards.isEmpty()) {
        Column(modifier = modifier.padding(16.dp)) {
            Text(
                text = "Nothing found yet",
                style = MaterialTheme.typography.titleMedium,
            )
            Text(
                text = "Cards and accounts appear here automatically as soon as a bank " +
                    "message mentions one. Run an import from Settings to find the ones " +
                    "already in your inbox.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 8.dp),
            )
        }
        return
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text(
                text = "Only sources marked Debit and left tracked are counted in your " +
                    "totals. If two entries here are really one account — a card and the " +
                    "account behind it — link them, and the second inherits the first's " +
                    "settings.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        items(cards, key = { it.last4 }) { card ->
            CardRow(
                card = card,
                // Only unlinked sources can be linked to, so a chain can never be built.
                linkTargets = cards.filter { it.last4 != card.last4 && it.aliasOf == null },
                onLabelChange = { viewModel.setLabel(card, it) },
                onTypeChange = { viewModel.setType(card, it) },
                onTrackedChange = { viewModel.setTracked(card, it) },
                onLinkChange = { viewModel.setLink(card, it) },
                onDefaultChange = { makeDefault ->
                    if (makeDefault) viewModel.makeDefault(card) else viewModel.clearDefault()
                },
            )
        }
    }
}

@Composable
private fun CardRow(
    card: CardEntity,
    linkTargets: List<CardEntity>,
    onLabelChange: (String) -> Unit,
    onTypeChange: (CardType) -> Unit,
    onTrackedChange: (Boolean) -> Unit,
    onLinkChange: (String?) -> Unit,
    onDefaultChange: (Boolean) -> Unit,
) {
    val isLinked = card.aliasOf != null
    val needsAttention = card.type == CardType.UNKNOWN && !isLinked

    Card(
        colors = if (needsAttention) {
            CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)
        } else {
            CardDefaults.cardColors()
        },
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(
                text = "•••• ${card.last4}",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
            )

            OutlinedTextField(
                value = card.label.orEmpty(),
                onValueChange = onLabelChange,
                label = { Text("Name (optional)") },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
            )

            if (linkTargets.isNotEmpty()) {
                Text(
                    text = "Same account as",
                    style = MaterialTheme.typography.labelLarge,
                    modifier = Modifier.padding(top = 12.dp),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = !isLinked,
                        onClick = { onLinkChange(null) },
                        label = { Text("On its own") },
                    )
                    linkTargets.forEach { target ->
                        FilterChip(
                            selected = card.aliasOf == target.last4,
                            onClick = { onLinkChange(target.last4) },
                            label = { Text("•••• ${target.last4}") },
                        )
                    }
                }
            }

            // A linked entry has no settings of its own -- everything below follows the
            // source it points at. Showing dead controls would imply otherwise.
            if (isLinked) {
                Text(
                    text = "Counted as part of •••• ${card.aliasOf}, and follows its settings.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 12.dp),
                )
                return@Column
            }

            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(top = 12.dp),
            ) {
                CardType.entries.forEach { type ->
                    FilterChip(
                        selected = card.type == type,
                        onClick = { onTypeChange(type) },
                        label = { Text(type.displayName()) },
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text("Count in totals", style = MaterialTheme.typography.bodyLarge)
                    Text(
                        text = when {
                            card.type != CardType.DEBIT ->
                                "Not counted: only debit cards reach the totals."
                            card.isTracked -> "Counted."
                            else -> "Not counted: tracking is off for this card."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Switch(
                    checked = card.isTracked,
                    onCheckedChange = onTrackedChange,
                    enabled = card.type == CardType.DEBIT,
                )
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text("Use for unnamed transfers", style = MaterialTheme.typography.bodyLarge)
                    Text(
                        text = "InstaPay messages give an amount but no account number. " +
                            "Pick one source here and they are counted against it.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Switch(
                    checked = card.isDefault,
                    onCheckedChange = onDefaultChange,
                )
            }
        }
    }
}

private fun CardType.displayName(): String = when (this) {
    CardType.DEBIT -> "Debit"
    CardType.CREDIT -> "Credit"
    CardType.UNKNOWN -> "Not set"
}
