package com.mama.rider.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.mama.rider.BuildConfig
import com.mama.rider.notifications.NotificationAccess
import com.mama.rider.ui.RiderViewModel

/**
 * Settings / security / privacy (Sprint 2/8, FRD RA-021/022, ENT-006).
 * This screen stays reachable even when entitlement is expired or frozen, so
 * riders can always access privacy controls, request deletion, and log out.
 */
@Composable
fun SettingsScreen(vm: RiderViewModel, onBack: () -> Unit, onLoggedOut: () -> Unit) {
    val state by vm.state.collectAsState()
    val context = LocalContext.current
    var confirmDelete by remember { mutableStateOf(false) }
    var notificationAccessEnabled by remember { mutableStateOf(NotificationAccess.isEnabled(context)) }

    LaunchedEffect(Unit) { vm.loadRecentNotifications() }

    fun openUrl(url: String) =
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("Settings", style = MaterialTheme.typography.headlineSmall)

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Account", style = MaterialTheme.typography.titleMedium)
                Text("Referral code: ${state.referralCode ?: "—"}")
                Text("Access: ${state.accessStatus}")
                Text("Mama is independent and not affiliated with Uber, Ola, or Rapido.")
            }
        }

        Text("Privacy & terms", style = MaterialTheme.typography.titleMedium)
        OutlinedButton(onClick = { openUrl("https://mama.example/privacy") }) { Text("Privacy Notice") }
        OutlinedButton(onClick = { openUrl("https://mama.example/terms") }) { Text("Terms") }

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Ride app notifications", style = MaterialTheme.typography.titleMedium)
                Text(
                    if (BuildConfig.FF_NOTIFICATION_PARSER) {
                        "Optional. Mama reads only allowlisted ride-app notifications to prepare offer cards."
                    } else {
                        "Disabled in this build."
                    },
                )
                Text("Status: ${if (notificationAccessEnabled) "enabled" else "not enabled"}")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        enabled = BuildConfig.FF_NOTIFICATION_PARSER,
                        onClick = {
                            NotificationAccess.openSettings(context)
                            notificationAccessEnabled = NotificationAccess.isEnabled(context)
                        },
                    ) { Text("Open access settings") }
                    OutlinedButton(onClick = {
                        notificationAccessEnabled = NotificationAccess.isEnabled(context)
                        vm.loadRecentNotifications()
                    }) { Text("Refresh") }
                }
                if (state.recentNotifications.isNotEmpty()) {
                    Text("Recent allowed notifications", style = MaterialTheme.typography.labelLarge)
                    state.recentNotifications.forEach { Text(it) }
                }
            }
        }

        Text("Danger zone", style = MaterialTheme.typography.titleMedium)
        if (!confirmDelete) {
            OutlinedButton(onClick = { confirmDelete = true }) { Text("Request account deletion") }
        } else {
            Text(
                "This creates a deletion request. Some records are retained where legally " +
                    "required; identity data will be anonymized.",
                color = MaterialTheme.colorScheme.error,
            )
            Button(onClick = { vm.requestDeletion(); confirmDelete = false }) {
                Text("Confirm deletion request")
            }
            OutlinedButton(onClick = { confirmDelete = false }) { Text("Cancel") }
        }
        state.deletionStatus?.let { Text("Deletion request status: $it") }

        Button(onClick = { vm.logout(onLoggedOut) }) { Text("Log out") }
        OutlinedButton(onClick = onBack) { Text("Back") }

        state.message?.let { Text(it) }
    }
}
