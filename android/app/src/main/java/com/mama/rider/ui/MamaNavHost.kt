package com.mama.rider.ui

import androidx.compose.runtime.Composable
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.mama.rider.data.ServiceLocator
import com.mama.rider.ui.screens.AppLockScreen
import com.mama.rider.ui.screens.AppLockSetupScreen
import com.mama.rider.ui.screens.EmailOtpScreen
import com.mama.rider.ui.screens.HomeScreen
import com.mama.rider.ui.screens.OnboardingScreen
import com.mama.rider.ui.screens.SettingsScreen
import com.mama.rider.ui.screens.ShareUnlockScreen
import com.mama.rider.ui.screens.WeeklyReverifyScreen

/**
 * Screen map (FRD §13):
 *   First run:  Onboarding (consent + mobile OTP) → Email OTP → App-lock setup → Home
 *   Return run: App-lock gate → Weekly reverify gate (if due) → Home
 * Home → platform launcher / ride / share / settings.
 * Settings (privacy/deletion/logout) stays reachable even when entitlement is expired.
 */
object Routes {
    const val ONBOARDING = "onboarding"
    const val EMAIL_OTP = "email_otp"
    const val APP_LOCK_SETUP = "app_lock_setup"
    const val APP_LOCK = "app_lock"
    const val WEEKLY = "weekly"
    const val HOME = "home"
    const val SHARE = "share"
    const val SETTINGS = "settings"
}

@Composable
fun MamaNavHost(activity: FragmentActivity) {
    val nav = rememberNavController()
    val vm: RiderViewModel = viewModel()
    val hasToken = ServiceLocator.secure.accessToken != null
    val start = if (hasToken) Routes.APP_LOCK else Routes.ONBOARDING

    NavHost(navController = nav, startDestination = start) {
        composable(Routes.ONBOARDING) {
            OnboardingScreen(vm) { nav.navigate(Routes.EMAIL_OTP) }
        }
        composable(Routes.EMAIL_OTP) {
            EmailOtpScreen(vm) { nav.navigate(Routes.APP_LOCK_SETUP) }
        }
        composable(Routes.APP_LOCK_SETUP) {
            AppLockSetupScreen(vm) {
                nav.navigate(Routes.HOME) { popUpTo(Routes.ONBOARDING) { inclusive = true } }
            }
        }
        composable(Routes.APP_LOCK) {
            AppLockScreen(activity) {
                nav.navigate(Routes.WEEKLY) { popUpTo(Routes.APP_LOCK) { inclusive = true } }
            }
        }
        composable(Routes.WEEKLY) {
            WeeklyReverifyScreen(vm) {
                nav.navigate(Routes.HOME) { popUpTo(Routes.WEEKLY) { inclusive = true } }
            }
        }
        composable(Routes.HOME) {
            HomeScreen(
                vm,
                onShare = { nav.navigate(Routes.SHARE) },
                onSettings = { nav.navigate(Routes.SETTINGS) },
            )
        }
        composable(Routes.SHARE) {
            ShareUnlockScreen(vm, onBack = { nav.popBackStack() })
        }
        composable(Routes.SETTINGS) {
            SettingsScreen(
                vm,
                onBack = { nav.popBackStack() },
                onLoggedOut = { nav.navigate(Routes.ONBOARDING) { popUpTo(0) { inclusive = true } } },
            )
        }
    }
}
