package com.mama.rider.sync

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.mama.rider.data.ServiceLocator
import com.mama.rider.data.network.ApiClient
import com.mama.rider.data.network.BatchEvent
import com.mama.rider.data.network.EventsBatchReq
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Batches unsynced local events and uploads them (Sprint 4, TRD §5.1.3).
 * Uses exponential backoff, requires network, and is battery-aware via
 * WorkManager constraints. Server idempotency keys prevent duplicates on retry.
 */
class SyncWorker(appContext: Context, params: WorkerParameters) :
    CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val token = ServiceLocator.secure.accessToken ?: return Result.success()
        val dao = ServiceLocator.db.eventDao()
        val pending = dao.pending(limit = 100)
        if (pending.isEmpty()) return Result.success()

        val batch = pending.map {
            BatchEvent(
                eventId = it.eventId,
                eventType = it.eventType,
                occurredAt = it.occurredAt,
                idempotencyKey = it.idempotencyKey,
                sessionId = it.sessionId,
                metadata = it.metadataJson?.toMetadataMap(),
            )
        }
        return try {
            val resp = ServiceLocator.api.eventsBatch(
                ApiClient.bearer(token),
                EventsBatchReq(
                    deviceId = ServiceLocator.secure.installId,
                    schemaVersion = "2026-07-01",
                    events = batch,
                ),
            )
            if (resp.success) {
                dao.markSynced(pending.map { it.eventId })
                Result.success()
            } else {
                dao.bumpAttempts(pending.map { it.eventId })
                Result.retry()
            }
        } catch (e: Exception) {
            dao.bumpAttempts(pending.map { it.eventId })
            Result.retry()
        }
    }
}

private fun String.toMetadataMap(): Map<String, Any?> {
    val json = JSONObject(this)
    return json.keys().asSequence().associateWith { key -> json.opt(key) }
}

object SyncScheduler {
    private const val WORK = "mama-event-sync"

    fun schedulePeriodic(context: Context) {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .setRequiresBatteryNotLow(true)
            .build()
        val request = PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context)
            .enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, request)
    }
}
