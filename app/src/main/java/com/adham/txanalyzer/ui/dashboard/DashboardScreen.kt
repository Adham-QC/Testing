package com.adham.txanalyzer.ui.dashboard

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.adham.txanalyzer.core.analytics.Granularity
import com.adham.txanalyzer.core.analytics.MoneyFlow
import com.adham.txanalyzer.ui.Format
import com.adham.txanalyzer.ui.theme.FlowColors

@Composable
fun DashboardScreen(
    onOpenCards: () -> Unit,
    modifier: Modifier = Modifier,
    viewModel: DashboardViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    Column(
        modifier = modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        GranularitySelector(
            selected = state.granularity,
            onSelect = viewModel::selectGranularity,
        )

        TotalsCard(period = state.periodTitle, flow = state.currentPeriod)

        Card {
            Column(Modifier.padding(16.dp)) {
                Text(
                    text = "Trend",
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.padding(bottom = 12.dp),
                )
                FlowChart(series = state.series, granularity = state.granularity)
            }
        }

        // These two warnings exist because both conditions make the headline figures
        // quietly incomplete. Showing a confident total that is missing transactions is
        // the worst outcome this app can produce, so the gaps are made loud.
        if (state.unclassifiedCardCount > 0) {
            AttentionCard(
                text = "${state.unclassifiedCardCount} card(s) are not marked as debit or " +
                    "credit yet, so their transactions are not counted.",
                actionLabel = "Classify cards",
                onAction = onOpenCards,
            )
        }

        if (state.unassignedCount > 0) {
            AttentionCard(
                text = "${state.unassignedCount} transaction(s) named no account in the " +
                    "message — instant transfers usually don't — so they are not counted. " +
                    "Pick a source to attribute them to on the Cards screen.",
                actionLabel = "Choose a source",
                onAction = onOpenCards,
            )
        }
    }
}

@Composable
private fun GranularitySelector(
    selected: Granularity,
    onSelect: (Granularity) -> Unit,
) {
    val options = Granularity.entries
    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
        options.forEachIndexed { index, granularity ->
            SegmentedButton(
                selected = granularity == selected,
                onClick = { onSelect(granularity) },
                shape = SegmentedButtonDefaults.itemShape(index = index, count = options.size),
            ) {
                Text(Format.granularityLabel(granularity))
            }
        }
    }
}

@Composable
private fun TotalsCard(period: String, flow: MoneyFlow) {
    Card {
        Column(Modifier.padding(16.dp)) {
            Text(
                text = period,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Figure(label = "In", amountMinor = flow.incomeMinor, color = FlowColors.income())
                Figure(label = "Out", amountMinor = flow.expenseMinor, color = FlowColors.expense())
            }

            HorizontalDivider(Modifier.padding(vertical = 12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(text = "Net", style = MaterialTheme.typography.titleSmall)
                Text(
                    text = Format.signedMoney(flow.netMinor),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.SemiBold,
                    color = if (flow.netMinor < 0) FlowColors.expense() else FlowColors.income(),
                )
            }

            Text(
                text = "${flow.transactionCount} transaction(s)",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }
}

@Composable
private fun Figure(label: String, amountMinor: Long, color: Color) {
    Column {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            text = Format.money(amountMinor),
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.SemiBold,
            color = color,
        )
    }
}

@Composable
private fun AttentionCard(text: String, actionLabel: String, onAction: () -> Unit) {
    Card(
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.secondaryContainer,
        ),
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(
                text = text,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSecondaryContainer,
            )
            TextButton(onClick = onAction, modifier = Modifier.padding(top = 4.dp)) {
                Text(actionLabel)
            }
        }
    }
}
