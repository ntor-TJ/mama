package com.mama.rider.offers

import com.mama.rider.data.local.RideOffer
import java.util.UUID
import kotlin.math.min

data class OfferParseInput(
    val notificationEventId: String,
    val platform: String,
    val title: String?,
    val text: String?,
    val receivedAt: String,
)

interface PlatformOfferParser {
    fun parse(input: OfferParseInput): RideOffer?
}

object OfferParsers {
    private val parsers = mapOf(
        "uber" to RuleBasedOfferParser,
        "ola" to RuleBasedOfferParser,
        "rapido" to RuleBasedOfferParser,
    )

    fun parse(input: OfferParseInput): RideOffer? = parsers[input.platform]?.parse(input)
}

private object RuleBasedOfferParser : PlatformOfferParser {
    private val fareRegex = Regex("""(?:₹|rs\.?|inr)\s*([0-9]+(?:\.[0-9]+)?)""", RegexOption.IGNORE_CASE)
    private val distanceRegex = Regex("""([0-9]+(?:\.[0-9]+)?)\s*km""", RegexOption.IGNORE_CASE)
    private val minutesRegex = Regex("""([0-9]+)\s*min""", RegexOption.IGNORE_CASE)
    private val pickupRegex = Regex("""pickup\s*[:\-]\s*([^|,\n]+)""", RegexOption.IGNORE_CASE)
    private val dropRegex = Regex("""(?:drop|destination)\s*[:\-]\s*([^|,\n]+)""", RegexOption.IGNORE_CASE)

    override fun parse(input: OfferParseInput): RideOffer? {
        val combined = listOfNotNull(input.title, input.text).joinToString(" | ").trim()
        if (!looksLikeOffer(combined)) return null

        val fare = fareRegex.find(combined)?.groupValues?.getOrNull(1)?.toDoubleOrNull()
        val pickupDistance = distanceRegex.find(combined)?.groupValues?.getOrNull(1)?.toDoubleOrNull()
        val minutes = minutesRegex.find(combined)?.groupValues?.getOrNull(1)?.toIntOrNull()
        val pickup = pickupRegex.find(combined)?.groupValues?.getOrNull(1)?.trim()
        val drop = dropRegex.find(combined)?.groupValues?.getOrNull(1)?.trim()

        var confidence = 0.35
        if (fare != null) confidence += 0.2
        if (pickupDistance != null || minutes != null) confidence += 0.15
        if (pickup != null) confidence += 0.15
        if (drop != null) confidence += 0.1
        if (combined.contains("ride", ignoreCase = true) || combined.contains("trip", ignoreCase = true)) {
            confidence += 0.05
        }

        return RideOffer(
            offerId = UUID.randomUUID().toString(),
            notificationEventId = input.notificationEventId,
            platform = input.platform,
            pickupText = pickup,
            dropText = drop,
            fareAmount = fare,
            pickupDistanceKm = pickupDistance,
            estimatedMinutes = minutes,
            confidence = min(confidence, 0.95),
            rawTitle = input.title,
            rawText = input.text,
            receivedAt = input.receivedAt,
            expiresAt = null,
        )
    }

    private fun looksLikeOffer(text: String): Boolean {
        if (text.isBlank()) return false
        val normalized = text.lowercase()
        return listOf("ride", "trip", "booking", "pickup", "₹", "rs", "inr").any { normalized.contains(it) }
    }
}
