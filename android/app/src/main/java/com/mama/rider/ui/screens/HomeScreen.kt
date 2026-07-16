package com.mama.rider.ui.screens

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.mama.rider.platform.PlatformLauncher
import com.mama.rider.ui.OfferUi
import com.mama.rider.ui.RiderViewModel
import com.mama.rider.EarningsAccessibilityService
import android.provider.Settings
import android.content.Intent
import android.text.TextUtils
import android.content.Context

/**
 * Rider cockpit home. This screen uses launch intents only: it can open ride
 * platforms, but it never controls, taps, accepts, or rejects inside them.
 */
@Composable
fun HomeScreen(vm: RiderViewModel, onShare: () -> Unit, onSettings: () -> Unit) {
    val state by vm.state.collectAsState()
    val context = LocalContext.current

    LaunchedEffect(Unit) {
        vm.refreshHome()
        vm.recordCockpitOpen()
    }

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text("Mama", style = MaterialTheme.typography.headlineMedium)
                Text("Ride cockpit", style = MaterialTheme.typography.labelLarge)
            }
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
            Text("Unlock a free day by sharing Mama.")
            Button(onClick = onShare) { Text("Unlock free access") }
        } else {
            val activePlatform = state.activePlatform

            if (state.activeSessionId == null) {
                if (state.recentOffers.isNotEmpty()) {
                    Text("Recent offers", style = MaterialTheme.typography.titleMedium)
                    state.recentOffers.forEach { offer ->
                        OfferCard(offer = offer, onAccepted = { vm.startRide(offer.platform) })
                    }
                }
                Text("Ready for offers", style = MaterialTheme.typography.titleMedium)
                PlatformLauncher.packages.keys.forEach { platform ->
                    PlatformPanel(
                        platform = platform,
                        installed = PlatformLauncher.isInstalled(context, platform),
                        onOpen = {
                            val opened = PlatformLauncher.launch(context, platform)
                            vm.recordPlatformLaunch(platform, opened)
                            if (!opened) Toast.makeText(context, "Install ${platform.label()} to continue", Toast.LENGTH_SHORT).show()
                        },
                        onAccepted = { vm.startRide(platform) },
                    )
                }
            } else {
                if (!isAccessibilityServiceEnabled(context, EarningsAccessibilityService::class.java)) {
                    Card(
                        Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer),
                    ) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text("Accessibility Required", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onErrorContainer)
                            Text("Please enable the Mama accessibility service to auto-read your earnings.", color = MaterialTheme.colorScheme.onErrorContainer)
                            Button(onClick = { context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }) {
                                Text("Open Settings")
                            }
                        }
                    }
                }

                AcceptedRidePanel(
                    platform = activePlatform ?: "platform",
                    onOpen = {
                        val platform = activePlatform ?: return@AcceptedRidePanel
                        val opened = PlatformLauncher.launch(context, platform)
                        vm.recordPlatformLaunch(platform, opened)
                        if (!opened) Toast.makeText(context, "Install ${platform.label()} to continue", Toast.LENGTH_SHORT).show()
                    },
                    onCompleted = { 
                        val extracted = EarningsAccessibilityService.lastDetectedEarnings.value
                        vm.endRide(extracted)
                        EarningsAccessibilityService.clearLastEarnings()
                    },
                )
            }

            OutlinedButton(onClick = onShare) { Text("Share & earn free days") }
        }

        state.message?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
    }
}

@Composable
private fun OfferCard(offer: OfferUi, onAccepted: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(offer.platform.label(), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Text(if (offer.confidence >= 0.7) "High confidence" else "Check details")
            }
            Text("Fare: ${offer.fareAmount?.let { "₹${it.toInt()}" } ?: "unavailable"}")
            Text("Pickup: ${offer.pickupText ?: "unavailable"}")
            Text("Drop: ${offer.dropText ?: "unavailable"}")
            Text("Pickup distance: ${offer.pickupDistanceKm?.let { "$it km" } ?: "unavailable"}")
            Text("ETA: ${offer.estimatedMinutes?.let { "$it min" } ?: "unavailable"}")
            OutlinedButton(onClick = onAccepted) { Text("I accepted this ride") }
        }
    }
}

@Composable
private fun PlatformPanel(
    platform: String,
    installed: Boolean,
    onOpen: () -> Unit,
    onAccepted: () -> Unit,
) {
    Card(
        modifier = Modifier.fillMaxWidth().heightIn(min = 112.dp),
        border = if (installed) null else BorderStroke(1.dp, MaterialTheme.colorScheme.error),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text(platform.label(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
                    Text(if (installed) "Ready to open" else "Install needed", style = MaterialTheme.typography.bodyMedium)
                }
                StatusDot(installed)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = onOpen) { Text(if (installed) "Open" else "Install") }
                OutlinedButton(onClick = onAccepted, enabled = installed) { Text("I accepted") }
            }
        }
    }
}

@Composable
private fun AcceptedRidePanel(platform: String, onOpen: () -> Unit, onCompleted: () -> Unit) {
    Card(
        Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Busy Shield", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
            Text("Active ride: ${platform.label()}")
            Text("Mama will stay focused on this ride until you mark it complete.")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = onOpen) { Text("Open ${platform.label()}") }
                OutlinedButton(onClick = onCompleted) { Text("Ride completed") }
            }
        }
    }
}

@Composable
private fun StatusDot(installed: Boolean) {
    Box(
        modifier = Modifier
            .size(14.dp)
            .background(if (installed) Color(0xFF18A058) else MaterialTheme.colorScheme.error, CircleShape),
    )
}

private fun String.label() = replaceFirstChar { it.uppercase() }

private fun isAccessibilityServiceEnabled(context: Context, accessibilityService: Class<*>): Boolean {
    var accessibilityEnabled = 0
    val service = context.packageName + "/" + accessibilityService.canonicalName
    try {
        accessibilityEnabled = Settings.Secure.getInt(
            context.applicationContext.contentResolver,
            Settings.Secure.ACCESSIBILITY_ENABLED
        )
    } catch (e: Settings.SettingNotFoundException) {
        // Ignore
    }
    val colonSplitter = TextUtils.SimpleStringSplitter(':')
    if (accessibilityEnabled == 1) {
        val settingValue = Settings.Secure.getString(
            context.applicationContext.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        )
        if (settingValue != null) {
            colonSplitter.setString(settingValue)
            while (colonSplitter.hasNext()) {
                val accessibilityServiceStr = colonSplitter.next()
                if (accessibilityServiceStr.equals(service, ignoreCase = true)) {
                    return true
                }
            }
        }
    }
    return false
}
