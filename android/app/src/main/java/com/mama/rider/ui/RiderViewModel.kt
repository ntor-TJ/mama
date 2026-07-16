package com.mama.rider.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mama.rider.data.ServiceLocator
import com.mama.rider.data.network.ApiClient
import com.mama.rider.data.network.EndRideReq
import com.mama.rider.data.network.RequestEmailOtpReq
import com.mama.rider.data.network.RequestMobileOtpReq
import com.mama.rider.data.network.SetupAppLockReq
import com.mama.rider.data.network.ShareIntentReq
import com.mama.rider.data.network.StartRideReq
import com.mama.rider.data.network.VerifyEmailOtpReq
import com.mama.rider.data.network.VerifyMobileOtpReq
import com.mama.rider.data.network.WeeklyChannelReq
import com.mama.rider.data.network.WeeklyVerifyReq
import com.mama.rider.data.local.QueuedEvent
import com.mama.rider.data.local.RideOffer
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.time.OffsetDateTime
import java.util.UUID

data class RiderUiState(
    val loading: Boolean = false,
    val riderId: String? = null,
    val mobileVerified: Boolean = false,
    val emailVerified: Boolean = false,
    val tokensReady: Boolean = false,
    val appLockConfigured: Boolean = false,
    val accessActive: Boolean = false,
    val accessStatus: String = "unknown",
    val rideCount: Int = 0,
    val referralCode: String? = null,
    val shareValid: Int = 0,
    val shareRequired: Int = 5,
    val activeSessionId: String? = null,
    val activePlatform: String? = null,
    // Weekly reverification gate (Sprint 3)
    val weeklyDue: Boolean = false,
    val weeklyChecked: Boolean = false,
    val deletionStatus: String? = null,
    val recentNotifications: List<String> = emptyList(),
    val recentOffers: List<OfferUi> = emptyList(),
    val message: String? = null,
)

data class OfferUi(
    val offerId: String,
    val platform: String,
    val pickupText: String?,
    val dropText: String?,
    val fareAmount: Double?,
    val pickupDistanceKm: Double?,
    val estimatedMinutes: Int?,
    val confidence: Double,
)

/**
 * Rider app state holder. Talks to the backend via the shared Retrofit client
 * and stores tokens in EncryptedSharedPreferences. Ride start/end use a fresh
 * idempotency key each tap so the server dedupes duplicate submissions.
 */
class RiderViewModel : ViewModel() {
    private val api = ServiceLocator.api
    private val secure = ServiceLocator.secure
    private val _state = MutableStateFlow(RiderUiState(riderId = ServiceLocator.secure.riderId))
    val state: StateFlow<RiderUiState> = _state

    private fun bearer() = ApiClient.bearer(secure.accessToken ?: "")
    private fun set(update: RiderUiState.() -> RiderUiState) { _state.value = _state.value.update() }

    // ── Onboarding: mobile ──
    fun requestMobileOtp(mobile: String) = viewModelScope.launch {
        set { copy(loading = true, message = null) }
        runCatching { api.requestMobileOtp(RequestMobileOtpReq(mobile, secure.installId)) }
            .onSuccess { set { copy(loading = false, message = "Use Master OTP: 123456") } }
            .onFailure { set { copy(loading = false, message = it.message) } }
    }

    fun verifyMobileOtp(mobile: String, code: String) = viewModelScope.launch {
        runCatching { api.verifyMobileOtp(VerifyMobileOtpReq(mobile, code, secure.installId)) }
            .onSuccess { env ->
                env.data?.let { secure.riderId = it.riderId }
                set { copy(riderId = env.data?.riderId, mobileVerified = true, message = "Mobile verified") }
            }
            .onFailure { set { copy(message = it.message) } }
    }

    // ── Onboarding: email (after mobile) ──
    fun requestEmailOtp(email: String) = viewModelScope.launch {
        val rid = _state.value.riderId ?: secure.riderId ?: return@launch
        set { copy(loading = true, message = null) }
        runCatching { api.requestEmailOtp(RequestEmailOtpReq(rid, email)) }
            .onSuccess { set { copy(loading = false, message = "Use Master OTP: 123456") } }
            .onFailure { set { copy(loading = false, message = it.message) } }
    }

    /** On success both channels are verified: store tokens and advance to app-lock setup. */
    fun verifyEmailOtp(email: String, code: String) = viewModelScope.launch {
        val rid = _state.value.riderId ?: secure.riderId ?: return@launch
        runCatching { api.verifyEmailOtp(VerifyEmailOtpReq(rid, email, code)) }
            .onSuccess { env ->
                val tokens = env.data?.tokens
                if (tokens != null) {
                    secure.accessToken = tokens.accessToken
                    secure.refreshToken = tokens.refreshToken
                    set { copy(emailVerified = true, tokensReady = true, message = "Verified") }
                } else {
                    set { copy(emailVerified = true, message = "Email verified") }
                }
            }
            .onFailure { set { copy(message = it.message) } }
    }

    // ── App lock setup (Sprint 3) ──
    fun setupAppLock(pin: String, biometricOptIn: Boolean) = viewModelScope.launch {
        runCatching {
            api.setupAppLock(bearer(), SetupAppLockReq("pin", pin, biometricOptIn))
        }.onSuccess { set { copy(appLockConfigured = true, message = "App lock set") } }
            .onFailure { set { copy(message = it.message) } }
    }

