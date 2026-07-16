package com.mama.rider.data.local

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase

/**
 * Offline event queue (Sprint 4, TRD §5.1.2/5.1.3). Events are written locally
 * first, then synced in batches by WorkManager. Each row carries a stable
 * on-device event_id + idempotency_key so re-uploads never double-count.
 *
 * NOTE: the DB file is encrypted at rest via SQLCipher in production
 * (wire the SupportFactory in ServiceLocator with a Keystore-backed passphrase).
 */
@Entity(tableName = "queued_events")
data class QueuedEvent(
    @PrimaryKey val eventId: String,
    val idempotencyKey: String,
    val eventType: String,
    val occurredAt: String,
    val sessionId: String?,
    val metadataJson: String?,
    val synced: Boolean = false,
    val attempts: Int = 0,
)

@Entity(tableName = "notification_events")
data class NotificationEvent(
    @PrimaryKey val eventId: String,
    val notificationKey: String,
    val packageName: String,
    val platform: String,
    val title: String?,
    val text: String?,
    val status: String,
    val occurredAt: String,
)

@Entity(tableName = "ride_offers")
data class RideOffer(
    @PrimaryKey val offerId: String,
    val notificationEventId: String,
    val platform: String,
    val pickupText: String?,
    val dropText: String?,
    val fareAmount: Double?,
    val pickupDistanceKm: Double?,
    val estimatedMinutes: Int?,
    val confidence: Double,
    val rawTitle: String?,
    val rawText: String?,
    val receivedAt: String,
    val expiresAt: String?,
)

@Dao
interface EventDao {
    @Insert
    suspend fun insert(event: QueuedEvent)

    @Query("SELECT * FROM queued_events WHERE synced = 0 ORDER BY occurredAt LIMIT :limit")
    suspend fun pending(limit: Int = 100): List<QueuedEvent>

    @Query("UPDATE queued_events SET synced = 1 WHERE eventId IN (:ids)")
    suspend fun markSynced(ids: List<String>)

    @Query("UPDATE queued_events SET attempts = attempts + 1 WHERE eventId IN (:ids)")
    suspend fun bumpAttempts(ids: List<String>)

    @Query("SELECT COUNT(*) FROM queued_events WHERE synced = 0")
    suspend fun pendingCount(): Int

    @Insert
    suspend fun insertNotification(event: NotificationEvent)

    @Query("SELECT * FROM notification_events ORDER BY occurredAt DESC LIMIT :limit")
    suspend fun recentNotifications(limit: Int = 20): List<NotificationEvent>

    @Insert
    suspend fun insertRideOffer(offer: RideOffer)

    @Query("SELECT * FROM ride_offers ORDER BY receivedAt DESC LIMIT :limit")
    suspend fun recentRideOffers(limit: Int = 20): List<RideOffer>
}

@Database(entities = [QueuedEvent::class, NotificationEvent::class, RideOffer::class], version = 3, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun eventDao(): EventDao
}
