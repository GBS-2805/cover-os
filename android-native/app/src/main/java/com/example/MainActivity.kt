package com.example

import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.Display
import android.view.ViewGroup
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color as ComposeColor
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.testTag
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.example.screens.AppDestination
import com.example.screens.FlipOsApp
import com.example.screens.LauncherViewModel
import com.example.system.CoverWakeService
import com.example.system.DisplayLayoutSpec
import com.example.system.DisplayScreenConfiguration
import com.example.system.FoldStateDetector
import com.example.system.NavHostRenderMode
import com.example.system.ScreenLayoutMode
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private val launcherViewModel: LauncherViewModel by lazy {
        ViewModelProvider(this)[LauncherViewModel::class.java]
    }

    private val displayScreenConfiguration: DisplayScreenConfiguration by lazy {
        DisplayScreenConfiguration(resources)
    }

    private val displayLayoutSpecFlow = MutableStateFlow(
        DisplayLayoutSpec(
            mode = ScreenLayoutMode.MAIN,
            renderMode = NavHostRenderMode.MAIN_21_9_DESKTOP,
            smallestScreenWidthDp = 411,
            screenWidthDp = 411,
            screenHeightDp = 915,
            aspectRatio = 411f / 915f,
            targetResolutionLabel = "21:9",
            physicalTargetWidthPx = DisplayScreenConfiguration.MAIN_WIDTH_PX,
            physicalTargetHeightPx = DisplayScreenConfiguration.MAIN_HEIGHT_PX
        )
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applyFullBleedWindowSetup()

        val initialSpec = refreshDisplayLayoutSpec(resources.configuration)
        handleCoverWakeIntent(intent, initialSpec)

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                launcherViewModel.uiState
                    .map { it.settings.wakeOnCoverScreen }
                    .distinctUntilChanged()
                    .collect { wakeEnabled ->
                        applyCoverWakeWindowFlags(wakeEnabled)
                    }
            }
        }

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                combine(
                    launcherViewModel.uiState.map { it.destination }.distinctUntilChanged(),
                    displayLayoutSpecFlow
                ) { destination, spec ->
                    destination == AppDestination.COVER_PLAY && spec.isCoverLayout
                }
                    .distinctUntilChanged()
                    .collect { immersiveCover ->
                        applyCoverImmersiveSystemBars(immersiveCover)
                    }
            }
        }

        setContent {
            val layoutSpec by displayLayoutSpecFlow.collectAsStateWithLifecycle()
            ConfigurationAwareRootContainer(
                activitySmallestScreenWidthDp = resources.configuration.smallestScreenWidthDp,
                layoutSpec = layoutSpec,
                onConfigurationObserved = { observedConfig ->
                    refreshDisplayLayoutSpec(observedConfig)
                }
            ) { resolvedSpec ->
                FlipOsApp(
                    viewModel = launcherViewModel,
                    activityDisplaySpec = resolvedSpec
                )
            }
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        applyFullBleedCutoutMode()
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        refreshDisplayLayoutSpec(resources.configuration)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applyFullBleedCutoutMode()
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        val wasCover = displayLayoutSpecFlow.value.isCoverLayout
        val updated = refreshDisplayLayoutSpec(newConfig)
        val currentDest = launcherViewModel.uiState.value.destination
        if (!wasCover && updated.isCoverLayout && currentDest == AppDestination.HOME) {
            launcherViewModel.navigateTo(AppDestination.COVER_PLAY)
        } else if (wasCover && !updated.isCoverLayout && currentDest == AppDestination.COVER_PLAY) {
            launcherViewModel.navigateTo(AppDestination.HOME)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val updated = refreshDisplayLayoutSpec(resources.configuration)
        handleCoverWakeIntent(intent, updated)
    }

    override fun onResume() {
        super.onResume()
        applyFullBleedCutoutMode()
        val updated = refreshDisplayLayoutSpec(resources.configuration)
        handleCoverWakeIntent(intent, updated, startupOnly = false)
        CoverWakeService.dismissWakeTriggerNotification(this)
        launcherViewModel.refreshOsCapabilities()
    }

    private fun applyFullBleedWindowSetup() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT)
        )
        applyFullBleedCutoutMode()
    }

    private fun refreshDisplayLayoutSpec(configOverride: Configuration? = null): DisplayLayoutSpec {
        val currentDisplayId = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            runCatching { display?.displayId }.getOrNull() ?: Display.DEFAULT_DISPLAY
        } else {
            @Suppress("DEPRECATION")
            runCatching { windowManager.defaultDisplay?.displayId }.getOrNull()
                ?: Display.DEFAULT_DISPLAY
        }

        val activeConfig = configOverride ?: resources.configuration
        // Explicitly inspect resources.configuration.smallestScreenWidthDp alongside fold state
        val resourceSmallestWidthDp = resources.configuration.smallestScreenWidthDp
        val foldSnapshot = FoldStateDetector.detectCurrentPosture(this)
        val effectiveConfig = Configuration(activeConfig).apply {
            if (smallestScreenWidthDp <= 0 && resourceSmallestWidthDp > 0) {
                smallestScreenWidthDp = resourceSmallestWidthDp
            }
        }
        val spec = displayScreenConfiguration.updateFromConfiguration(
            configuration = effectiveConfig,
            displayId = currentDisplayId,
            isFoldedPosture = foldSnapshot.isFoldedToCover
        )
        displayLayoutSpecFlow.value = spec
        return spec
    }

    private fun handleCoverWakeIntent(
        intent: Intent?,
        spec: DisplayLayoutSpec,
        startupOnly: Boolean = true
    ) {
        val explicitCoverWake =
            intent?.action == CoverWakeService.ACTION_LAUNCH_COVER_OS ||
                intent?.getBooleanExtra(CoverWakeService.EXTRA_OPEN_COVER_PLAY, false) == true
        val currentDest = launcherViewModel.uiState.value.destination
        val isFoldedOrCover = spec.isCoverLayout || spec.isFoldedPosture
        if (explicitCoverWake || (isFoldedOrCover && (startupOnly || currentDest == AppDestination.HOME))) {
            launcherViewModel.navigateTo(AppDestination.COVER_PLAY)
        }
    }

    private fun applyFullBleedCutoutMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
            window.isStatusBarContrastEnforced = false
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
    }

    private fun applyCoverImmersiveSystemBars(immersiveCover: Boolean) {
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false
        if (immersiveCover) {
            controller.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    @Suppress("DEPRECATION")
    private fun applyCoverWakeWindowFlags(enabled: Boolean) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(enabled)
            setTurnScreenOn(enabled)
        } else {
            val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            if (enabled) {
                window.addFlags(flags)
            } else {
                window.clearFlags(flags)
            }
        }
    }
}

