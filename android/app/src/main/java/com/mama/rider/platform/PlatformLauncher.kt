package com.mama.rider.platform

import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * Platform shortcuts (Sprint 4, FRD RA-009). LAUNCH INTENTS ONLY — we open the
 * installed ride app; we never control, tap, or automate it (ADR 0005).
 * If the app is missing we send the user to the Play listing (help prompt).
 */
object PlatformLauncher {
    val packages = mapOf(
        "uber" to "com.ubercab.driver",
        "ola" to "com.olacabs.customer",
        "rapido" to "com.rapido.passenger",
    )

    fun platformForPackage(packageName: String): String? =
        packages.entries.firstOrNull { it.value == packageName }?.key

    fun isInstalled(context: Context, platform: String): Boolean {
        val pkg = packages[platform] ?: return false
        return try {
            context.packageManager.getLaunchIntentForPackage(pkg) != null
        } catch (e: Exception) {
            false
        }
    }

    /** Returns true if we launched the app; false if we sent the user to install it. */
    fun launch(context: Context, platform: String): Boolean {
        val pkg = packages[platform] ?: return false
        val launch = context.packageManager.getLaunchIntentForPackage(pkg)
        return if (launch != null) {
            context.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } else {
            val store = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(store)
            false
        }
    }
}