    // ── Weekly Wednesday reverification (Sprint 3) ──
    fun checkWeekly() = viewModelScope.launch {
        runCatching { api.weeklyStatus(bearer()) }
            .onSuccess { env -> set { copy(weeklyDue = env.data?.due ?: false, weeklyChecked = true) } }
            .onFailure { set { copy(weeklyChecked = true, message = it.message) } }
    }

    fun requestWeeklyOtp(channel: String) = viewModelScope.launch {
        runCatching { api.weeklyRequestOtp(bearer(), WeeklyChannelReq(channel)) }
            .onSuccess { set { copy(message = "Use Master OTP: 123456") } }
            .onFailure { set { copy(message = it.message) } }
    }

    fun verifyWeekly(channel: String, code: String) = viewModelScope.launch {
        runCatching { api.weeklyVerify(bearer(), WeeklyVerifyReq(channel, code)) }
            .onSuccess { set { copy(weeklyDue = false, message = "Reverification complete") } }
            .onFailure { set { copy(message = it.message) } }
    }

    // ── Home ──
    fun refreshHome() = viewModelScope.launch {
        runCatching { api.riderMe(bearer()) }
            .onSuccess { env ->
                val me = env.data ?: return@onSuccess
                set {
                    copy(
                        riderId = me.riderId,
                        rideCount = me.rideCount,
                        referralCode = me.referralCode,
                        accessActive = me.access.active,
                        accessStatus = me.access.status,
                        shareValid = me.shareProgress.valid,
                        shareRequired = me.shareProgress.required,
                    )
                }
            }
            .onFailure { set { copy(message = it.message) } }
    }

    fun recordCockpitOpen() = viewModelScope.launch {
        queueEvent("cockpit_opened", null, null)
        loadRecentOffers()
    }

    fun recordPlatformLaunch(platform: String, opened: Boolean) = viewModelScope.launch {
        queueEvent("platform_launch", null, """{"platform":"$platform","opened":$opened}""")
    }

    // ── Ride ──
    fun startRide(platform: String) = viewModelScope.launch {
        runCatching {
            api.startRide(bearer(), StartRideReq(platform, UUID.randomUUID().toString(), "coarse", null, null))
        }.onSuccess { set { copy(activeSessionId = it.data?.sessionId, activePlatform = platform, message = "Ride accepted on ${platform.label()}") } }
            .onFailure { set { copy(message = it.message) } }
    }

    fun endRide(earnings: Double?) = viewModelScope.launch {
        val id = _state.value.activeSessionId ?: return@launch
        runCatching { api.endRide(bearer(), id, EndRideReq(UUID.randomUUID().toString(), null, earnings)) }
            .onSuccess {
                set { copy(activeSessionId = null, activePlatform = null, rideCount = rideCount + 1, message = "Ride completed") }
                refreshHome()
            }
            .onFailure { set { copy(message = it.message) } }
    }

    /** Records a user-initiated share (called after the OS sharesheet returns). */
    fun recordShare(channel: String?) = viewModelScope.launch {
        runCatching {
            api.shareIntent(bearer(), ShareIntentReq(channel, "v1", UUID.randomUUID().toString()))
        }.onSuccess { refreshHome() }
    }

    // ── Settings / account ──
    fun requestDeletion() = viewModelScope.launch {
        runCatching { api.deleteRequest(bearer()) }
            .onSuccess { env -> set { copy(deletionStatus = env.data?.status, message = env.data?.note ?: "Deletion requested") } }
            .onFailure { set { copy(message = it.message) } }
    }

    fun loadRecentNotifications() = viewModelScope.launch {
        runCatching {
            ServiceLocator.db.eventDao().recentNotifications(5).map {
                "${it.platform.label()} ${it.status}: ${it.title ?: "notification"}"
            }
        }.onSuccess { rows -> set { copy(recentNotifications = rows) } }
    }

    fun loadRecentOffers() = viewModelScope.launch {
        runCatching {
            ServiceLocator.db.eventDao().recentRideOffers(3).map { it.toOfferUi() }
        }.onSuccess { offers -> set { copy(recentOffers = offers) } }
    }

    fun logout(onDone: () -> Unit) = viewModelScope.launch {
        runCatching { api.logout(bearer()) }
        secure.clear()
        set { RiderUiState() }
        onDone()
    }

    private suspend fun queueEvent(eventType: String, sessionId: String?, metadataJson: String?) {
        runCatching {
            val eventId = UUID.randomUUID().toString()
            ServiceLocator.db.eventDao().insert(
                QueuedEvent(
                    eventId = eventId,
                    idempotencyKey = eventId,
                    eventType = eventType,
                    occurredAt = OffsetDateTime.now().toString(),
                    sessionId = sessionId,
                    metadataJson = metadataJson,
                ),
            )
        }
    }

    private fun String.label() = replaceFirstChar { it.uppercase() }
}

private fun RideOffer.toOfferUi() = OfferUi(
    offerId = offerId,
    platform = platform,
    pickupText = pickupText,
    dropText = dropText,
    fareAmount = fareAmount,
    pickupDistanceKm = pickupDistanceKm,
    estimatedMinutes = estimatedMinutes,
    confidence = confidence,
)
