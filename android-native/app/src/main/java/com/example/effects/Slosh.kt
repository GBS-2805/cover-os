package com.example.effects

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import com.example.theme.FlipTheme
import com.example.theme.MotionTokens
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin

/**
 * SloshStepsBar: progress / steps indicator with liquid slosh fill and ruler tick marks,
 * matching the Cover Face Steps pill & Reminder ruler.
 */
@Composable
fun SloshStepsBar(
    progress: Float,
    modifier: Modifier = Modifier,
    fillColor: Color = FlipTheme.look.accent,
    tickColor: Color = FlipTheme.look.ink,
    inactiveTickColor: Color = FlipTheme.look.inkSubtle,
    tickCount: Int = 34,
    showRulerTicks: Boolean = true,
    showLiquidFill: Boolean = true
) {
    val clamped = progress.coerceIn(0f, 1f)
    val animatedProgress = remember { Animatable(clamped) }
    val sloshTilt = remember { Animatable(0f) }
    var wavePhase by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(clamped) {
        val delta = clamped - animatedProgress.value
        launch {
            sloshTilt.snapTo((delta * 18f).coerceIn(-1f, 1f))
            sloshTilt.animateTo(0f, animationSpec = MotionTokens.bouncy())
        }
        animatedProgress.animateTo(clamped, animationSpec = MotionTokens.gentle())
    }

    LaunchedEffect(Unit) {
        var lastNanos = 0L
        while (true) {
            withFrameNanos { nanos ->
                if (lastNanos != 0L) {
                    val dt = (nanos - lastNanos) / 1_000_000_000f
                    wavePhase = (wavePhase + dt * 5.2f) % (2f * PI.toFloat())
                }
                lastNanos = nanos
            }
        }
    }

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val p = animatedProgress.value.coerceIn(0f, 1f)
        val tilt = sloshTilt.value

        if (showLiquidFill && p > 0.01f) {
            val clip = Path().apply {
                addRoundRect(
                    androidx.compose.ui.geometry.RoundRect(
                        left = 0f,
                        top = 0f,
                        right = w,
                        bottom = h,
                        cornerRadius = CornerRadius(h / 2f, h / 2f)
                    )
                )
            }
            clipPath(clip) {
                val fillW = w * p
                val waveAmp = (2.5f + abs(tilt) * 8f).coerceAtMost(h * 0.35f)
                val liquidPath = Path().apply {
                    moveTo(0f, h)
                    lineTo(0f, 0f)
                    lineTo(fillW, 0f)
                    val steps = 8
                    for (i in 0..steps) {
                        val fy = i / steps.toFloat()
                        val y = fy * h
                        val sloshOffset = sin(fy * PI.toFloat() * 1.4f + wavePhase) * waveAmp +
                            (0.5f - fy) * tilt * 14f
                        lineTo((fillW + sloshOffset).coerceIn(0f, w), y)
                    }
                    lineTo(0f, h)
                    close()
                }
                drawPath(path = liquidPath, color = fillColor.copy(alpha = 0.24f))
            }
        }

        if (showRulerTicks) {
            val paddingX = 2.dp.toPx()
            val usableW = (w - paddingX * 2f).coerceAtLeast(1f)
            val activeCutoff = p * (tickCount - 1)
            for (i in 0 until tickCount) {
                val x = paddingX + (i / (tickCount - 1f)) * usableW
                val isMajor = i % 4 == 0
                val isActive = i <= activeCutoff
                val tickH = if (isMajor) h * 0.72f else h * 0.44f
                val topY = (h - tickH) / 2f
                drawLine(
                    color = if (isActive) tickColor else inactiveTickColor,
                    start = Offset(x, topY),
                    end = Offset(x, topY + tickH),
                    strokeWidth = if (isMajor) 1.7.dp.toPx() else 1.2.dp.toPx(),
                    cap = StrokeCap.Round
                )
            }
        }
    }
}

