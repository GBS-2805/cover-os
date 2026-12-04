package com.example.effects

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp
import com.example.theme.FlipTheme
import com.example.theme.FrauncesFontFamily
import kotlin.math.sin

/**
 * Headline word rendered in a thermal heat palette (deep blue -> teal -> yellow -> hot orange)
 * with the heat field slowly shifting.
 * Intended strictly for the Patterns headline and the Studio title.
 */
@Composable
fun ThermalWord(
    text: String,
    modifier: Modifier = Modifier,
    fontSize: TextUnit = 40.sp,
    palette: List<Color> = FlipTheme.look.thermalPalette
) {
    var phase by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(Unit) {
        var lastNanos = 0L
        while (true) {
            withFrameNanos { nanos ->
                if (lastNanos != 0L) {
                    val dt = (nanos - lastNanos) / 1_000_000_000f
                    phase = (phase + dt * 0.45f) % (Math.PI.toFloat() * 2f)
                }
                lastNanos = nanos
            }
        }
    }

    val shift = (sin(phase) * 0.5f + 0.5f) * 320f
    val brush = Brush.linearGradient(
        colors = palette + palette.reversed(),
        start = Offset(shift - 180f, 0f),
        end = Offset(shift + 420f, 180f),
        tileMode = TileMode.Mirror
    )

    Text(
        text = text,
        modifier = modifier,
        style = TextStyle(
            fontFamily = FrauncesFontFamily,
            fontWeight = FontWeight.SemiBold,
            fontSize = fontSize,
            lineHeight = fontSize * 1.15f,
            letterSpacing = (-1.0).sp,
            brush = brush
        ),
        maxLines = 1
    )
}
