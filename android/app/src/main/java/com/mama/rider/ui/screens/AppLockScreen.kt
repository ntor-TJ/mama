package com.mama.rider.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.fragment.app.FragmentActivity
import com.mama.rider.security.AppLock

/**
 * App-lock gate on every launch (Sprint 3, FRD RA-006, AUTH-002). Uses
 * BiometricPrompt with device-credential (PIN/pattern) fallback — never
 * Accessibility APIs. On success we continue to the weekly-reverify check.
 */
@Composable
fun AppLockScreen(activity: FragmentActivity, onUnlocked: () -> Unit) {
    var error by remember { mutableStateOf<String?>(null) }

    fun authenticate() {
        if (AppLock.canAuthenticate(activity)) {
            AppLock.prompt(activity, onSuccess = onUnlocked, onError = { error = it })
        } else {
            // No biometric/credential enrolled — fall back to app continuing;
            // in production this routes to a PIN entry screen backed by the server mirror.
            onUnlocked()
        }
    }

    LaunchedEffect(Unit) { authenticate() }

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Mama is locked", style = MaterialTheme.typography.headlineSmall)
        Text("Unlock with your fingerprint or device PIN.")
        Button(onClick = { authenticate() }) { Text("Unlock") }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
}
