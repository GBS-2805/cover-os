package com.example.effects

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.ImageShader
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.toArgb
import com.example.theme.FlipTheme
import kotlin.random.Random

/**
 * Tactile procedural film-grain overlay, opacity tokenised by LookTokens.grainAlpha.
 * Uses a deterministic tiled ImageBitmap with 2px grain clusters so texture stays crisp at 120Hz.
 */
@Composable
fun GrainOverlay(
    modifier: Modifier = Modifier,
    alpha: Float = FlipTheme.look.grainAlpha,
    isDarkSurface: Boolean = FlipTheme.look.isDark
) {
    val tile = remember(isDarkSurface) { buildGrainTile(160, isDarkSurface) }
    val brush = remember(tile) {
        ShaderBrush(
            ImageShader(
                image = tile,
                tileModeX = TileMode.Repeated,
                tileModeY = TileMode.Repeated
            )
        )
    }

    Canvas(modifier = modifier.fillMaxSize()) {
        drawRect(
            brush = brush,
            alpha = (alpha * 1.45f).coerceIn(0f, 0.35f)
        )
    }
}

private fun buildGrainTile(size: Int, isDark: Boolean): ImageBitmap {
    val androidBitmap = android.graphics.Bitmap.createBitmap(
        size,
        size,
        android.graphics.Bitmap.Config.ARGB_8888
    )
    val rng = Random(4207)
    val pixels = IntArray(size * size)
    for (y in 0 until size) {
        for (x in 0 until size) {
            val idx = y * size + x
            val v = rng.nextFloat()
            val argb = when {
                v > 0.68f -> {
                    val a = ((v - 0.68f) / 0.32f * 220f).toInt().coerceIn(0, 255)
                    if (isDark) Color(1f, 0.99f, 0.95f, a / 255f).toArgb()
                    else Color(0.10f, 0.08f, 0.07f, a / 255f).toArgb()
                }
                v < 0.24f -> {
                    val a = ((0.24f - v) / 0.24f * 165f).toInt().coerceIn(0, 255)
                    if (isDark) Color(0f, 0f, 0f, a / 255f).toArgb()
                    else Color(1f, 0.99f, 0.97f, a / 255f).toArgb()
                }
                else -> android.graphics.Color.TRANSPARENT
            }
            pixels[idx] = argb
        }
    }
    androidBitmap.setPixels(pixels, 0, size, 0, 0, size, size)
    return androidBitmap.asImageBitmap()
}
