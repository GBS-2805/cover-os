package com.example.effects

import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.RenderEffect as AndroidRenderEffect
import android.graphics.Shader
import android.os.Build
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.graphicsLayer
import kotlin.math.PI
import kotlin.math.acos
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

data class GooNode(
    val center: Offset,
    val radius: Float,
    val color: Color
)

/**
 * Native Compose two-layer Gooey metaball container:
 * - Layer 1 (silhouette): Uses RenderEffect blur + alpha-threshold ColorMatrix on API 31+
 *   AND draws analytical metaball neck bridges on Canvas so gooey merging renders smoothly
 *   across all Android API levels without any WebView/CSS/HTML.
 * - Layer 2 (foreground): Crisp interactive labels/icons rendered cleanly above the goo layer.
 */
@Composable
fun GooContainer(
    nodes: List<GooNode>,
    gooAmount: Float = 0.72f,
    idleBreathing: Boolean = true,
    modifier: Modifier = Modifier,
    foreground: @Composable BoxScope.() -> Unit = {}
) {
    var idlePhase by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(idleBreathing) {
        if (!idleBreathing) return@LaunchedEffect
        var lastNanos = 0L
        while (true) {
            withFrameNanos { nanos ->
                if (lastNanos != 0L) {
                    val dt = (nanos - lastNanos) / 1_000_000_000f
                    idlePhase = (idlePhase + dt * 1.4f) % (2f * PI.toFloat())
                }
                lastNanos = nanos
            }
        }
    }

    val blurPx = (gooAmount.coerceIn(0f, 1.5f) * 24f).coerceAtLeast(1f)
    val useNativeRenderEffect = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && gooAmount > 0.05f

    val gooEffect = remember(blurPx, useNativeRenderEffect) {
        if (useNativeRenderEffect) {
            val blur = AndroidRenderEffect.createBlurEffect(
                blurPx,
                blurPx,
                Shader.TileMode.CLAMP
            )
            // Classic alpha contrast threshold: boosts alpha slope & cuts low alpha to crisp edge
            val alphaContrast = ColorMatrix(
                floatArrayOf(
                    1f, 0f, 0f, 0f, 0f,
                    0f, 1f, 0f, 0f, 0f,
                    0f, 0f, 1f, 0f, 0f,
                    0f, 0f, 0f, 22f, -10.5f * 255f
                )
            )
            val threshold = AndroidRenderEffect.createColorFilterEffect(
                ColorMatrixColorFilter(alphaContrast)
            )
            AndroidRenderEffect.createChainEffect(threshold, blur).asComposeRenderEffect()
        } else {
            null
        }
    }

    Box(modifier = modifier) {
        // Silhouette goo layer (underneath crisp foreground)
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    compositingStrategy = CompositingStrategy.Offscreen
                    if (gooEffect != null) {
                        renderEffect = gooEffect
                    }
                }
        ) {
            val animatedNodes = nodes.mapIndexed { idx, node ->
                if (!idleBreathing) node else {
                    val dx = cos(idlePhase + idx * 1.3f) * (2.5f * gooAmount)
                    val dy = sin(idlePhase * 0.9f + idx * 1.9f) * (2.5f * gooAmount)
                    node.copy(center = node.center + Offset(dx, dy))
                }
            }

            // Analytical metaball bridges between neighboring nodes
            if (gooAmount > 0.05f && animatedNodes.size > 1) {
                val maxDistFactor = 2.15f + gooAmount * 0.9f
                for (i in 0 until animatedNodes.size) {
                    for (j in i + 1 until animatedNodes.size) {
                        val a = animatedNodes[i]
                        val b = animatedNodes[j]
                        val d = hypot(b.center.x - a.center.x, b.center.y - a.center.y)
                        val threshold = (a.radius + b.radius) * maxDistFactor
                        if (d < threshold && d > 1f) {
                            val bridgePath = buildMetaballBridge(
                                c1 = a.center,
                                r1 = a.radius,
                                c2 = b.center,
                                r2 = b.radius,
                                v = (0.45f + gooAmount * 0.35f).coerceIn(0.2f, 0.9f),
                                handleLenRate = 2.4f
                            )
                            if (bridgePath != null) {
                                val midColor = lerpColor(a.color, b.color, 0.5f)
                                drawPath(path = bridgePath, color = midColor)
                            }
                        }
                    }
                }
            }

            animatedNodes.forEach { node ->
                drawCircle(
                    color = node.color,
                    radius = node.radius,
                    center = node.center
                )
            }
        }

        // Crisp foreground content layer
        foreground()
    }
}

