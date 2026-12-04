package com.example.effects

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import com.example.theme.FlipTheme
import kotlin.math.max

/**
 * Huge soft multi-colour radial gradients bleeding together behind near-black or paper cards.
 */
@Composable
fun AuroraField(
    modifier: Modifier = Modifier,
    colors: List<Color> = FlipTheme.look.auroraColors,
    intensity: Float = 0.42f,
    seed: Int = 0
) {
    val c0 = colors.getOrElse(0) { FlipTheme.look.accent }
    val c1 = colors.getOrElse(1) { FlipTheme.look.accentSecondary }
    val c2 = colors.getOrElse(2) { c0 }
    val c3 = colors.getOrElse(3) { c1 }

    Canvas(modifier = modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height
        val dim = max(w, h)
        if (dim <= 0f) return@Canvas

        val shiftX = ((seed % 5) - 2) * 0.08f
        val shiftY = (((seed / 2) % 3) - 1) * 0.06f

        val blobs = listOf(
            Triple(Offset(w * (0.25f + shiftX), h * (0.28f + shiftY)), dim * 0.78f, c0),
            Triple(Offset(w * (0.76f - shiftX), h * (0.34f - shiftY)), dim * 0.72f, c1),
            Triple(Offset(w * (0.55f + shiftX * 0.5f), h * (0.74f + shiftY)), dim * 0.80f, c2),
            Triple(Offset(w * (0.20f - shiftX * 0.5f), h * (0.82f - shiftY)), dim * 0.65f, c3)
        )

        blobs.forEach { (center, radius, color) ->
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        color.copy(alpha = intensity.coerceIn(0.05f, 0.9f)),
                        color.copy(alpha = (intensity * 0.45f).coerceIn(0.02f, 0.6f)),
                        Color.Transparent
                    ),
                    center = center,
                    radius = radius
                ),
                radius = radius,
                center = center
            )
        }
    }
}
