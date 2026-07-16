package com.mama.rider.notifications

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.mama.rider.BuildConfig
import com.mama.rider.data.ServiceLocator
import com.mama.rider.data.local.NotificationEvent
import com.mama.rider.offers.OfferParseInput
import com.mama.rider.offers.OfferParsers
import com.mama.rider.platform.PlatformLauncher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.time.OffsetDateTime
import java.util.UUID

/**
 * Read-only, allowlisted notification listener. It stores only notifications
 * from configured ride platforms and never clicks, dismisses, replies to, or
 * controls third-party apps.
 */
class MamaNotificationListener : NotificationListenerService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (!BuildConfig.FF_NOTIFICATION_PARSER) return
        val platform = PlatformLauncher.platformForPackage(sbn.packageName) ?: return
        val extras = sbn.notification.extras
        val title = extras.getCharSequence("android.title")?.toString()
        val text = extras.getCharSequence("android.text")?.toString()
        store(sbn, platform, title, text, "posted")
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        if (!BuildConfig.FF_NOTIFICATION_PARSER) return
        val platform = PlatformLauncher.platformForPackage(sbn.packageName) ?: return
        store(sbn, platform, null, null, "removed")
    }

    private fun store(
        sbn: StatusBarNotification,
        platform: String,
        title: String?,
        text: String?,
        status: String,
    ) {
        scope.launch {
            runCatching {
                val eventId = UUID.randomUUID().toString()
                val occurredAt = OffsetDateTime.now().toString()
                val event = NotificationEvent(
                    eventId = eventId,
                    notificationKey = sbn.key,
                    packageName = sbn.packageName,
                    platform = platform,
                    title = title?.take(240),
                    text = text?.take(500),
                    status = status,
                    occurredAt = occurredAt,
                )
                val dao = ServiceLocator.db.eventDao()
                dao.insertNotification(event)
                if (status == "posted") {
                    OfferParsers.parse(
                        OfferParseInput(
                            notificationEventId = eventId,
                            platform = platform,
                            title = event.title,
                            text = event.text,
                            receivedAt = occurredAt,
                        ),
                    )?.let { dao.insertRideOffer(it) }
                }
            }
        }
    }
}
