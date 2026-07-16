package com.mama.rider.platform

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PlatformLauncherTest {
    @Test
    fun platformForPackageReturnsConfiguredPlatformOnly() {
        assertEquals("uber", PlatformLauncher.platformForPackage("com.ubercab.driver"))
        assertEquals("ola", PlatformLauncher.platformForPackage("com.olacabs.customer"))
        assertEquals("rapido", PlatformLauncher.platformForPackage("com.rapido.passenger"))
        assertNull(PlatformLauncher.platformForPackage("com.example.messages"))
    }
}
