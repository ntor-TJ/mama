package com.mama.rider.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val Accent = Color(0xFF5B8CFF)
private val Accent2 = Color(0xFF38D39F)

private val LightColors = lightColorScheme(primary = Accent, secondary = Accent2)
private val DarkColors = darkColorScheme(primary = Accent, secondary = Accent2)

@Composable
fun MamaTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content,
    )
}
