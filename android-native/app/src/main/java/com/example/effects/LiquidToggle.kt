package com.example.effects

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.theme.FlipTheme
import com.example.theme.MotionTokens
import kotlin.math.abs

/**
 * LiquidToggle: Bencho-style liquid switch whose droplet stretches across the track
 * with an elastic metaball meniscus neck before snapping into place with bouncy spring physics.
 */
@Composable
fun LiquidToggle(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    contentDesc: String = "Toggle",
    testTagName: String = "liquid_toggle",
    trackWidth: Dp = 62.dp,
    trackHeight: Dp = 34.dp,
    activeColor: Color = FlipTheme.look.accent,
    trackColor: Color = FlipTheme.look.surfaceDarkPill,
    inactiveThumbColor: Color = FlipTheme.look.inkMuted
) {
    val thumbProgress = remember { Animatable(if (checked) 1f else 0f) }

    LaunchedEffect(checked) {
        thumbProgress.animateTo(
            targetValue = if (checked) 1f else 0f,
            animationSpec = MotionTokens.bouncy()
        )
    }

    val thumbColor by animateColorAsState(
        targetValue = if (checked) activeColor else inactiveThumbColor,
        animationSpec = MotionTokens.snappy(),
        label = "liquidToggleThumbColor"
    )

    val trackBg by animateColorAsState(
        targetValue = if (checked) trackColor else trackColor.copy(alpha = 0.72f),
        animationSpec = MotionTokens.snappy(),
        label = "liquidToggleTrackColor"
    )

    val p = thumbProgress.value
    val v = thumbProgress.velocity
    // Dramatic mid-travel liquid elongation + velocity stretch
    val midTravelBell = (1f - abs(p - 0.5f) * 2f).coerceIn(0f, 1f)
    val velocityStretch = (abs(v) * 0.085f).coerceIn(0f, 0.55f)
    val stretchFactor = 1.08f + midTravelBell * 0.78f + velocityStretch
    val squeezeY = (1f - (stretchFactor - 1f) * 0.16f).coerceIn(0.76f, 1f)

    Box(
        modifier = modifier
            .widthIn(min = trackWidth)
            .heightIn(min = 48.dp)
            .testTag(testTagName)
            .semantics { contentDescription = contentDesc }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                role = Role.Switch
            ) { onCheckedChange(!checked) },
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.size(width = trackWidth, height = trackHeight)) {
            val w = size.width
            val h = size.height
            val pad = h * 0.12f
            val baseDiameter = h - pad * 2f
            val baseRadius = baseDiameter / 2f

            // Track capsule
            drawRoundRect(
                color = trackBg,
                topLeft = Offset.Zero,
                size = Size(w, h),
                cornerRadius = CornerRadius(h / 2f, h / 2f)
            )

            // Droplet travel bounds
            val minCenterX = pad + baseRadius
            val maxCenterX = w - pad - baseRadius
            val clampedP = p.coerceIn(-0.08f, 1.08f)
            val centerX = minCenterX + (maxCenterX - minCenterX) * clampedP

            // Residual liquid anchor meniscus at the resting pole during travel
            if (midTravelBell > 0.05f) {
                val anchorX = if (checked) minCenterX else maxCenterX
                val anchorR = baseRadius * (0.48f * midTravelBell)
                val bridge = buildMetaballBridge(
                    c1 = Offset(anchorX, h / 2f),
                    r1 = anchorR,
                    c2 = Offset(centerX, h / 2f),
                    r2 = baseRadius * 0.92f,
                    v = 0.65f,
                    maxDistance = w
                )
                if (bridge != null) {
                    drawPath(path = bridge, color = thumbColor)
                }
                drawCircle(
                    color = thumbColor,
                    radius = anchorR,
                    center = Offset(anchorX, h / 2f)
                )
            }

            // Main elastic liquid droplet
            val stretchedW = (baseDiameter * stretchFactor).coerceAtMost(w - pad * 2f)
            val stretchedH = baseDiameter * squeezeY
            val left = (centerX - stretchedW / 2f).coerceIn(pad, w - pad - stretchedW)
            val top = (h - stretchedH) / 2f

            drawRoundRect(
                color = thumbColor,
                topLeft = Offset(left, top),
                size = Size(stretchedW, stretchedH),
                cornerRadius = CornerRadius(stretchedH / 2f, stretchedH / 2f)
            )

            // Glossy droplet specular highlight so it reads as liquid, not a flat stock knob
            drawRoundRect(
                color = Color.White.copy(alpha = if (checked) 0.34f else 0.22f),
                topLeft = Offset(left + stretchedW * 0.22f, top + stretchedH * 0.16f),
                size = Size(stretchedW * 0.42f, stretchedH * 0.20f),
                cornerRadius = CornerRadius(stretchedH * 0.12f, stretchedH * 0.12f)
            )
        }
    }
}
