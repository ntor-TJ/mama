package com.mama.rider.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.mama.rider.ui.RiderViewModel

/**
 * Onboarding (Sprint 2, FRD RA-001/002). Consent summary shown BEFORE any OTP;
 * the rider cannot proceed without explicitly accepting Terms + Privacy.
 */
@Composable
fun OnboardingScreen(vm: RiderViewModel, onDone: () -> Unit) {
    val state by vm.state.collectAsState()
    var consent by remember { mutableStateOf(false) }
    var mobile by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var otpSent by remember { mutableStateOf(false) }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("Welcome to Mama", style = androidx.compose.material3.MaterialTheme.typography.headlineSmall)
        Text(
            "We record your ride sessions, manual earnings, coarse region, and referral " +
                "activity to give you free access and improve the service. You choose what to " +
                "allow and can request deletion anytime. Mama is independent and not affiliated " +
                "with Uber, Ola, or Rapido.",
        )
        androidx.compose.foundation.layout.Row {
            Checkbox(checked = consent, onCheckedChange = { consent = it })
            Text("I accept the Terms and Privacy Notice")
        }

        OutlinedTextField(
            value = mobile,
            onValueChange = { mobile = it },
            label = { Text("Mobile number") },
            enabled = consent,
        )
        if (!otpSent) {
            Button(enabled = consent && mobile.length >= 8, onClick = {
                vm.requestMobileOtp(mobile); otpSent = true
            }) { Text("Send OTP") }
        } else {
            OutlinedTextField(value = code, onValueChange = { code = it }, label = { Text("Enter OTP") })
            Button(enabled = code.length in 4..8, onClick = { vm.verifyMobileOtp(mobile, code) }) {
                Text("Verify mobile")
            }
            // Once mobile is verified, continue to the Email OTP → App-lock setup steps.
            if (state.mobileVerified || state.riderId != null) {
                Button(onClick = onDone) { Text("Continue to email verification") }
            }
        }
        state.message?.let { Text(it) }
    }
}
