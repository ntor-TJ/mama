package com.mama.rider.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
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
import androidx.compose.ui.unit.dp
import com.mama.rider.ui.RiderViewModel

/**
 * Email OTP (Sprint 2, FRD RA-003). Runs after mobile verification. Both mobile
 * and email must be verified before the account activates and tokens are issued
 * (AUTH-001). On success the ViewModel stores tokens and we move to app-lock setup.
 */
@Composable
fun EmailOtpScreen(vm: RiderViewModel, onDone: () -> Unit) {
    val state by vm.state.collectAsState()
    var email by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var otpSent by remember { mutableStateOf(false) }

    // Advance automatically once tokens are ready (both channels verified).
    LaunchedEffect(state.tokensReady) { if (state.tokensReady) onDone() }

    Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("Verify your email", style = MaterialTheme.typography.headlineSmall)
        Text("We use email as a backup for OTP and account recovery.")

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email address") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        )
        if (!otpSent) {
            Button(enabled = email.contains("@"), onClick = { vm.requestEmailOtp(email); otpSent = true }) {
                Text("Send email OTP")
            }
        } else {
            OutlinedTextField(
                value = code,
                onValueChange = { code = it },
                label = { Text("Enter OTP") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            )
            Button(enabled = code.length in 4..8, onClick = { vm.verifyEmailOtp(email, code) }) {
                Text("Verify email")
            }
        }
        state.message?.let { Text(it) }
    }
}
