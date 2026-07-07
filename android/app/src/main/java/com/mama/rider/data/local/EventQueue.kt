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
}

@Database(entities = [QueuedEvent::class], version = 1, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun eventDao(): EventDao
}
