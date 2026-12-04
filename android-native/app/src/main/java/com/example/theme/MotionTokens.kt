package com.example.theme

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.SpringSpec
import androidx.compose.animation.core.spring
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import kotlinx.serialization.Serializable

/**
 * Single source of truth for all motion in FlipOS.
 * Strictly spring-based physics (no linear or ease-in-out curves).
 */
@Serializable
enum class SpringKind(val label: String) {
    GENTLE("GENTLE"),
    SNAPPY("SNAPPY"),
    BOUNCY("BOUNCY")
}

object MotionTokens {
    // 1. Gentle: large card morphs, sheet reveals, layout reflow
    const val GENTLE_STIFFNESS = 220f
    const val GENTLE_DAMPING = 0.86f

    // 2. Snappy: press feedback, tabs, micro-switches, icon transitions
    const val SNAPPY_STIFFNESS = 520f
    const val SNAPPY_DAMPING = 0.80f

    // 3. Bouncy: liquid droplets, badge selection, drag release overshoot
    const val BOUNCY_STIFFNESS = 340f
    const val BOUNCY_DAMPING = 0.56f

    fun <T> spec(kind: SpringKind): SpringSpec<T> = when (kind) {
        SpringKind.GENTLE -> gentle()
        SpringKind.SNAPPY -> snappy()
        SpringKind.BOUNCY -> bouncy()
    }

    fun <T> gentle(visibilityThreshold: T? = null): SpringSpec<T> =
        spring(
            dampingRatio = GENTLE_DAMPING,
            stiffness = GENTLE_STIFFNESS,
            visibilityThreshold = visibilityThreshold
        )

    fun <T> snappy(visibilityThreshold: T? = null): SpringSpec<T> =
        spring(
            dampingRatio = SNAPPY_DAMPING,
            stiffness = SNAPPY_STIFFNESS,
            visibilityThreshold = visibilityThreshold
        )

    fun <T> bouncy(visibilityThreshold: T? = null): SpringSpec<T> =
        spring(
            dampingRatio = BOUNCY_DAMPING,
            stiffness = BOUNCY_STIFFNESS,
            visibilityThreshold = visibilityThreshold
        )

    fun dpGentle(): SpringSpec<Dp> = spring(GENTLE_DAMPING, GENTLE_STIFFNESS)
    fun dpSnappy(): SpringSpec<Dp> = spring(SNAPPY_DAMPING, SNAPPY_STIFFNESS)
    fun dpBouncy(): SpringSpec<Dp> = spring(BOUNCY_DAMPING, BOUNCY_STIFFNESS)

    fun offsetGentle(): SpringSpec<IntOffset> = spring(GENTLE_DAMPING, GENTLE_STIFFNESS)
    fun sizeGentle(): SpringSpec<IntSize> = spring(GENTLE_DAMPING, GENTLE_STIFFNESS)

    const val PRESS_SCALE = 0.97f
    const val LIFT_SCALE = 1.035f
}
