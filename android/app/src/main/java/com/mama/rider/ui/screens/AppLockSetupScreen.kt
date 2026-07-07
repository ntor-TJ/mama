package com.mama.rider.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.mama.rider.ui.RiderViewModel

/**
 * App-lock setup (Sprint 3, FRD RA-005). The rider must set a PIN before reaching
 * the home dashboard, and may enable biometric/device-credential unlock. The raw
 * PIN is sent once over TLS and hashed server-side; it is never stored in plaintext.
 */
@Composable
fun AppLockSetupScreen(vm: RiderViewModel, onDone: () -> Unit) {
    val state by vm.state.collectAsState()
    var pin by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var biometric by remember { mutableStateOf(true) }

    LaunchedEffect(state.appLockConfigured) { if (state.appLockConfigured) onDone() }

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("Set your app lock", style = MaterialTheme.typography.headlineSmall)
        Text("You'll use this PIN (or your fingerprint) to open Mama each time.")

        OutlinedTextField(
            value = pin,
            onValueChange = { if (it.length <= 8) pin = it },
            label = { Text("PIN (4–8 digits)") },
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
        )
        OutlinedTextField(
            value = confirm,
            onValueChange = { if (it.length <= 8) confirm = it },
            label = { Text("Confirm PIN") },
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
        )
        Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            Checkbox(checked = biometric, onCheckedChange = { biometric = it })
            Text("Enable fingerprint / device unlock")
        }
        Button(
            enabled = pin.length in 4..8 && pin == confirm,
            onClick = { vm.setupAppLock(pin, biometric) },
        ) { Text("Set app lock") }

        if (pin.isNotEmpty() && confirm.isNotEmpty() && pin != confirm) {
            Text("PINs do not match", color = MaterialTheme.colorScheme.error)
        }
        state.message?.let { Text(it) }
    }
}
