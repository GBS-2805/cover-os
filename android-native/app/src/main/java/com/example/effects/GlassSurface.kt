package com.example.effects

import android.os.Build
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.theme.FlipTheme

/**
 * Frosted glass surface for floating docks, toolbars, and control capsules.
 * Combines translucent tinted fill with a directional bright specular rim.
 */
@Composable
fun GlassSurface(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(32.dp),
    fillColor: Color = FlipTheme.look.glassFill,
    rimColor: Color = FlipTheme.look.glassRim,
    rimWidth: Dp = 1.dp,
    content: @Composable BoxScope.() -> Unit
) {
    val rimBrush = Brush.verticalGradient(
        colors = listOf(
            rimColor,
            rimColor.copy(alpha = rimColor.alpha * 0.35f),
            rimColor.copy(alpha = rimColor.alpha * 0.6f)
        )
    )

    val surfaceBrush = Brush.verticalGradient(
        colors = listOf(
            fillColor.copy(alpha = (fillColor.alpha + 0.06f).coerceAtMost(0.95f)),
            fillColor
        )
    )

    Box(
        modifier = modifier
            .clip(shape)
            .background(surfaceBrush)
            .border(BorderStroke(rimWidth, rimBrush), shape),
        content = content
    )
}
