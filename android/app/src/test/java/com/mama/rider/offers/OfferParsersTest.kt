package com.mama.rider.offers

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class OfferParsersTest {
    @Test
    fun parseExtractsCommonRideOfferFields() {
        val offer = OfferParsers.parse(
            OfferParseInput(
                notificationEventId = "n1",
                platform = "uber",
                title = "New ride",
                text = "Pickup: MG Road | Drop: Indiranagar | INR 240 | 2.5 km | 8 min",
                receivedAt = "2026-07-09T23:00:00+05:30",
            ),
        )

        assertNotNull(offer)
        requireNotNull(offer)
        assertEquals("MG Road", offer.pickupText)
        assertEquals("Indiranagar", offer.dropText)
        assertEquals(240.0, offer.fareAmount ?: 0.0, 0.0)
        assertEquals(2.5, offer.pickupDistanceKm ?: 0.0, 0.0)
        assertEquals(8, offer.estimatedMinutes)
        assertTrue(offer.confidence >= 0.7)
    }

    @Test
    fun parseIgnoresUnrelatedNotificationText() {
        val offer = OfferParsers.parse(
            OfferParseInput(
                notificationEventId = "n2",
                platform = "uber",
                title = "Weekly summary",
                text = "Your account statement is ready",
                receivedAt = "2026-07-09T23:00:00+05:30",
            ),
        )

        assertNull(offer)
    }
}
