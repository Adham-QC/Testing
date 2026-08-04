package com.adham.txanalyzer.ui.transactions

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import java.time.ZoneId
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.adham.txanalyzer.core.model.Direction
import com.adham.txanalyzer.data.db.TransactionEntity
import com.adham.txanalyzer.ui.Format
import com.adham.txanalyzer.ui.theme.FlowColors

@Composable
fun TransactionsScreen(
    modifier: Modifier = Modifier,
    viewModel: TransactionsViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val queryText by viewModel.queryText.collectAsStateWithLifecycle()
    var editing by remember { mutableStateOf<TransactionEntity?>(null) }

    Column(modifier = modifier.fillMaxSize()) {
        OutlinedTextField(
            value = queryText,
            onValueChange = viewModel::setQuery,
            label = { Text("Search merchant or card") },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
        )

        if (state.transactions.isEmpty()) {
            Text(
                text = "Nothing here yet. Bank messages appear as soon as they arrive, or " +
                    "run an import from Settings to read your existing inbox.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 16.dp),
            )
            return@Column
        }

        LazyColumn(Modifier.fillMaxSize()) {
            items(state.transactions, key = { it.id }) { transaction ->
                TransactionRow(
                    transaction = transaction,
                    zone = state.zone,
                    onClick = { editing = transaction },
                )
                HorizontalDivider()
            }
        }
    }

    editing?.let { transaction ->
        EditDialog(
            transaction = transaction,
            knownCards = state.knownCards,
            onDismiss = { editing = null },
            onSave = { updated ->
                viewModel.save(updated)
                editing = null
            },
        )
    }
}

@Composable
private fun TransactionRow(
    transaction: TransactionEntity,
    zone: ZoneId,
    onClick: () -> Unit,
) {
    val isIncome = transaction.direction == Direction.IN
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                text = transaction.merchant ?: "Unknown merchant",
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = FontWeight.Medium,
            )
            Text(
                text = Format.timestamp(transaction.occurredAt, zone),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.padding(top = 4.dp),
            ) {
                // A missing card is the reason a transaction is absent from the totals,
                // so it is labelled rather than left blank.
                AssistChip(
                    onClick = onClick,
                    label = {
                        Text(transaction.cardLast4?.let { "•••• $it" } ?: "No card")
                    },
                )
                if (transaction.isExcluded) {
                    AssistChip(onClick = onClick, label = { Text("Excluded") })
                }
            }
        }

        Text(
            text = Format.money(transaction.amountMinor, transaction.currency),
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            color = if (isIncome) FlowColors.income() else FlowColors.expense(),
            textDecoration = if (transaction.isExcluded) TextDecoration.LineThrough else null,
        )
    }
}

@Composable
private fun EditDialog(
    transaction: TransactionEntity,
    knownCards: List<String>,
    onDismiss: () -> Unit,
    onSave: (TransactionEntity) -> Unit,
) {
    var draft by remember(transaction.id) { mutableStateOf(transaction) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Correct this transaction") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = "Read by rule: ${transaction.ruleId}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )

                Text("Direction", style = MaterialTheme.typography.labelLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Direction.entries.forEach { direction ->
                        AssistChip(
                            onClick = { draft = draft.copy(direction = direction) },
                            label = { Text(if (direction == Direction.IN) "Money in" else "Money out") },
                            leadingIcon = {
                                if (draft.direction == direction) Text("✓")
                            },
                        )
                    }
                }

                Text("Card", style = MaterialTheme.typography.labelLarge)
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    knownCards.forEach { last4 ->
                        AssistChip(
                            onClick = { draft = draft.copy(cardLast4 = last4) },
                            label = { Text("•••• $last4") },
                            leadingIcon = {
                                if (draft.cardLast4 == last4) Text("✓")
                            },
                        )
                    }
                }

                AssistChip(
                    onClick = { draft = draft.copy(isExcluded = !draft.isExcluded) },
                    label = {
                        Text(if (draft.isExcluded) "Excluded from totals" else "Counted in totals")
                    },
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onSave(draft) }) { Text("Save") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        },
    )
}
