package com.adham.txanalyzer.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Insights
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.adham.txanalyzer.capture.SmsImportWorker
import com.adham.txanalyzer.data.SettingsStore
import com.adham.txanalyzer.ui.cards.CardsScreen
import com.adham.txanalyzer.ui.dashboard.DashboardScreen
import com.adham.txanalyzer.ui.onboarding.OnboardingScreen
import com.adham.txanalyzer.ui.settings.SettingsScreen
import com.adham.txanalyzer.ui.theme.TxAnalyzerTheme
import com.adham.txanalyzer.ui.transactions.TransactionsScreen
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

    @Inject
    lateinit var settingsStore: SettingsStore

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            TxAnalyzerTheme {
                var onboarded by remember { mutableStateOf(settingsStore.onboardingComplete) }

                if (!onboarded) {
                    OnboardingScreen(
                        onGranted = {
                            settingsStore.onboardingComplete = true
                            // The whole point of asking for READ_SMS is the history that
                            // is already on the phone, so the import starts immediately
                            // rather than waiting to be discovered in Settings.
                            if (!settingsStore.hasRunInitialImport) {
                                SmsImportWorker.enqueue(applicationContext)
                            }
                            onboarded = true
                        },
                    )
                } else {
                    MainScaffold()
                }
            }
        }
    }
}

private enum class Destination(
    val route: String,
    val label: String,
    val icon: ImageVector,
) {
    Dashboard("dashboard", "Overview", Icons.Filled.Insights),
    Transactions("transactions", "Activity", Icons.Filled.ReceiptLong),
    Cards("cards", "Cards", Icons.Filled.CreditCard),
    Settings("settings", "Settings", Icons.Filled.Settings),
}

@Composable
private fun MainScaffold() {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination
    val current = Destination.entries.firstOrNull { destination ->
        currentDestination?.hierarchy?.any { it.route == destination.route } == true
    } ?: Destination.Dashboard

    Scaffold(
        topBar = { TopAppBar(title = { Text(current.label) }) },
        bottomBar = {
            NavigationBar {
                Destination.entries.forEach { destination ->
                    NavigationBarItem(
                        selected = destination == current,
                        onClick = { navController.navigateToTab(destination.route) },
                        icon = { Icon(destination.icon, contentDescription = destination.label) },
                        label = { Text(destination.label) },
                    )
                }
            }
        },
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = Destination.Dashboard.route,
            modifier = Modifier.padding(padding),
        ) {
            composable(Destination.Dashboard.route) {
                DashboardScreen(
                    onOpenCards = { navController.navigateToTab(Destination.Cards.route) },
                    onOpenTransactions = {
                        navController.navigateToTab(Destination.Transactions.route)
                    },
                )
            }
            composable(Destination.Transactions.route) { TransactionsScreen() }
            composable(Destination.Cards.route) { CardsScreen() }
            composable(Destination.Settings.route) { SettingsScreen() }
        }
    }
}

/**
 * Standard bottom-navigation behaviour: one entry per tab on the back stack, state kept
 * when switching away and back.
 */
private fun NavHostController.navigateToTab(route: String) {
    navigate(route) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}
