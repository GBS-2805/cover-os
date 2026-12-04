package com.example.screens

import android.app.Activity
import android.os.Build
import android.view.Display
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.effects.GlassSurface
import com.example.effects.MagneticButton
import com.example.effects.RollingDigits
import com.example.effects.SloshSlider
import com.example.effects.springClickable
import com.example.faces.EditorPosture
import com.example.faces.EditorPrimaryTab
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.system.DisplayLayoutSpec
import com.example.system.DisplayScreenConfiguration
import com.example.system.FoldPostureState
import com.example.system.InstalledLaunchableApp
import com.example.system.NavHostRenderMode
import com.example.system.rememberFoldStateMonitor
import com.example.theme.FlipOsTheme
import com.example.theme.FlipTheme
import com.example.theme.FrauncesFontFamily
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.Looks
import com.example.theme.MotionTokens
import com.example.theme.SpaceGroteskFontFamily
import kotlinx.coroutines.delay
import kotlinx.serialization.Serializable

@Serializable
data object MainHomeRoute

@Serializable
data object CoverRoute

@Serializable
data object EditorRoute

@Serializable
data object SettingsRoute

private fun AppDestination.toNavRoute(): Any = when (this) {
    AppDestination.HOME -> MainHomeRoute
    AppDestination.COVER_PLAY -> CoverRoute
    AppDestination.EDITOR -> EditorRoute
    AppDestination.SETTINGS -> SettingsRoute
}

