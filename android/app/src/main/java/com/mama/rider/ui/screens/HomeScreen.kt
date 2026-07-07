package com.mama.rider.ui.screens

import android.widget.Toast
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.mama.rider.platform.PlatformLauncher
import com.mama.rider.ui.RiderViewModel

/**
 * Home dashboard (Sprint 4, FRD RA-008). Minimal by design: ride count, access
 * status, platform launch buttons, ride control, and share progress. NO earnings
 * analytics is shown to the rider (business rule §15).
 */
@Composable
fun HomeScreen(vm: RiderViewModel, onShare: () -> Unit, onSettings: () -> Unit) {
    val state by vm.state.collectAsState()
    val context = LocalContext.current

    LaunchedEffect(Unit) { vm.refreshHome() }

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Mama", style = MaterialTheme.typography.headlineMedium)
            OutlinedButton(onClick = onSettings) { Text("Settings") }
        }

        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp)) {
                Text("Completed rides: ${state.rideCount}", style = MaterialTheme.typography.titleLarge)
                Text(
                    if (state.accessActive) "Free access active" else "Access ${state.accessStatus}",
                    color = if (state.accessActive) MaterialTheme.colorScheme.secondary
                    else MaterialTheme.colorScheme.error,
                )
                Text("Share progress: ${state.shareValid}/${state.shareRequired}")
            }
        }

        if (!state.accessActive) {
            // Expired entitlement: dashboard blocked, but unlock + privacy stay available (ENT-006).
            Text("Unlock a free day by sharing Mama.")
            Button(onClick = onShare) { Text("Unlock free access") }
        } else {
            Text("Open a platform")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PlatformLauncher.packages.keys.forEach { p ->
                    OutlinedButton(onClick = {
                        val opened = PlatformLauncher.launch(context, p)
                        if (!opened) Toast.makeText(context, "Install $p to continue", Toast.LENGTH_SHORT).show()
                    }) { Text(p.replaceFirstChar { it.uppercase() }) }
                }
            }

            if (state.activeSessionId == null) {
                Button(onClick = { vm.startRide("uber") }) { Text("Start ride") }
            } else {
                Button(onClick = { vm.endRide(null) }) { Text("End ride") }
            }
            OutlinedButton(onClick = onShare) { Text("Share & earn free days") }
        }

        state.message?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
    }
}
