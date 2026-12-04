package com.example.system

import android.content.Context
import android.content.res.Configuration
import android.content.res.Resources
import android.view.Display
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

enum class ScreenLayoutMode {
    COVER,
    MAIN
}

enum class NavHostRenderMode {
    COVER_948X1048_FULL_BLEED,
    MAIN_21_9_DESKTOP
}

typealias DeviceProfile = ScreenLayoutMode

data class DisplayLayoutSpec(
    val mode: ScreenLayoutMode,
    val renderMode: NavHostRenderMode,
    val smallestScreenWidthDp: Int,
    val screenWidthDp: Int,
    val screenHeightDp: Int,
    val aspectRatio: Float,
    val targetResolutionLabel: String,
    val physicalTargetWidthPx: Int,
    val physicalTargetHeightPx: Int,
    val displayId: Int = Display.DEFAULT_DISPLAY,
    val isFoldedPosture: Boolean = false,
    val contentMaxWidthDp: Int = if (mode == ScreenLayoutMode.COVER) 474 else 580,
    val horizontalPaddingDp: Int = if (mode == ScreenLayoutMode.COVER) 12 else 18,
    val cardCornerRadiusDp: Int = if (mode == ScreenLayoutMode.COVER) 14 else 20
) {
    val deviceProfile: DeviceProfile
        get() = mode

    val isCoverLayout: Boolean
        get() = mode == ScreenLayoutMode.COVER

    val isMainLayout: Boolean
        get() = mode == ScreenLayoutMode.MAIN
}

/**
 * Inspects [android.content.res.Configuration.smallestScreenWidthDp] (alongside screen bounds,
 * display ID, and fold posture) to dynamically adjust the root NavHost's rendering mode between
 * the physical 948x1048 Galaxy Z Flip 7 Cover UI and the 21:9 Main OS layout.
 */