@Composable
fun FlipOsApp(
    viewModel: LauncherViewModel,
    activityDisplaySpec: DisplayLayoutSpec? = null
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val activity = context as? Activity
    val view = LocalView.current
    val configuration = LocalConfiguration.current
    val density = LocalDensity.current
    val displayId = remember(view, configuration, activityDisplaySpec?.displayId) {
        val fromSpec = activityDisplaySpec?.displayId ?: Display.DEFAULT_DISPLAY
        if (fromSpec != Display.DEFAULT_DISPLAY) {
            fromSpec
        } else {
            runCatching { view.display?.displayId }.getOrNull() ?: Display.DEFAULT_DISPLAY
        }
    }

    val displayScreenConfig = remember(context) { DisplayScreenConfiguration(context) }
    val displaySpec = activityDisplaySpec ?: remember(
        displayScreenConfig,
        configuration,
        displayId
    ) {
        displayScreenConfig.updateFromConfiguration(
            configuration = configuration,
            displayId = displayId,
            isFoldedPosture = false
        )
    }

    val foldStateMonitor = rememberFoldStateMonitor(
        activity = activity,
        displaySpec = displaySpec,
        onAngleUpdate = viewModel.feeds.telemetryFeed::updateFoldAngle
    )
    val foldSnapshot = foldStateMonitor.foldState

    LaunchedEffect(state.toastMessage) {
        if (state.toastMessage != null) {
            delay(2000L)
            viewModel.clearFeedback()
        }
    }

    // Automatically toggle root NavHost between Cover (948x1048) and Main (21:9) when FoldStateMonitor updates.
    var previousFoldPosture by remember { mutableStateOf(foldSnapshot.posture) }
    LaunchedEffect(foldSnapshot.posture) {
        when {
            foldSnapshot.posture == FoldPostureState.FOLDED_COVER &&
                state.destination == AppDestination.HOME -> {
                viewModel.navigateTo(AppDestination.COVER_PLAY)
            }
            foldSnapshot.posture != FoldPostureState.FOLDED_COVER &&
                previousFoldPosture == FoldPostureState.FOLDED_COVER &&
                state.destination == AppDestination.COVER_PLAY -> {
                viewModel.navigateTo(AppDestination.HOME)
            }
        }
        previousFoldPosture = foldSnapshot.posture
    }

    FlipOsTheme(
        look = Looks.Nocturne,
        monochrome = state.settings.startMonochrome
    ) {
        val lumen = FlipTheme.lumen
        val navController = rememberNavController()
        val isCoverRenderMode =
            displaySpec.renderMode == NavHostRenderMode.COVER_948X1048_FULL_BLEED ||
                foldSnapshot.isFoldedToCover
        val initialRoute = remember {
            if (isCoverRenderMode) CoverRoute else state.destination.toNavRoute()
        }

        val targetRoute = state.destination.toNavRoute()
        LaunchedEffect(targetRoute) {
            val currentDest = navController.currentBackStackEntry?.destination
            if (currentDest?.hasRoute(targetRoute::class) != true) {
                navController.navigate(targetRoute) {
                    popUpTo(navController.graph.id) { inclusive = true }
                    launchSingleTop = true
                }
            }
        }

        val effectiveIsFlex = state.isFlexModeOverride || foldSnapshot.isHalfOpenedFlex
        val hingeDp = if (foldSnapshot.hingeBoundsHeightPx > 0) {
            with(density) { foldSnapshot.hingeBoundsHeightPx.toDp().value }
        } else 24f

        val isFullBleedCover = isCoverRenderMode || state.destination == AppDestination.COVER_PLAY

        BackHandler(
            enabled = state.showAppsDrawerSheet ||
                state.showMusicQuickSheet ||
                state.showNotesQuickDialog ||
                state.destination != AppDestination.HOME
        ) {
            when {
                state.showAppsDrawerSheet -> viewModel.openAppsDrawer(false)
                state.showMusicQuickSheet -> viewModel.setShowMusicSheet(false)
                state.showNotesQuickDialog -> viewModel.setShowNotesDialog(false)
                state.destination == AppDestination.EDITOR && state.inspectedPieceId != null ->
                    viewModel.closePieceInspector()
                state.destination != AppDestination.HOME ->
                    viewModel.navigateTo(AppDestination.HOME)
            }
        }

        Surface(
            modifier = Modifier.fillMaxSize(),
            color = lumen.canvas
        ) {
            Box(modifier = Modifier.fillMaxSize()) {
                NavHost(
                    navController = navController,
                    startDestination = initialRoute,
                    enterTransition = { fadeIn(MotionTokens.snappy()) },
                    exitTransition = { fadeOut(MotionTokens.snappy()) },
                    popEnterTransition = { fadeIn(MotionTokens.snappy()) },
                    popExitTransition = { fadeOut(MotionTokens.snappy()) },
                    modifier = if (isFullBleedCover) {
                        Modifier.fillMaxSize()
                    } else {
                        Modifier.fillMaxSize().statusBarsPadding()
                    }
                ) {
                    composable<MainHomeRoute> {
                        val activePreset = state.presets.find { it.id == state.activePresetId }
                        MainHomeScreen(
                            coverConfig = state.coverConfig,
                            mainConfig = state.mainConfig,
                            activePreset = activePreset,
                            settings = state.settings,
                            feeds = viewModel.feeds,
                            installedApps = state.installedApps,
                            pinnedAppPackages = state.pinnedAppPackages,
                            torchEnabled = state.torchEnabled,
                            isFlexMode = effectiveIsFlex,
                            hingeHeightDp = hingeDp,
                            onOpenCoverPlay = { viewModel.navigateTo(AppDestination.COVER_PLAY) },
                            onOpenAppsDrawer = { viewModel.openAppsDrawer(true) },
                            onOpenEditor = { posture, tab ->
                                viewModel.openEditor(posture = posture, tab = tab)
                            },
                            onOpenSettings = { viewModel.navigateTo(AppDestination.SETTINGS) },
                            onOpenMusicSheet = { viewModel.setShowMusicSheet(true) },
                            onOpenNotesDialog = { viewModel.setShowNotesDialog(true) },
                            onRefreshWeather = viewModel::refreshWeatherAndLiveSensors,
                            onPlayPauseMedia = viewModel::mediaTogglePlayPause,
                            onSkipNextMedia = viewModel::mediaSkipNext,
                            onSkipPrevMedia = viewModel::mediaSkipPrevious,
                            onToggleFlexTest = viewModel::toggleFlexOverride,
                            onLaunchApp = { app -> viewModel.launchInstalledApp(app.packageName, app.label) },
                            onTogglePinApp = { app -> viewModel.togglePinApp(app.packageName, app.label) },
                            onQuickAction = viewModel::handleCoverQuickAction,
                            displaySpec = displaySpec
                        )
                    }

                    composable<CoverRoute> {
                        val activePresetName = state.presets.find { it.id == state.activePresetId }?.name
                        CoverScreen(
                            config = state.coverConfig,
                            settings = state.settings,
                            activePresetName = activePresetName,
                            feeds = viewModel.feeds,
                            displaySpec = displaySpec,
                            onBackToHome = { viewModel.navigateTo(AppDestination.HOME) },
                            onOpenEditor = {
                                viewModel.openEditor(EditorPosture.COVER, EditorPrimaryTab.STYLE)
                            },
                            onOpenSettings = { viewModel.navigateTo(AppDestination.SETTINGS) },
                            onOpenAppsDrawer = { viewModel.openAppsDrawer(true) },
                            onNoteClick = { viewModel.setShowNotesDialog(true) },
                            onQuickAction = viewModel::handleCoverQuickAction
                        )
                    }

                    composable<EditorRoute> {
                        LumenEditorScreen(
                            state = state,
                            viewModel = viewModel,
                            isFlexMode = effectiveIsFlex,
                            hingeHeightDp = hingeDp
                        )
                    }

                    composable<SettingsRoute> {
                        LumenSettingsScreen(
                            settings = state.settings,
                            osPermissions = state.osPermissions,
                            liveStatus = state.liveTelemetryStatus,
                            onUpdateSettings = viewModel::updateSettings,
                            onToggleWakeOnCoverScreen = viewModel::setWakeOnCoverScreen,
                            onRefreshCapabilities = viewModel::refreshOsCapabilities,
                            onDone = { viewModel.navigateTo(AppDestination.HOME) }
                        )
                    }
                }

            // Quick Music Player Sheet launched from Main Home "Music >" row
            AnimatedVisibility(
                visible = state.showMusicQuickSheet,
                enter = slideInVertically(MotionTokens.gentle()) { it } + fadeIn(MotionTokens.snappy()),
                exit = slideOutVertically(MotionTokens.gentle()) { it } + fadeOut(MotionTokens.snappy()),
                modifier = Modifier.align(Alignment.BottomCenter)
            ) {
                MusicQuickControlSheet(
                    viewModel = viewModel,
                    onDismiss = { viewModel.setShowMusicSheet(false) }
                )
            }

            // Real Installed Apps Launcher Sheet (queried via zero-permission <queries>)
            AnimatedVisibility(
                visible = state.showAppsDrawerSheet,
                enter = slideInVertically(MotionTokens.gentle()) { it } + fadeIn(MotionTokens.snappy()),
                exit = slideOutVertically(MotionTokens.gentle()) { it } + fadeOut(MotionTokens.snappy()),
                modifier = Modifier.align(Alignment.BottomCenter)
            ) {
                InstalledAppsDrawerSheet(
                    apps = state.installedApps,
                    pinnedPackages = state.pinnedAppPackages,
                    torchEnabled = state.torchEnabled,
                    onLaunchApp = { app -> viewModel.launchInstalledApp(app.packageName, app.label) },
                    onTogglePinApp = { app -> viewModel.togglePinApp(app.packageName, app.label) },
                    onQuickShortcut = { action ->
                        viewModel.openAppsDrawer(false)
                        viewModel.handleCoverQuickAction(action)
                    },
                    onDismiss = { viewModel.openAppsDrawer(false) }
                )
            }

            // Toast notification pill
            AnimatedVisibility(
                visible = state.toastMessage != null,
                enter = fadeIn(MotionTokens.snappy()) + slideInVertically(MotionTokens.snappy()) { -it },
                exit = fadeOut(MotionTokens.snappy()),
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 12.dp)
            ) {
                state.toastMessage?.let { msg ->
                    GlassSurface(shape = RoundedCornerShape(50)) {
                        Text(
                            text = msg.uppercase(),
                            fontFamily = JetBrainsMonoFontFamily,
                            fontSize = 10.sp,
                            color = lumen.inkPrimary,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp)
                        )
                    }
                }
            }
        }

        if (state.showNotesQuickDialog) {
            var noteDraft by remember(state.coverConfig.noteText) {
                mutableStateOf(state.coverConfig.noteText)
            }
            AlertDialog(
                onDismissRequest = { viewModel.setShowNotesDialog(false) },
                containerColor = lumen.panel,
                titleContentColor = lumen.inkPrimary,
                textContentColor = lumen.inkSecondary,
                title = { Text("Cover Note", fontFamily = SpaceGroteskFontFamily) },
                text = {
                    OutlinedTextField(
                        value = noteDraft,
                        onValueChange = { noteDraft = it },
                        placeholder = { Text("Remember the sea.") },
                        singleLine = true
                    )
                },
                confirmButton = {
                    TextButton(onClick = { viewModel.updateNoteText(noteDraft) }) { Text("Save") }
                },
                dismissButton = {
                    TextButton(onClick = { viewModel.setShowNotesDialog(false) }) { Text("Cancel") }
                }
            )
            }
        }
    }
}

