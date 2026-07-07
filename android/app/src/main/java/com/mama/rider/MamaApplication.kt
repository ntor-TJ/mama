package com.mama.rider

import android.app.Application
import androidx.work.Configuration
import com.mama.rider.data.ServiceLocator
import com.mama.rider.sync.SyncScheduler

/**
 * App entry point. Initializes the lightweight service locator (network, Room,
 * secure storage) and schedules periodic offline-event sync via WorkManager.
 */
class MamaApplication : Application(), Configuration.Provider {

    override fun onCreate() {
        super.onCreate()
        ServiceLocator.init(this)
        SyncScheduler.schedulePeriodic(this)
    }

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder().build()
}
