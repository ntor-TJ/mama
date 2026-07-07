package com.mama.rider.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.mama.rider.ui.RiderViewModel

/**
 * Share unlock (Sprint 5, FRD RA-016, GR-002/003). Uses the native Android
 * sharesheet only — the rider chooses the app/contact. No auto-posting, no
 * forced login, no contact scraping. A completed share is counted toward the
 * 5-share challenge server-side (with cooldown/dedup anti-abuse).
 */
@Composable
fun ShareUnlockScreen(vm: RiderViewModel, onBack: () -> Unit) {
    val state by vm.state.collectAsState()
    val context = LocalContext.current

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text("Unlock free access", style = MaterialTheme.typography.headlineSmall)
        Text("Share Mama with ${state.shareRequired} people to unlock one free day.")
        LinearProgressIndicator(
            progress = { state.shareValid.toFloat() / state.shareRequired.coerceAtLeast(1) },
        )
        Text("${state.shareValid}/${state.shareRequired} valid shares")

        Button(onClick = {
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(
                    Intent.EXTRA_TEXT,
                    "Join me on Mama — track your rides & earnings across platforms. https://mama.example/r/${state.riderId ?: ""}",
                )
            }
            context.startActivity(Intent.createChooser(send, "Share Mama"))
            // Count the user-initiated share (server validates cooldown/dedup).
            vm.recordShare(channel = null)
        }) { Text("Share via…") }

        OutlinedButton(onClick = onBack) { Text("Back") }
        state.message?.let { Text(it) }
    }
}