@Composable
private fun InstalledAppsDrawerSheet(
    apps: List<InstalledLaunchableApp>,
    pinnedPackages: List<String>,
    torchEnabled: Boolean,
    onLaunchApp: (InstalledLaunchableApp) -> Unit,
    onTogglePinApp: (InstalledLaunchableApp) -> Unit,
    onQuickShortcut: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val lumen = FlipTheme.lumen
    var query by remember { mutableStateOf("") }
    val filtered = remember(apps, query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) apps
        else apps.filter { it.label.lowercase().contains(q) || it.packageName.lowercase().contains(q) }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(lumen.canvas.copy(alpha = 0.78f))
            .springClickable(onClick = onDismiss),
        contentAlignment = Alignment.BottomCenter
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 580.dp)
                .fillMaxWidth()
                .fillMaxHeight(0.92f)
                .navigationBarsPadding()
                .padding(horizontal = 10.dp, vertical = 6.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(lumen.panel)
                .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(24.dp))
                .springClickable(onClick = {}) // consume inner clicks
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "Phone Apps",
                        fontFamily = FrauncesFontFamily,
                        fontSize = 24.sp,
                        color = lumen.inkPrimary
                    )
                    Text(
                        text = "${filtered.size} APPS · HOLD ICON TO PIN TO HOME",
                        fontFamily = JetBrainsMonoFontFamily,
                        fontSize = 9.sp,
                        letterSpacing = 1.sp,
                        color = lumen.inkMuted
                    )
                }
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(lumen.card)
                        .testTag("apps_drawer_close_btn")
                        .springClickable(onClick = onDismiss),
                    contentAlignment = Alignment.Center
                ) {
                    GlyphIcon(FlipGlyph.CLOSE_X, size = 14.dp, color = lumen.inkPrimary)
                }
            }

            // Quick OS hardware / intent actions row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "Cam" to FlipGlyph.CAMERA,
                    "Me" to FlipGlyph.HOME,
                    "Net" to FlipGlyph.STUDIO,
                    "Torch" to FlipGlyph.TORCH,
                    "Set" to FlipGlyph.SETTINGS
                ).forEach { (action, glyph) ->
                    val isLit = action == "Torch" && torchEnabled
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (isLit) lumen.pillActiveBg else lumen.card)
                            .border(0.7.dp, lumen.hairline, RoundedCornerShape(12.dp))
                            .springClickable { onQuickShortcut(action) },
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        GlyphIcon(
                            glyph = glyph,
                            size = 13.dp,
                            color = if (isLit) lumen.pillActiveInk else lumen.inkPrimary
                        )
                        Spacer(Modifier.size(4.dp))
                        Text(
                            text = if (action == "Me") "Dial" else action,
                            fontFamily = SpaceGroteskFontFamily,
                            fontSize = 11.sp,
                            color = if (isLit) lumen.pillActiveInk else lumen.inkPrimary
                        )
                    }
                }
            }

            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = {
                    Text(
                        text = "Search installed apps",
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 13.sp,
                        color = lumen.inkMuted
                    )
                },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("apps_drawer_search")
            )

            if (filtered.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (apps.isEmpty()) "No external launchable apps reported" else "No matching apps",
                        fontFamily = JetBrainsMonoFontFamily,
                        fontSize = 11.sp,
                        color = lumen.inkMuted
                    )
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(4),
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(filtered, key = { it.packageName }) { app ->
                        RealAppIconTile(
                            packageName = app.packageName,
                            label = app.label,
                            isPinned = app.packageName in pinnedPackages,
                            showPinDot = true,
                            onClick = { onLaunchApp(app) },
                            onLongClick = { onTogglePinApp(app) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun MusicQuickControlSheet(
    viewModel: LauncherViewModel,
    onDismiss: () -> Unit
) {
    val lumen = FlipTheme.lumen
    val media by viewModel.feeds.mediaFeed.state.collectAsStateWithLifecycle()
    val fraction = if (media.durationMs > 0) (media.positionMs / media.durationMs.toFloat()).coerceIn(0f, 1f) else 0f
    val elapsedSec = (media.positionMs / 1000).toInt()
    val totalSec = (media.durationMs / 1000).toInt()

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(16.dp)
            .clip(RoundedCornerShape(24.dp))
            .background(lumen.panel)
            .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(24.dp))
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = media.trackTitle,
                    fontFamily = FrauncesFontFamily,
                    fontSize = 24.sp,
                    color = lumen.inkPrimary
                )
                Text(
                    text = "${media.artist} · ${media.album}",
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 12.5.sp,
                    color = lumen.inkSecondary
                )
            }
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(lumen.card)
                    .springClickable(onClick = onDismiss),
                contentAlignment = Alignment.Center
            ) {
                GlyphIcon(FlipGlyph.CLOSE_X, size = 14.dp, color = lumen.inkPrimary)
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            RollingDigits(
                value = "%d:%02d".format(elapsedSec / 60, elapsedSec % 60),
                style = MaterialTheme.typography.labelLarge,
                color = lumen.inkPrimary
            )
            Text(
                text = "%d:%02d".format(totalSec / 60, totalSec % 60),
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = 11.sp,
                color = lumen.inkMuted
            )
        }

        SloshSlider(
            value = fraction,
            onValueChange = { viewModel.feeds.mediaFeed.seekToFraction(it) },
            accentColor = lumen.pillActiveBg,
            trackColor = lumen.sliderTrack
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically
        ) {
            MagneticButton(
                onClick = viewModel::mediaSkipPrevious,
                contentDesc = "Previous track",
                testTagName = "music_sheet_prev",
                modifier = Modifier
                    .size(50.dp)
                    .clip(CircleShape)
                    .background(lumen.card)
            ) {
                GlyphIcon(FlipGlyph.SKIP_PREV, size = 16.dp, color = lumen.inkPrimary)
            }
            MagneticButton(
                onClick = viewModel::mediaTogglePlayPause,
                contentDesc = if (media.isPlaying) "Pause" else "Play",
                testTagName = "music_sheet_play",
                modifier = Modifier
                    .size(58.dp)
                    .clip(CircleShape)
                    .background(lumen.pillActiveBg)
            ) {
                GlyphIcon(
                    glyph = if (media.isPlaying) FlipGlyph.PAUSE else FlipGlyph.PLAY,
                    size = 18.dp,
                    color = lumen.pillActiveInk
                )
            }
            MagneticButton(
                onClick = viewModel::mediaSkipNext,
                contentDesc = "Next track",
                testTagName = "music_sheet_next",
                modifier = Modifier
                    .size(50.dp)
                    .clip(CircleShape)
                    .background(lumen.card)
            ) {
                GlyphIcon(FlipGlyph.SKIP_NEXT, size = 16.dp, color = lumen.inkPrimary)
            }
        }
        Spacer(Modifier.height(2.dp))
    }
}
