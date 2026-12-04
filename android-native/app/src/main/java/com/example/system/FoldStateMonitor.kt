package com.example.system

import android.app.Activity
import android.view.Display
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import androidx.window.layout.WindowLayoutInfo

enum class FoldPostureState {
    FLAT_UNFOLDED,
    HALF_OPEN_FLEX,
    FOLDED_COVER
}

data class FoldMonitorSnapshot(
    val posture: FoldPostureState = FoldPostureState.FLAT_UNFOLDED,
    val foldingFeature: FoldingFeature? = null,
    val isHalfOpenedFlex: Boolean = false,
    val isFoldedToCover: Boolean = false,
    val hingeBoundsHeightPx: Int = 0,
    val estimatedAngleDeg: Int = 180
)

/**
 * Monitors device fold posture using Jetpack WindowManager's [WindowInfoTracker] and
 * [FoldingFeature] API, exposing a Compose [mutableStateOf] snapshot ([foldState]) that
 * updates whenever the device folds, half-opens into Flex mode, or unfolds.
 */
class FoldStateMonitor(
    private val activity: Activity? = null
) {
    var foldState by mutableStateOf(FoldMonitorSnapshot())
        private set

    private var latestDisplaySpec: DisplayLayoutSpec = DisplayScreenConfiguration.classify(
        smallestScreenWidthDp = 411,
        screenWidthDp = 411,
        screenHeightDp = 915,
        displayId = Display.DEFAULT_DISPLAY,
        isFoldedPosture = false
    )
    private var latestFoldingFeature: FoldingFeature? = null

    fun syncDisplaySpec(
        displaySpec: DisplayLayoutSpec,
        onAngleUpdate: (Int) -> Unit = {}
    ) {
        latestDisplaySpec = displaySpec
        recomputeState(onAngleUpdate)
    }

    fun updateFromLayoutInfo(
        layoutInfo: WindowLayoutInfo,
        displaySpec: DisplayLayoutSpec = latestDisplaySpec,
        onAngleUpdate: (Int) -> Unit = {}
    ) {
        latestDisplaySpec = displaySpec
        latestFoldingFeature = layoutInfo.displayFeatures
            .filterIsInstance<FoldingFeature>()
            .firstOrNull()
        recomputeState(onAngleUpdate)
    }

    suspend fun collectFoldEvents(onAngleUpdate: (Int) -> Unit = {}) {
        val hostActivity = activity ?: return
        WindowInfoTracker.getOrCreate(hostActivity)
            .windowLayoutInfo(hostActivity)
            .collect { info ->
                updateFromLayoutInfo(
                    layoutInfo = info,
                    displaySpec = latestDisplaySpec,
                    onAngleUpdate = onAngleUpdate
                )
            }
    }

    private fun recomputeState(onAngleUpdate: (Int) -> Unit) {
        val feat = latestFoldingFeature
        val isCover = latestDisplaySpec.isCoverLayout || latestDisplaySpec.isFoldedPosture

        val posture = when {
            isCover -> FoldPostureState.FOLDED_COVER
            feat?.state == FoldingFeature.State.HALF_OPENED -> FoldPostureState.HALF_OPEN_FLEX
            feat?.state == FoldingFeature.State.FLAT -> FoldPostureState.FLAT_UNFOLDED
            else -> FoldPostureState.FLAT_UNFOLDED
        }

        val isFlex = posture == FoldPostureState.HALF_OPEN_FLEX &&
            (feat == null || feat.orientation == FoldingFeature.Orientation.HORIZONTAL)

        val angleDeg = when (posture) {
            FoldPostureState.FOLDED_COVER -> 0
            FoldPostureState.HALF_OPEN_FLEX -> 92
            FoldPostureState.FLAT_UNFOLDED -> 180
        }

        val hingePx = if (feat != null && feat.state == FoldingFeature.State.HALF_OPENED) {
            feat.bounds.height()
        } else 0

        foldState = FoldMonitorSnapshot(
            posture = posture,
            foldingFeature = feat,
            isHalfOpenedFlex = isFlex,
            isFoldedToCover = posture == FoldPostureState.FOLDED_COVER,
            hingeBoundsHeightPx = hingePx,
            estimatedAngleDeg = angleDeg
        )
        onAngleUpdate(angleDeg)
    }
}

@Composable
fun rememberFoldStateMonitor(
    activity: Activity?,
    displaySpec: DisplayLayoutSpec,
    onAngleUpdate: (Int) -> Unit = {}
): FoldStateMonitor {
    val monitor = remember(activity) { FoldStateMonitor(activity) }

    LaunchedEffect(monitor, displaySpec) {
        monitor.syncDisplaySpec(displaySpec, onAngleUpdate)
    }

    LaunchedEffect(monitor, activity) {
        if (activity != null) {
            monitor.collectFoldEvents(onAngleUpdate)
        }
    }

    return monitor
}