class DisplayScreenConfiguration(
    private val resources: Resources
) {
    constructor(context: Context) : this(context.resources)

    var currentSpec by mutableStateOf(
        resolve(configuration = resources.configuration)
    )
        private set

    fun detectProfile(
        displayId: Int = Display.DEFAULT_DISPLAY,
        isFoldedPosture: Boolean = false
    ): DisplayLayoutSpec {
        val spec = resolve(
            configuration = resources.configuration,
            displayId = displayId,
            isFoldedPosture = isFoldedPosture
        )
        currentSpec = spec
        return spec
    }

    fun updateFromConfiguration(
        configuration: Configuration = resources.configuration,
        displayId: Int = Display.DEFAULT_DISPLAY,
        isFoldedPosture: Boolean = false
    ): DisplayLayoutSpec {
        val spec = resolve(
            configuration = configuration,
            displayId = displayId,
            isFoldedPosture = isFoldedPosture
        )
        currentSpec = spec
        return spec
    }

    fun getSmallestScreenWidthDp(): Int = resources.configuration.smallestScreenWidthDp

    companion object {
        const val COVER_WIDTH_PX = 948
        const val COVER_HEIGHT_PX = 1048
        const val COVER_ASPECT_RATIO = COVER_WIDTH_PX.toFloat() / COVER_HEIGHT_PX.toFloat()
        const val MAIN_WIDTH_PX = 1080
        const val MAIN_HEIGHT_PX = 2520
        const val MAIN_ASPECT_RATIO = 21f / 9f

        fun resolve(
            context: Context,
            resources: Resources = context.resources,
            displayId: Int = Display.DEFAULT_DISPLAY,
            isFoldedPosture: Boolean = false
        ): DisplayLayoutSpec {
            return resolve(
                configuration = resources.configuration,
                displayId = displayId,
                isFoldedPosture = isFoldedPosture
            )
        }

        fun resolve(
            configuration: Configuration,
            displayId: Int = Display.DEFAULT_DISPLAY,
            isFoldedPosture: Boolean = false
        ): DisplayLayoutSpec {
            return classify(
                smallestScreenWidthDp = configuration.smallestScreenWidthDp,
                screenWidthDp = configuration.screenWidthDp,
                screenHeightDp = configuration.screenHeightDp,
                displayId = displayId,
                isFoldedPosture = isFoldedPosture
            )
        }

        fun classify(
            smallestScreenWidthDp: Int,
            screenWidthDp: Int,
            screenHeightDp: Int,
            displayId: Int = Display.DEFAULT_DISPLAY,
            isFoldedPosture: Boolean = false
        ): DisplayLayoutSpec {
            val hasBounds = screenWidthDp > 0 && screenHeightDp > 0
            val safeW = screenWidthDp.coerceAtLeast(1)
            val safeH = screenHeightDp.coerceAtLeast(1)
            val longDp = maxOf(safeW, safeH)
            val shortDp = minOf(safeW, safeH)
            val effectiveSwDp = if (smallestScreenWidthDp > 0) smallestScreenWidthDp else shortDp
            val aspect = if (hasBounds) safeW.toFloat() / safeH.toFloat() else COVER_ASPECT_RATIO
            val longToShortRatio = longDp.toFloat() / shortDp.toFloat()

            val mode = when {
                // Secondary cover display or folded hinge posture always targets the 948x1048 Cover profile
                displayId != Display.DEFAULT_DISPLAY || isFoldedPosture -> ScreenLayoutMode.COVER
                // Synthetic Configuration with only smallestScreenWidthDp populated
                !hasBounds && smallestScreenWidthDp in 420..599 -> ScreenLayoutMode.COVER
                !hasBounds && smallestScreenWidthDp > 0 -> ScreenLayoutMode.MAIN
                // 21:9 unfolded Main display (~2.2–2.33 ratio) or tall standard portrait phones
                longToShortRatio >= 1.65f -> ScreenLayoutMode.MAIN
                // Physical 948x1048 Galaxy Z Flip 7 Cover Screen across all Samsung DPI buckets
                // (240dpi sw632dp, 320dpi sw474dp, 360dpi sw421dp, 420dpi sw361dp) & FlexWindow
                effectiveSwDp >= 340 && longDp < 720 -> ScreenLayoutMode.COVER
                else -> ScreenLayoutMode.MAIN
            }

            val renderMode = if (mode == ScreenLayoutMode.COVER) {
                NavHostRenderMode.COVER_948X1048_FULL_BLEED
            } else {
                NavHostRenderMode.MAIN_21_9_DESKTOP
            }

            return DisplayLayoutSpec(
                mode = mode,
                renderMode = renderMode,
                smallestScreenWidthDp = effectiveSwDp,
                screenWidthDp = safeW,
                screenHeightDp = safeH,
                aspectRatio = aspect,
                targetResolutionLabel = if (mode == ScreenLayoutMode.COVER) "948x1048" else "21:9",
                physicalTargetWidthPx = if (mode == ScreenLayoutMode.COVER) COVER_WIDTH_PX else MAIN_WIDTH_PX,
                physicalTargetHeightPx = if (mode == ScreenLayoutMode.COVER) COVER_HEIGHT_PX else MAIN_HEIGHT_PX,
                displayId = displayId,
                isFoldedPosture = isFoldedPosture,
                contentMaxWidthDp = if (mode == ScreenLayoutMode.COVER) 474 else 580,
                horizontalPaddingDp = if (mode == ScreenLayoutMode.COVER) 12 else 18,
                cardCornerRadiusDp = if (mode == ScreenLayoutMode.COVER) 14 else 20
            )
        }

        fun isCoverScreenFromDimensions(
            widthDp: Float,
            heightDp: Float,
            displayId: Int = Display.DEFAULT_DISPLAY,
            isFoldedPosture: Boolean = false
        ): Boolean {
            if (displayId != Display.DEFAULT_DISPLAY || isFoldedPosture) return true
            if (widthDp <= 0f || heightDp <= 0f) return false
            val wInt = widthDp.toInt().coerceAtLeast(1)
            val hInt = heightDp.toInt().coerceAtLeast(1)
            return classify(
                smallestScreenWidthDp = minOf(wInt, hInt),
                screenWidthDp = wInt,
                screenHeightDp = hInt,
                displayId = displayId,
                isFoldedPosture = isFoldedPosture
            ).isCoverLayout
        }
    }
}

@Composable
fun rememberDisplayScreenConfiguration(
    context: Context,
    configuration: Configuration,
    displayId: Int = Display.DEFAULT_DISPLAY,
    isFoldedPosture: Boolean = false
): DisplayScreenConfiguration {
    val screenConfig = remember(context) { DisplayScreenConfiguration(context) }
    LaunchedEffect(screenConfig, configuration, displayId, isFoldedPosture) {
        screenConfig.updateFromConfiguration(
            configuration = configuration,
            displayId = displayId,
            isFoldedPosture = isFoldedPosture
        )
    }
    return screenConfig
}