/**
 * SloshSlider: interactive Bencho-style liquid slider whose fill sloshes against drag velocity.
 */
@Composable
fun SloshSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
    valueRange: ClosedFloatingPointRange<Float> = 0f..1f,
    accentColor: Color = FlipTheme.look.accent,
    trackColor: Color = FlipTheme.look.surfaceDarkPill
) {
    val span = (valueRange.endInclusive - valueRange.start).coerceAtLeast(0.0001f)
    val norm = ((value - valueRange.start) / span).coerceIn(0f, 1f)
    val scope = rememberCoroutineScope()
    val sloshVelocity = remember { Animatable(0f) }
    var wavePhase by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(Unit) {
        var lastNanos = 0L
        while (true) {
            withFrameNanos { nanos ->
                if (lastNanos != 0L) {
                    val dt = (nanos - lastNanos) / 1_000_000_000f
                    wavePhase = (wavePhase + dt * 6f) % (2f * PI.toFloat())
                }
                lastNanos = nanos
            }
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(48.dp)
            .pointerInput(valueRange) {
                detectTapGestures { offset ->
                    val fraction = (offset.x / size.width.toFloat()).coerceIn(0f, 1f)
                    val delta = fraction - norm
                    onValueChange(valueRange.start + fraction * span)
                    scope.launch {
                        sloshVelocity.snapTo((delta * 3f).coerceIn(-1f, 1f))
                        sloshVelocity.animateTo(0f, MotionTokens.bouncy())
                    }
                }
            }
            .pointerInput(valueRange) {
                detectHorizontalDragGestures(
                    onDragEnd = {
                        scope.launch {
                            sloshVelocity.animateTo(0f, MotionTokens.bouncy())
                        }
                    },
                    onHorizontalDrag = { change, dragAmount ->
                        change.consume()
                        val fraction = (change.position.x / size.width.toFloat()).coerceIn(0f, 1f)
                        onValueChange(valueRange.start + fraction * span)
                        scope.launch {
                            sloshVelocity.snapTo((-dragAmount / 28f).coerceIn(-1f, 1f))
                        }
                    }
                )
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val trackH = 26.dp.toPx()
            val top = (h - trackH) / 2f
            val corner = CornerRadius(trackH / 2f, trackH / 2f)

            drawRoundRect(
                color = trackColor,
                topLeft = Offset(0f, top),
                size = Size(w, trackH),
                cornerRadius = corner
            )

            val clip = Path().apply {
                addRoundRect(
                    androidx.compose.ui.geometry.RoundRect(
                        left = 0f,
                        top = top,
                        right = w,
                        bottom = top + trackH,
                        cornerRadius = corner
                    )
                )
            }

            val fillW = (w * norm).coerceAtLeast(trackH * 0.6f)
            val tilt = sloshVelocity.value
            val waveAmp = (2.2f + abs(tilt) * 9f)

            clipPath(clip) {
                val fillPath = Path().apply {
                    moveTo(0f, top + trackH)
                    lineTo(0f, top)
                    lineTo(fillW, top)
                    val steps = 8
                    for (i in 0..steps) {
                        val fy = i / steps.toFloat()
                        val y = top + fy * trackH
                        val sloshDx = sin(fy * PI.toFloat() * 1.5f + wavePhase) * waveAmp +
                            (0.5f - fy) * tilt * 16f
                        lineTo((fillW + sloshDx).coerceIn(0f, w), y)
                    }
                    lineTo(0f, top + trackH)
                    close()
                }
                drawPath(path = fillPath, color = accentColor)
            }

            // Crisp thumb pill inside right edge of fill
            val thumbX = (fillW - 8.dp.toPx()).coerceIn(8.dp.toPx(), w - 8.dp.toPx())
            drawCircle(
                color = Color.White.copy(alpha = 0.92f),
                radius = 4.dp.toPx(),
                center = Offset(thumbX, top + trackH / 2f)
            )
        }
    }
}
