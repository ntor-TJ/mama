package com.mama.rider.data.network

import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.Path

/** Standard Mama response envelope (docs/api-contract.md). */
data class Envelope<T>(
    val request_id: String,
    val success: Boolean,
    val data: T?,
    val error: ApiError?,
    val server_time: String,
)

data class ApiError(val code: String, val message: String)

// ── Request/response payloads (subset) ──
data class RequestMobileOtpReq(val mobile: String, val installId: String, val referralCode: String? = null)
data class VerifyMobileOtpReq(val mobile: String, val code: String, val installId: String)
data class RequestEmailOtpReq(val riderId: String, val email: String)
data class VerifyEmailOtpReq(val riderId: String, val email: String, val code: String)
data class TokenPair(val accessToken: String, val refreshToken: String, val accessExpiresIn: String)
data class VerifyEmailResp(val tokens: TokenPair?, val riderId: String?)
data class MobileVerifyResp(val riderId: String, val mobileVerified: Boolean, val emailVerified: Boolean, val nextStep: String)

data class SetupAppLockReq(val method: String, val secret: String, val biometricOptIn: Boolean)
data class WeeklyStatus(val due: Boolean, val dueAt: String, val completedThisWeek: Boolean, val serverTime: String)
data class WeeklyChannelReq(val channel: String)
data class WeeklyVerifyReq(val channel: String, val code: String)

data class AccessSummary(val active: Boolean, val status: String, val activeUntil: String?)
data class ShareProgress(val valid: Int, val required: Int)
data class RiderMe(
    val riderId: String,
    val name: String?,
    val city: String?,
    val status: String,
    val mobileVerified: Boolean,
    val emailVerified: Boolean,
    val referralCode: String?,
    val rideCount: Int,
    val access: AccessSummary,
    val shareProgress: ShareProgress,
    val serverTime: String,
)
data class DeletionResp(val ticketId: String, val status: String, val note: String?)

data class EntitlementStatus(val active: Boolean, val status: String, val activeUntil: String?, val serverTime: String)
data class ShareIntentReq(val channel: String?, val templateVersion: String?, val idempotencyKey: String?)
data class ChallengeStatus(val valid: Int, val required: Int, val status: String)

data class StartRideReq(val platform: String, val idempotencyKey: String, val locationSource: String?, val regionId: String?, val geohash: String?)
data class EndRideReq(val idempotencyKey: String, val regionId: String?, val earningsAmount: Double?)
data class RideView(val sessionId: String, val platform: String, val status: String)

data class BatchEvent(
    val eventId: String,
    val eventType: String,
    val occurredAt: String,
    val idempotencyKey: String,
    val sessionId: String? = null,
    val appVersion: String? = null,
    val metadata: Map<String, Any?>? = null,
)
data class EventsBatchReq(val deviceId: String, val schemaVersion: String, val events: List<BatchEvent>)
data class EventsBatchResp(val received: Int, val accepted: Int, val duplicates: Int, val rejected: Int)

interface MamaApi {
    @POST("auth/request-mobile-otp")
    suspend fun requestMobileOtp(@Body body: RequestMobileOtpReq): Envelope<Map<String, Any?>>

    @POST("auth/verify-mobile-otp")
    suspend fun verifyMobileOtp(@Body body: VerifyMobileOtpReq): Envelope<MobileVerifyResp>

    @POST("auth/request-email-otp")
    suspend fun requestEmailOtp(@Body body: RequestEmailOtpReq): Envelope<Map<String, Any?>>

    @POST("auth/verify-email-otp")
    suspend fun verifyEmailOtp(@Body body: VerifyEmailOtpReq): Envelope<VerifyEmailResp>

    @POST("auth/app-lock/setup")
    suspend fun setupAppLock(@Header("Authorization") bearer: String, @Body body: SetupAppLockReq): Envelope<Map<String, Any?>>

    @GET("auth/weekly-status")
    suspend fun weeklyStatus(@Header("Authorization") bearer: String): Envelope<WeeklyStatus>

    @POST("auth/weekly-request-otp")
    suspend fun weeklyRequestOtp(@Header("Authorization") bearer: String, @Body body: WeeklyChannelReq): Envelope<Map<String, Any?>>

    @POST("auth/weekly-verify")
    suspend fun weeklyVerify(@Header("Authorization") bearer: String, @Body body: WeeklyVerifyReq): Envelope<Map<String, Any?>>

    @POST("auth/logout")
    suspend fun logout(@Header("Authorization") bearer: String): Envelope<Map<String, Any?>>

    @GET("rider/me")
    suspend fun riderMe(@Header("Authorization") bearer: String): Envelope<RiderMe>

    @POST("privacy/delete-request")
    suspend fun deleteRequest(@Header("Authorization") bearer: String): Envelope<DeletionResp>

    @GET("entitlement/status")
    suspend fun entitlementStatus(@Header("Authorization") bearer: String): Envelope<EntitlementStatus>

    @GET("share/challenge/status")
    suspend fun challengeStatus(@Header("Authorization") bearer: String): Envelope<ChallengeStatus>

    @POST("share/intent")
    suspend fun shareIntent(@Header("Authorization") bearer: String, @Body body: ShareIntentReq): Envelope<Map<String, Any?>>

    @POST("ride/start")
    suspend fun startRide(@Header("Authorization") bearer: String, @Body body: StartRideReq): Envelope<RideView>

    @POST("ride/{id}/end")
    suspend fun endRide(@Header("Authorization") bearer: String, @Path("id") id: String, @Body body: EndRideReq): Envelope<RideView>

    @POST("events/batch")
    suspend fun eventsBatch(@Header("Authorization") bearer: String, @Body body: EventsBatchReq): Envelope<EventsBatchResp>
}