private fun lerpColor(a: Color, b: Color, t: Float): Color {
    val ct = t.coerceIn(0f, 1f)
    return Color(
        red = a.red + (b.red - a.red) * ct,
        green = a.green + (b.green - a.green) * ct,
        blue = a.blue + (b.blue - a.blue) * ct,
        alpha = a.alpha + (b.alpha - a.alpha) * ct
    )
}

/**
 * Computes an organic SVG/Paper.js-style metaball bridge Path between two circles.
 */
fun buildMetaballBridge(
    c1: Offset,
    r1: Float,
    c2: Offset,
    r2: Float,
    v: Float = 0.55f,
    handleLenRate: Float = 2.4f,
    maxDistance: Float = (r1 + r2) * 3.1f
): Path? {
    val d = hypot(c2.x - c1.x, c2.y - c1.y)
    if (r1 <= 0f || r2 <= 0f || d <= kotlin.math.abs(r1 - r2) || d > maxDistance) {
        return null
    }

    val u1: Float
    val u2: Float
    if (d < r1 + r2) {
        u1 = acos(((r1 * r1 + d * d - r2 * r2) / (2f * r1 * d)).coerceIn(-1f, 1f))
        u2 = acos(((r2 * r2 + d * d - r1 * r1) / (2f * r2 * d)).coerceIn(-1f, 1f))
    } else {
        u1 = 0f
        u2 = 0f
    }

    val angleBetween = atan2(c2.y - c1.y, c2.x - c1.x)
    val maxSpread = acos(((r1 - r2) / d).coerceIn(-1f, 1f))
    val angle1a = angleBetween + u1 + (maxSpread - u1) * v
    val angle1b = angleBetween - u1 - (maxSpread - u1) * v
    val angle2a = angleBetween + PI.toFloat() - u2 - (PI.toFloat() - u2 - maxSpread) * v
    val angle2b = angleBetween - PI.toFloat() + u2 + (PI.toFloat() - u2 - maxSpread) * v

    val p1a = c1 + Offset(cos(angle1a) * r1, sin(angle1a) * r1)
    val p1b = c1 + Offset(cos(angle1b) * r1, sin(angle1b) * r1)
    val p2a = c2 + Offset(cos(angle2a) * r2, sin(angle2a) * r2)
    val p2b = c2 + Offset(cos(angle2b) * r2, sin(angle2b) * r2)

    val totalRadius = r1 + r2
    val d2Base = min(v * handleLenRate, hypot(p1a.x - p2a.x, p1a.y - p2a.y) / totalRadius)
    val d2 = d2Base * min(1f, d * 2f / totalRadius)
    val r1Scaled = r1 * d2
    val r2Scaled = r2 * d2

    val h1a = p1a + Offset(cos(angle1a - PI.toFloat() / 2f) * r1Scaled, sin(angle1a - PI.toFloat() / 2f) * r1Scaled)
    val h2a = p2a + Offset(cos(angle2a + PI.toFloat() / 2f) * r2Scaled, sin(angle2a + PI.toFloat() / 2f) * r2Scaled)
    val h2b = p2b + Offset(cos(angle2b - PI.toFloat() / 2f) * r2Scaled, sin(angle2b - PI.toFloat() / 2f) * r2Scaled)
    val h1b = p1b + Offset(cos(angle1b + PI.toFloat() / 2f) * r1Scaled, sin(angle1b + PI.toFloat() / 2f) * r1Scaled)

    return Path().apply {
        moveTo(p1a.x, p1a.y)
        cubicTo(h1a.x, h1a.y, h2a.x, h2a.y, p2a.x, p2a.y)
        lineTo(p2b.x, p2b.y)
        cubicTo(h2b.x, h2b.y, h1b.x, h1b.y, p1b.x, p1b.y)
        close()
    }
}
