package com.example.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Immutable
data class LumenPalette(
    val canvas: Color = Color(0xFF090A0C),
    val panel: Color = Color(0xFF101114),
    val card: Color = Color(0xFF16181D),
    val cardElevated: Color = Color(0xFF1D2026),
    val inkPrimary: Color = Color(0xFFF5F5F7),
    val inkSecondary: Color = Color(0xFF9196A0),
    val inkMuted: Color = Color(0xFF5D626C),
    val pillActiveBg: Color = Color(0xFFF5F5F7),
    val pillActiveInk: Color = Color(0xFF0A0B0E),
    val pillInactiveBg: Color = Color(0xFF1B1D22),
    val hairline: Color = Color(0x26FFFFFF),
    val hairlineStrong: Color = Color(0x48FFFFFF),
    val selectionBorder: Color = Color(0xFFE6E8EC),
    val sliderTrack: Color = Color(0xFF1E2127),
    val sliderFill: Color = Color(0xFFF5F5F7),
    val cameraWell: Color = Color(0xFF08090B),
    val cameraRing: Color = Color(0xFF23262E),
    val accentBlue: Color = Color(0xFF4BA3FF),
    val accentAmber: Color = Color(0xFFF29E4C),
    val accentPink: Color = Color(0xFFE467C8),
    val accentCyan: Color = Color(0xFF39D2E6)
)

val LocalLookTokens = staticCompositionLocalOf { Looks.Nocturne }
val LocalLumenPalette = staticCompositionLocalOf { LumenPalette() }

object FlipTheme {
    val look: LookTokens
        @Composable
        @ReadOnlyComposable
        get() = LocalLookTokens.current

    val lumen: LumenPalette
        @Composable
        @ReadOnlyComposable
        get() = LocalLumenPalette.current
}

@Composable
fun FlipOsTheme(
    look: LookTokens = Looks.Nocturne,
    monochrome: Boolean = false,
    content: @Composable () -> Unit
) {
    val lumenPalette = rememberLumenPalette(monochrome)
    val colorScheme = if (look.isDark || true) {
        darkColorScheme(
            primary = lumenPalette.pillActiveBg,
            onPrimary = lumenPalette.pillActiveInk,
            secondary = lumenPalette.accentCyan,
            onSecondary = lumenPalette.canvas,
            background = lumenPalette.canvas,
            onBackground = lumenPalette.inkPrimary,
            surface = lumenPalette.panel,
            onSurface = lumenPalette.inkPrimary,
            surfaceVariant = lumenPalette.card,
            onSurfaceVariant = lumenPalette.inkSecondary,
            outline = lumenPalette.hairline
        )
    } else {
        lightColorScheme()
    }

    val shapes = Shapes(
        small = RoundedCornerShape(14.dp),
        medium = RoundedCornerShape(22.dp),
        large = RoundedCornerShape(28.dp),
        extraLarge = RoundedCornerShape(40.dp)
    )

    CompositionLocalProvider(
        LocalLookTokens provides look,
        LocalLumenPalette provides lumenPalette
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = FlipTypography,
            shapes = shapes,
            content = content
        )
    }
}

private fun rememberLumenPalette(monochrome: Boolean): LumenPalette {
    return if (!monochrome) LumenPalette()
    else LumenPalette(
        accentBlue = Color(0xFFD0D4DC),
        accentAmber = Color(0xFFE0E2E6),
        accentPink = Color(0xFFB5B9C2),
        accentCyan = Color(0xFFC8CCD4)
    )
}

