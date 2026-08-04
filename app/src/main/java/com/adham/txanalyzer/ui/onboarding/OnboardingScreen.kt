package com.adham.txanalyzer.ui.onboarding

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat

/**
 * Asks for SMS access, having first explained exactly what it is for.
 *
 * `READ_SMS` is about as invasive as an Android permission gets, and a system dialog on
 * its own gives the user nothing to decide with. The explanation here is the point of the
 * screen; the button is incidental.
 */
@Composable
fun OnboardingScreen(
    onGranted: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    var denied by remember { mutableStateOf(false) }

    val required = remember {
        buildList {
            add(Manifest.permission.RECEIVE_SMS)
            add(Manifest.permission.READ_SMS)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    val launcher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) { results ->
        // POST_NOTIFICATIONS is nice-to-have -- it only drives the import progress
        // notification. The SMS pair is what the app cannot work without.
        val granted = results[Manifest.permission.READ_SMS] == true &&
            results[Manifest.permission.RECEIVE_SMS] == true
        if (granted) onGranted() else denied = true
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            text = "Track what you spend",
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold,
        )

        Text(
            text = "This app reads the SMS your bank sends and turns them into daily, " +
                "weekly and monthly totals. To do that it needs permission to read your " +
                "messages.",
            style = MaterialTheme.typography.bodyLarge,
        )

        Card {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("What it does with them", style = MaterialTheme.typography.titleMedium)
                Bullet("Reads only messages from senders that look like an organisation, never from people.")
                Bullet("Stores what it reads in an encrypted database on this phone.")
                Bullet("Has no internet permission, so nothing can be uploaded anywhere.")
                Bullet("Reads your existing inbox once, so your history is there from the start.")
            }
        }

        Text(
            text = "You will pick which of your cards is the debit one straight after. Only " +
                "that card counts towards the totals.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )

        Button(
            onClick = { launcher.launch(required.toTypedArray()) },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text("Allow message access")
        }

        if (denied) {
            Text(
                text = "Without SMS access there is nothing to analyse. You can grant it " +
                    "later in Android Settings, under Apps, Permissions.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.error,
            )
            TextButton(onClick = onGranted) {
                Text("Continue without it")
            }
        }
    }

    // If the permission is already held -- a reinstall over existing grants, or the user
    // coming back to this screen -- do not make them tap through it again.
    LaunchedEffect(Unit) {
        val alreadyGranted = listOf(Manifest.permission.READ_SMS, Manifest.permission.RECEIVE_SMS)
            .all {
                ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED
            }
        if (alreadyGranted) onGranted()
    }
}

@Composable
private fun Bullet(text: String) {
    Text(
        text = "•  $text",
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}
