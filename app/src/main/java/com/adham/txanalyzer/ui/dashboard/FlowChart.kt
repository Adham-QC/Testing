package com.adham.txanalyzer.ui.dashboard

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.adham.txanalyzer.core.analytics.BucketFlow
import com.adham.txanalyzer.core.analytics.Granularity
import com.adham.txanalyzer.ui.Format
import com.adham.txanalyzer.ui.theme.FlowColors

/**
 * Paired income/expense bars, one pair per bucket.
 *
 * Hand-drawn on a Canvas rather than pulled from a charting library: the whole
 * requirement is two bars per bucket on a shared scale, and a dependency would bring more
 * API surface and version risk than it removes work.
 */
@Composable
fun FlowChart(
    series: List<BucketFlow>,
    granularity: Granularity,
    modifier: Modifier = Modifier,
    height: Dp = 180.dp,
) {
    val income = FlowColors.income()
    val expense = FlowColors.expense()
    val axis = MaterialTheme.colorScheme.outlineVariant
    val peak = series.peakMinor

    Column(modifier = modifier) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(bottom = 8.dp),
        ) {
            LegendSwatch(income, "In")
            LegendSwatch(expense, "Out")
        }

        if (series.isEmpty() || peak == 0L) {
            Text(
                text = "No transactions in this window yet.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(vertical = 24.dp),
            )
            return@Column
        }

        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(height),
        ) {
            drawSeries(series = series, peak = peak, incomeColor = income, expenseColor = expense, axisColor = axis)
        }

        Row(modifier = Modifier.fillMaxWidth()) {
            series.forEach { entry ->
                Text(
                    text = Format.bucketTick(entry.bucket, granularity),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                    maxLines = 1,
                    overflow = TextOverflow.Clip,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

private fun DrawScope.drawSeries(
    series: List<BucketFlow>,
    peak: Long,
    incomeColor: Color,
    expenseColor: Color,
    axisColor: Color,
) {
    val baseline = size.height
    val slotWidth = size.width / series.size
    // A slot holds two bars and the gap that separates this bucket from the next.
    val barWidth = (slotWidth * BAR_WIDTH_FRACTION) / 2f

    drawLine(
        color = axisColor,
        start = Offset(0f, baseline),
        end = Offset(size.width, baseline),
        strokeWidth = 1f,
    )

    series.forEachIndexed { index, entry ->
        val slotCentre = slotWidth * index + slotWidth / 2f

        drawBar(
            centreX = slotCentre - barWidth / 2f,
            width = barWidth,
            valueMinor = entry.flow.incomeMinor,
            peak = peak,
            baseline = baseline,
            color = incomeColor,
        )
        drawBar(
            centreX = slotCentre + barWidth / 2f,
            width = barWidth,
            valueMinor = entry.flow.expenseMinor,
            peak = peak,
            baseline = baseline,
            color = expenseColor,
        )
    }
}

private fun DrawScope.drawBar(
    centreX: Float,
    width: Float,
    valueMinor: Long,
    peak: Long,
    baseline: Float,
    color: Color,
) {
    if (valueMinor <= 0L) return
    // Every non-zero amount gets at least a sliver, so a small transaction reads as
    // "something happened" rather than as an empty bucket.
    val fraction = (valueMinor.toDouble() / peak.toDouble()).toFloat().coerceIn(0f, 1f)
    val barHeight = (baseline * fraction).coerceAtLeast(MIN_BAR_HEIGHT_PX)

    drawRect(
        color = color,
        topLeft = Offset(centreX - width / 2f, baseline - barHeight),
        size = Size(width, barHeight),
    )
}

@Composable
private fun LegendSwatch(color: Color, label: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Canvas(Modifier.size(10.dp)) { drawRect(color) }
        Spacer(Modifier.size(6.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

private const val BAR_WIDTH_FRACTION = 0.62f
private const val MIN_BAR_HEIGHT_PX = 2f
