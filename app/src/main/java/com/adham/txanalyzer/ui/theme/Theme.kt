package com.adham.txanalyzer.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext

/**
 * Money-in and money-out colours.
 *
 * Deliberately not the theme's primary/error pair: expense is the ordinary case in this
 * app, and painting most of the screen in error red would read as alarm rather than
 * information.
 */
object FlowColors {
    val incomeLight = Color(0xFF1B7A4B)
    val incomeDark = Color(0xFF6ED89F)
    val expenseLight = Color(0xFFB3352C)
    val expenseDark = Color(0xFFFF9E93)

    @Composable
    fun income(): Color = if (isSystemInDarkTheme()) incomeDark else incomeLight

    @Composable
    fun expense(): Color = if (isSystemInDarkTheme()) expenseDark else expenseLight
}

private val LightScheme = lightColorScheme(
    primary = Color(0xFF1B5E4A),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFA8F2D0),
    onPrimaryContainer = Color(0xFF002014),
    secondary = Color(0xFF4B635A),
    background = Color(0xFFFBFDF9),
    surface = Color(0xFFFBFDF9),
)

private val DarkScheme = darkColorScheme(
    primary = Color(0xFF8CD6B5),
    onPrimary = Color(0xFF003825),
    primaryContainer = Color(0xFF005138),
    onPrimaryContainer = Color(0xFFA8F2D0),
    secondary = Color(0xFFB2CCC0),
    background = Color(0xFF191C1B),
    surface = Color(0xFF191C1B),
)

@Composable
fun TxAnalyzerTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val colorScheme = when {
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ->
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        darkTheme -> DarkScheme
        else -> LightScheme
    }

    MaterialTheme(colorScheme = colorScheme, content = content)
}
