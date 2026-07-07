package com.mama.rider.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.unit.dp
import com.mama.rider.ui.RiderViewModel

/**
 * Weekly Wednesday reverification gate (Sprint 3, FRD RA-007, AUTH-003..006).
 * On app open we ask the server whether reverification is due (due_at is computed
 * server-side). If due, the rider completes it with EITHER mobile or email OTP.
 * If not due, we pass straight through to Home.
 */
@Composable
fun WeeklyReverifyScreen(vm: RiderViewModel, onCleared: () -> Unit) {
    val state by vm.state.collectAsState()
    var channel by remember { mutableStateOf("mobile") }
    var code by remember { mutableStateOf("") }
    var otpSent by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { vm.checkWeekly() }
    // Pass through as soon as we know it's not due (or once cleared).
    LaunchedEffect(state.weeklyChecked, state.weeklyDue) {
        if (state.weeklyChecked && !state.weeklyDue) onCleared()
    }

    if (!state.weeklyChecked) {
        Column(Modifier.fillMaxSize().padding(24.dp)) { Text("Checking verification…") }
        return
    }

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("Weekly verification", style = MaterialTheme.typography.headlineSmall)
        Text("It's your weekly check-in. Verify with a one-time code to continue.")

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { channel = "mobile" }) {
                Text(if (channel == "mobile") "• Mobile" else "Mobile")
            }
            OutlinedButton(onClick = { channel = "email" }) {
                Text(if (channel == "email") "• Email" else "Email")
            }
        }

        if (!otpSent) {
            Button(onClick = { vm.requestWeeklyOtp(channel); otpSent = true }) {
                Text("Send code via ${channel}")
            }
        } else {
            OutlinedTextField(
                value = code,
                onValueChange = { code = it },
                label = { Text("Enter OTP") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            )
            Button(enabled = code.length in 4..8, onClick = { vm.verifyWeekly(channel, code) }) {
                Text("Verify")
            }
        }
        state.message?.let { Text(it) }
    }
}