/**
 * Configuration-aware root container hosted directly by [MainActivity].
 * Checks [Configuration.smallestScreenWidthDp] (from `resources.configuration` and
 * `LocalConfiguration.current`) plus live window bounds to select between the 948x1048
 * Cover layout and the 21:9 Main layout while filling 100% of the screen without capture scaling.
 */
@Composable
fun ConfigurationAwareRootContainer(
    activitySmallestScreenWidthDp: Int,
    layoutSpec: DisplayLayoutSpec,
    onConfigurationObserved: (Configuration) -> Unit,
    content: @Composable (DisplayLayoutSpec) -> Unit
) {
    val localConfig = LocalConfiguration.current
    LaunchedEffect(localConfig, activitySmallestScreenWidthDp) {
        onConfigurationObserved(localConfig)
    }

    Surface(
        modifier = Modifier
            .fillMaxSize()
            .background(ComposeColor.Black)
            .testTag("main_root_container"),
        color = ComposeColor.Black
    ) {
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val effectiveSwDp = when {
                localConfig.smallestScreenWidthDp > 0 -> localConfig.smallestScreenWidthDp
                activitySmallestScreenWidthDp > 0 -> activitySmallestScreenWidthDp
                else -> minOf(maxWidth.value.toInt(), maxHeight.value.toInt()).coerceAtLeast(1)
            }
            val resolvedSpec = if (layoutSpec.isFoldedPosture || layoutSpec.displayId != Display.DEFAULT_DISPLAY) {
                layoutSpec
            } else {
                DisplayScreenConfiguration.classify(
                    smallestScreenWidthDp = effectiveSwDp,
                    screenWidthDp = maxWidth.value.toInt().coerceAtLeast(localConfig.screenWidthDp),
                    screenHeightDp = maxHeight.value.toInt().coerceAtLeast(localConfig.screenHeightDp),
                    displayId = layoutSpec.displayId,
                    isFoldedPosture = layoutSpec.isFoldedPosture
                )
            }
            content(resolvedSpec)
        }
    }
}
