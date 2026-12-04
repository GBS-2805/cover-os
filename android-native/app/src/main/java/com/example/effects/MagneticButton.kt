package com.example.effects

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.VectorConverter
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.theme.MotionTokens
import kotlinx.coroutines.launch
import kotlin.math.hypot

/**
 * MagneticButton: primary round buttons ease toward the finger within a small radius
 * and spring back cleanly on release.
 */
@Composable
fun MagneticButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    maxPullDp: Dp = 7.dp,
    contentDesc: String,
    testTagName: String,
    content: @Composable BoxScope.() -> Unit
) {
    val scope = rememberCoroutineScope()
    val pullOffset = remember { Animatable(Offset.Zero, Offset.VectorConverter) }
    var isPressed by remember { mutableStateOf(false) }

    val scale by animateFloatAsState(
        targetValue = if (isPressed) MotionTokens.PRESS_SCALE else 1f,
        animationSpec = MotionTokens.snappy(),
        label = "magneticScale"
    )

    Box(
        modifier = modifier
            .sizeIn(minWidth = 48.dp, minHeight = 48.dp)
            .testTag(testTagName)
            .semantics { contentDescription = contentDesc }
            .pointerInput(maxPullDp) {
                val maxPullPx = maxPullDp.toPx()
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        val change = event.changes.firstOrNull() ?: continue
                        val center = Offset(size.width / 2f, size.height / 2f)
                        when (event.type) {
                            PointerEventType.Press, PointerEventType.Move -> {
                                isPressed = change.pressed
                                if (change.pressed) {
                                    val delta = change.position - center
                                    val dist = hypot(delta.x, delta.y)
                                    val clamped = if (dist > maxPullPx && dist > 0.01f) {
                                        delta * (maxPullPx / dist)
                                    } else {
                                        delta
                                    }
                                    scope.launch {
                                        pullOffset.animateTo(clamped, MotionTokens.snappy())
                                    }
                                }
                            }
                            PointerEventType.Release, PointerEventType.Exit -> {
                                isPressed = false
                                scope.launch {
                                    pullOffset.animateTo(Offset.Zero, MotionTokens.bouncy())
                                }
                            }
                        }
                    }
                }
            }
            .pointerInput(onClick) {
                detectTapGestures(
                    onTap = { onClick() }
                )
            }
            .graphicsLayer {
                translationX = pullOffset.value.x
                translationY = pullOffset.value.y
                scaleX = scale
                scaleY = scale
            },
        contentAlignment = Alignment.Center,
        content = content
    )
}
