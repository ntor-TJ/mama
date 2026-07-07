package com.mama.rider

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import androidx.fragment.app.FragmentActivity
import com.mama.rider.ui.MamaNavHost
import com.mama.rider.ui.theme.MamaTheme

/**
 * FragmentActivity (not plain ComponentActivity) so BiometricPrompt can attach
 * for the app-lock gate (AppLock / AppLockScreen).
 */
class MainActivity : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MamaTheme {
                Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    MamaNavHost(this)
                }
            }
        }
    }
}
