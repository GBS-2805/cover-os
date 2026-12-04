package com.example.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.editor.LumenTypeDisplay
import com.example.effects.LumenSurfaceBackdrop
import com.example.effects.MagneticButton
import com.example.effects.RollingDigits
import com.example.effects.SloshSlider
import com.example.effects.springClickable
import com.example.faces.EditorPosture
import com.example.faces.EditorPrimaryTab
import com.example.faces.LumenLookPreset
import com.example.faces.LumenSettings
import com.example.faces.PieceMotion
import com.example.faces.PieceTypeFinish
import com.example.faces.PieceTypeface
import com.example.faces.SurfaceConfig
import com.example.feeds.FeedContainer
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.system.DisplayLayoutSpec
import com.example.system.DisplayScreenConfiguration
import com.example.system.InstalledLaunchableApp
import com.example.theme.FlipTheme
import com.example.theme.FrauncesFontFamily
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.SpaceGroteskFontFamily
import kotlinx.coroutines.launch

/**
 * Regular Inner-Screen Flip OS Home Launcher + Today/Studio Hub:
 * - Page 0: Full-bleed live `mainConfig` shader/effects desktop, live Clock + Weather + Calendar,
 *   Telemetry & Now-Playing Bento widgets, Quick OS hardware toggles (Torch/Net/Vol/BT),
 *   pinned Android App Icons Grid, search bar, swipe-up All Apps Drawer, and persistent OS Dock.
 * - Page 1: Today telemetry feed & Cover Studio overview.
 */
@Composable
fun MainHomeScreen(
    coverConfig: SurfaceConfig,
    mainConfig: SurfaceConfig,
    activePreset: LumenLookPreset?,
    settings: LumenSettings,
    feeds: FeedContainer,
    installedApps: List<InstalledLaunchableApp>,
    pinnedAppPackages: List<String>,
    torchEnabled: Boolean,
    isFlexMode: Boolean,
    hingeHeightDp: Float,
    onOpenCoverPlay: () -> Unit,
    onOpenAppsDrawer: () -> Unit,
    onOpenEditor: (EditorPosture, EditorPrimaryTab) -> Unit,
    onOpenSettings: () -> Unit,
    onOpenMusicSheet: () -> Unit,
    onOpenNotesDialog: () -> Unit,
    onRefreshWeather: () -> Unit,
    onPlayPauseMedia: () -> Unit,
    onSkipNextMedia: () -> Unit,
    onSkipPrevMedia: () -> Unit,
    onToggleFlexTest: () -> Unit,
    onLaunchApp: (InstalledLaunchableApp) -> Unit,
    onTogglePinApp: (InstalledLaunchableApp) -> Unit,
    onQuickAction: (String) -> Unit,
    displaySpec: DisplayLayoutSpec? = null,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    val navBarBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()

    if (isFlexMode) {
        FlexNowPlayingSplitScreen(
            feeds = feeds,
            hingeHeightDp = hingeHeightDp,
            onPlayPauseMedia = onPlayPauseMedia,
            onSkipNextMedia = onSkipNextMedia,
            onSkipPrevMedia = onSkipPrevMedia,
            onExitFlex = onToggleFlexTest,
            modifier = modifier
        )
        return
    }

    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val weather by feeds.weatherFeed.state.collectAsStateWithLifecycle()
    val steps by feeds.stepsFeed.state.collectAsStateWithLifecycle()
    val battery by feeds.batteryFeed.state.collectAsStateWithLifecycle()
    val telemetry by feeds.telemetryFeed.state.collectAsStateWithLifecycle()
    val media by feeds.mediaFeed.state.collectAsStateWithLifecycle()
    val calendarEvents by feeds.calendarFeed.events.collectAsStateWithLifecycle()

    val pinnedApps = remember(installedApps, pinnedAppPackages) {
        val byPkg = installedApps.associateBy { it.packageName }
        pinnedAppPackages.mapNotNull { byPkg[it] }
    }

    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .background(lumen.canvas)
    ) {
        val isCompactCover = (displaySpec?.isCoverLayout == true) ||
            DisplayScreenConfiguration.isCoverScreenFromDimensions(
                widthDp = maxWidth.value,
                heightDp = maxHeight.value
            )
        val profileMaxWidth = (displaySpec?.contentMaxWidthDp ?: 580).dp
        val profileHorizontalPadding = (displaySpec?.horizontalPaddingDp ?: 18).dp

        // Live full-bleed OS wallpaper powered by Main Posture Style/Shaders/Effects
        LumenSurfaceBackdrop(
            config = mainConfig,
            monochrome = settings.startMonochrome,
            batterySaver = settings.batterySaver,
            motionLevel = settings.motionLevel,
            motionSpeedPercent = settings.motionSpeedPercent,
            modifier = Modifier.fillMaxSize()
        )

        // Subtle legibility gradient so app icons and widgets remain crisp over any shader
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0f to Color(0x66090A0C),
                        0.5f to Color(0x44090A0C),
                        1f to Color(0xB8090A0C)
                    )
                )
        )

        if (isCompactCover) {
            // Streamlined compact Home when viewed on the 4.1" Cover display
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 14.dp, vertical = 10.dp)
                    .padding(bottom = 78.dp + navBarBottom),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Lumen OS",
                        fontFamily = FrauncesFontFamily,
                        fontSize = 24.sp,
                        color = lumen.inkPrimary
                    )
                    Text(
                        text = "${clock.dateShort} · ${weather.temperatureC}°",
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 11.sp,
                        color = lumen.inkSecondary
                    )
                }
                HomeOsAppGrid(
                    pinnedApps = pinnedApps,
                    onLaunchApp = onLaunchApp,
                    onUnpinApp = onTogglePinApp,
                    onQuickShortcut = onQuickAction
                )
            }

            HomeClassicBottomDock(
                onOpenCoverPlay = onOpenCoverPlay,
                onOpenAppsDrawer = onOpenAppsDrawer,
                onOpenEditor = { onOpenEditor(EditorPosture.COVER, EditorPrimaryTab.STYLE) },
                onOpenSettings = onOpenSettings,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(horizontal = 12.dp, vertical = 10.dp + navBarBottom)
            )
            return@BoxWithConstraints
        }

        val pagerState = rememberPagerState(pageCount = { 2 })
        val scope = rememberCoroutineScope()
        val mainClockPiece = mainConfig.pieces.find { it.id == "piece_clock" }
        val animateMotion = !settings.batterySaver && settings.motionLevel != "Off"

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = navBarBottom)
        ) {
            // Persistent Top OS Bar + Page Switcher
            Row(
                modifier = Modifier
                    .widthIn(max = profileMaxWidth)
                    .fillMaxWidth()
                    .align(Alignment.CenterHorizontally)
                    .padding(horizontal = profileHorizontalPadding, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(Color(0x6E101216))
                        .border(0.7.dp, lumen.hairline, RoundedCornerShape(50))
                        .springClickable(onClick = onRefreshWeather)
                        .padding(horizontal = 12.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "${clock.dateShort} · ${weather.temperatureC}° ${weather.condition}",
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 11.5.sp,
                        color = lumen.inkPrimary,
                        maxLines = 1
                    )
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OsPillButton(
                        label = if (pagerState.currentPage == 0) "Today" else "Home",
                        glyph = if (pagerState.currentPage == 0) FlipGlyph.PATTERNS else FlipGlyph.HOME,
                        onClick = {
                            scope.launch {
                                pagerState.animateScrollToPage(if (pagerState.currentPage == 0) 1 else 0)
                            }
                        },
                        testTag = "home_page_toggle_pill"
                    )
                    OsPillButton(
                        label = "Cover",
                        glyph = FlipGlyph.COVER,
                        onClick = onOpenCoverPlay,
                        testTag = "home_dock_cover"
                    )
                    OsPillButton(
                        label = "Set",
                        glyph = FlipGlyph.SETTINGS,
                        onClick = onOpenSettings,
                        testTag = "home_dock_settings"
                    )
                }
            }

            HorizontalPager(
                state = pagerState,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
            ) { page ->
                if (page == 0) {
                    // PAGE 0: True Modern Flip OS Desktop Home Screen
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .pointerInput(onOpenAppsDrawer) {
                                var dragY = 0f
                                detectVerticalDragGestures(
                                    onDragStart = { dragY = 0f },
                                    onVerticalDrag = { _, delta ->
                                        dragY += delta
                                        if (dragY < -85f) {
                                            dragY = 0f
                                            onOpenAppsDrawer()
                                        }
                                    }
                                )
                            }
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 18.dp, vertical = 6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Column(
                            modifier = Modifier.widthIn(max = 560.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            // Hero Clock + Greeting + Next Calendar Event
                            Column(
                                modifier = Modifier.fillMaxWidth(),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(14.dp))
                                        .springClickable { onQuickAction("clock") }
                                ) {
                                    LumenTypeDisplay(
                                        text = clock.time12,
                                        typeface = mainClockPiece?.typeface ?: PieceTypeface.DISPLAY,
                                        finish = mainClockPiece?.typeFinish ?: PieceTypeFinish.PLAIN,
                                        dotPitch = mainClockPiece?.dotPitch ?: 3,
                                        sizeSp = 54f,
                                        tintColor = lumen.inkPrimary,
                                        motion = mainClockPiece?.motion ?: PieceMotion.STATIC,
                                        animateMotion = animateMotion,
                                        modifier = Modifier
                                            .width(210.dp)
                                            .height(64.dp)
                                    )
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${clock.greetingLine} · ${mainConfig.noteText}",
                                        fontFamily = SpaceGroteskFontFamily,
                                        fontSize = 13.sp,
                                        color = lumen.inkSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier
                                            .weight(1f)
                                            .springClickable(onClick = onOpenNotesDialog)
                                    )
                                    val nextEvent = calendarEvents.firstOrNull()
                                    if (nextEvent != null) {
                                        Text(
                                            text = "${nextEvent.startTimeLabel} ${nextEvent.title}",
                                            fontFamily = JetBrainsMonoFontFamily,
                                            fontSize = 10.sp,
                                            color = lumen.accentCyan,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(50))
                                                .background(Color(0x66101216))
                                                .springClickable { onQuickAction("cal") }
                                                .padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                }
                            }

                            // OS Widgets Row: Telemetry & Media Player
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                HomeTelemetryBentoCard(
                                    steps = steps.todaySteps,
                                    stepsGoal = steps.dailyGoal,
                                    batteryPercent = battery.percent,
                                    foldDeg = telemetry.foldAngleDeg,
                                    onClick = { scope.launch { pagerState.animateScrollToPage(1) } },
                                    modifier = Modifier.weight(1f)
                                )
                                HomeMediaBentoCard(
                                    trackTitle = media.trackTitle,
                                    artist = media.artist,
                                    isPlaying = media.isPlaying,
                                    onCardClick = onOpenMusicSheet,
                                    onPlayPause = onPlayPauseMedia,
                                    onNext = onSkipNextMedia,
                                    modifier = Modifier.weight(1f)
                                )
                            }

                            // Quick OS Controls Strip (Torch, Net, Volume, Bluetooth, Wallpaper)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                listOf(
                                    Triple("Torch", FlipGlyph.TORCH, torchEnabled),
                                    Triple("Net", FlipGlyph.STUDIO, false),
                                    Triple("Vol", FlipGlyph.PLAY, false),
                                    Triple("BT", FlipGlyph.FOLD, false),
                                    Triple("Wall", FlipGlyph.SLIDERS, false)
                                ).forEach { (label, glyph, active) ->
                                    Row(
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(44.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(if (active) lumen.pillActiveBg else Color(0x7012141A))
                                            .border(0.7.dp, lumen.hairlineStrong, RoundedCornerShape(12.dp))
                                            .springClickable {
                                                when (label) {
                                                    "Wall" -> onOpenEditor(EditorPosture.MAIN, EditorPrimaryTab.STYLE)
                                                    else -> onQuickAction(label.lowercase())
                                                }
                                            },
                                        horizontalArrangement = Arrangement.Center,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        GlyphIcon(
                                            glyph = glyph,
                                            size = 12.dp,
                                            color = if (active) lumen.pillActiveInk else lumen.inkPrimary
                                        )
                                        Spacer(Modifier.size(4.dp))
                                        Text(
                                            text = label,
                                            fontFamily = SpaceGroteskFontFamily,
                                            fontSize = 10.5.sp,
                                            color = if (active) lumen.pillActiveInk else lumen.inkPrimary
                                        )
                                    }
                                }
                            }

                            // Pinned Home Screen Apps Grid (Real Android App Icons)
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "PINNED APPS",
                                        fontFamily = JetBrainsMonoFontFamily,
                                        fontSize = 9.5.sp,
                                        letterSpacing = 1.2.sp,
                                        color = lumen.inkSecondary
                                    )
                                    Text(
                                        text = "SWIPE UP OR HOLD IN APPS TO PIN",
                                        fontFamily = JetBrainsMonoFontFamily,
                                        fontSize = 8.5.sp,
                                        color = lumen.inkMuted
                                    )
                                }

                                HomeOsAppGrid(
                                    pinnedApps = pinnedApps,
                                    onLaunchApp = onLaunchApp,
                                    onUnpinApp = onTogglePinApp,
                                    onQuickShortcut = onQuickAction
                                )
                            }
                        }
                    }
                } else {
                    // PAGE 1: Today Telemetry Feed & Cover Studio Card
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 18.dp, vertical = 6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Column(
                            modifier = Modifier.widthIn(max = 560.dp),
                            verticalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(164.dp)
                                    .clip(RoundedCornerShape(18.dp))
                                    .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(18.dp))
                                    .testTag("home_hero_card")
                                    .springClickable {
                                        onOpenEditor(EditorPosture.COVER, EditorPrimaryTab.STYLE)
                                    }
                            ) {
                                LumenSurfaceBackdrop(
                                    config = coverConfig,
                                    monochrome = settings.startMonochrome,
                                    batterySaver = settings.batterySaver,
                                    motionLevel = settings.motionLevel,
                                    motionSpeedPercent = settings.motionSpeedPercent,
                                    modifier = Modifier.fillMaxSize()
                                )
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .background(
                                            Brush.verticalGradient(
                                                0f to Color.Transparent,
                                                0.45f to Color(0x32000000),
                                                1f to Color(0xCC090A0C)
                                            )
                                        )
                                )
                                Row(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .padding(12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    OsPillButton(
                                        label = "Edit Main",
                                        glyph = FlipGlyph.SLIDERS,
                                        onClick = { onOpenEditor(EditorPosture.MAIN, EditorPrimaryTab.STYLE) }
                                    )
                                    OsPillButton(
                                        label = "Edit Cover",
                                        glyph = FlipGlyph.EDIT,
                                        onClick = { onOpenEditor(EditorPosture.COVER, EditorPrimaryTab.STYLE) }
                                    )
                                }
                                Column(
                                    modifier = Modifier
                                        .align(Alignment.BottomStart)
                                        .padding(horizontal = 16.dp, vertical = 14.dp)
                                ) {
                                    Text(
                                        text = coverConfig.artwork.title,
                                        fontFamily = SpaceGroteskFontFamily,
                                        fontWeight = FontWeight.Medium,
                                        fontSize = 16.sp,
                                        color = Color(0xFFF5F5F7)
                                    )
                                    Text(
                                        text = activePreset?.let {
                                            "${coverConfig.artwork.subtitle} · ${it.name}"
                                        } ?: coverConfig.artwork.subtitle,
                                        fontFamily = SpaceGroteskFontFamily,
                                        fontSize = 11.5.sp,
                                        color = Color(0xFFBDC2CB)
                                    )
                                }
                            }

                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(18.dp))
                                    .background(Color(0x96101216))
                                    .border(0.75.dp, lumen.hairline, RoundedCornerShape(18.dp))
                                    .padding(horizontal = 14.dp, vertical = 10.dp)
                            ) {
                                Text(
                                    text = "Today",
                                    fontFamily = SpaceGroteskFontFamily,
                                    fontSize = 12.sp,
                                    color = lumen.inkMuted,
                                    modifier = Modifier.padding(bottom = 6.dp)
                                )
                                TodayTelemetryRow(
                                    label = "Steps",
                                    value = "%,d of %dk".format(steps.todaySteps, steps.dailyGoal / 1000),
                                    progress = (steps.todaySteps.toFloat() / steps.dailyGoal).coerceIn(0f, 1f),
                                    accent = lumen.inkPrimary,
                                    onClick = { feeds.stepsFeed.addPreviewSteps(350) },
                                    testTag = "today_steps_row"
                                )
                                TodayTelemetryRow(
                                    label = "Battery",
                                    value = "${battery.percent} %",
                                    progress = battery.percent / 100f,
                                    accent = lumen.accentCyan,
                                    onClick = { onOpenEditor(EditorPosture.COVER, EditorPrimaryTab.DATA) },
                                    testTag = "today_battery_row"
                                )
                                TodayTelemetryRow(
                                    label = "Sound",
                                    value = "${telemetry.soundDb} dB",
                                    progress = (telemetry.soundDb / 90f).coerceIn(0.15f, 1f),
                                    accent = lumen.accentPink,
                                    onClick = { onOpenEditor(EditorPosture.COVER, EditorPrimaryTab.DATA) },
                                    testTag = "today_sound_row"
                                )
                                TodayTelemetryRow(
                                    label = "Fold",
                                    value = "${telemetry.foldAngleDeg}°",
                                    progress = telemetry.foldAngleDeg / 180f,
                                    accent = lumen.accentBlue,
                                    onClick = onToggleFlexTest,
                                    testTag = "today_fold_row"
                                )
                                TodayChevronRow(
                                    label = "Music",
                                    subValue = if (media.isPlaying) "${media.trackTitle} · ${media.artist}" else "Paused",
                                    onClick = onOpenMusicSheet,
                                    testTag = "today_music_row"
                                )
                                TodayChevronRow(
                                    label = "Notes",
                                    subValue = coverConfig.noteText,
                                    onClick = onOpenNotesDialog,
                                    testTag = "today_notes_row"
                                )
                                TodayChevronRow(
                                    label = "Cover Wake",
                                    subValue = if (settings.wakeOnCoverScreen) "Active on screen-on" else "Off · configure",
                                    onClick = onOpenSettings,
                                    testTag = "today_cover_wake_row"
                                )
                            }
                        }
                    }
                }
            }

            // Bottom OS Search Pill + Persistent Launcher Dock (Phone, Cam, All Apps, Studio Editor)
            Column(
                modifier = Modifier
                    .widthIn(max = 560.dp)
                    .fillMaxWidth()
                    .align(Alignment.CenterHorizontally)
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(44.dp)
                        .clip(RoundedCornerShape(50))
                        .background(Color(0x8812141A))
                        .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(50))
                        .testTag("home_search_apps_pill")
                        .springClickable(onClick = onOpenAppsDrawer)
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Search apps & OS...",
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 12.5.sp,
                        color = lumen.inkSecondary
                    )
                    Text(
                        text = "${installedApps.size} APPS",
                        fontFamily = JetBrainsMonoFontFamily,
                        fontSize = 9.5.sp,
                        color = lumen.inkMuted
                    )
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(50))
                        .background(Color(0xCC101216))
                        .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(50))
                        .padding(horizontal = 6.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    HomeDockButton(
                        label = "Dial",
                        glyph = FlipGlyph.HOME,
                        highlighted = false,
                        onClick = { onQuickAction("me") },
                        testTag = "home_dock_dial",
                        modifier = Modifier.weight(1f)
                    )
                    HomeDockButton(
                        label = "Cam",
                        glyph = FlipGlyph.CAMERA,
                        highlighted = false,
                        onClick = { onQuickAction("cam") },
                        testTag = "home_dock_cam",
                        modifier = Modifier.weight(1f)
                    )
                    HomeDockButton(
                        label = "Apps",
                        glyph = FlipGlyph.APPS,
                        highlighted = false,
                        onClick = onOpenAppsDrawer,
                        testTag = "home_dock_apps",
                        modifier = Modifier.weight(1f)
                    )
                    HomeDockButton(
                        label = "Editor",
                        glyph = FlipGlyph.SLIDERS,
                        highlighted = true,
                        onClick = { onOpenEditor(EditorPosture.MAIN, EditorPrimaryTab.STYLE) },
                        testTag = "home_dock_editor",
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

@Composable
private fun OsPillButton(
    label: String,
    glyph: FlipGlyph,
    onClick: () -> Unit,
    testTag: String? = null
) {
    val lumen = FlipTheme.lumen
    Row(
        modifier = Modifier
            .height(36.dp)
            .clip(RoundedCornerShape(50))
            .background(Color(0x88101216))
            .border(0.7.dp, lumen.hairlineStrong, RoundedCornerShape(50))
            .then(if (testTag != null) Modifier.testTag(testTag) else Modifier)
            .springClickable(onClick = onClick)
            .padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        GlyphIcon(glyph = glyph, size = 12.dp, color = lumen.inkPrimary)
        Text(
            text = label,
            fontFamily = SpaceGroteskFontFamily,
            fontSize = 11.sp,
            color = lumen.inkPrimary
        )
    }
}

@Composable
private fun HomeClassicBottomDock(
    onOpenCoverPlay: () -> Unit,
    onOpenAppsDrawer: () -> Unit,
    onOpenEditor: () -> Unit,
    onOpenSettings: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    Row(
        modifier = modifier
            .widthIn(max = 540.dp)
            .fillMaxWidth()
            .clip(RoundedCornerShape(50))
            .background(lumen.panel.copy(alpha = 0.94f))
            .border(0.75.dp, lumen.hairline, RoundedCornerShape(50))
            .padding(horizontal = 6.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        HomeDockButton(
            label = "Cover",
            glyph = FlipGlyph.COVER,
            highlighted = false,
            onClick = onOpenCoverPlay,
            testTag = "home_dock_cover",
            modifier = Modifier.weight(1f)
        )
        HomeDockButton(
            label = "Apps",
            glyph = FlipGlyph.APPS,
            highlighted = false,
            onClick = onOpenAppsDrawer,
            testTag = "home_dock_apps",
            modifier = Modifier.weight(1f)
        )
        HomeDockButton(
            label = "Editor",
            glyph = FlipGlyph.SLIDERS,
            highlighted = true,
            onClick = onOpenEditor,
            testTag = "home_dock_editor",
            modifier = Modifier.weight(1f)
        )
        HomeDockButton(
            label = "Settings",
            glyph = FlipGlyph.SETTINGS,
            highlighted = false,
            onClick = onOpenSettings,
            testTag = "home_dock_settings",
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun TodayTelemetryRow(
    label: String,
    value: String,
    progress: Float,
    accent: Color,
    onClick: () -> Unit,
    testTag: String
) {
    val lumen = FlipTheme.lumen
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .testTag(testTag)
                .springClickable(onClick = onClick)
                .padding(horizontal = 2.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Canvas(modifier = Modifier.size(12.dp)) {
                    drawCircle(
                        color = lumen.hairlineStrong,
                        style = Stroke(width = 1.4.dp.toPx())
                    )
                    drawArc(
                        color = accent,
                        startAngle = -90f,
                        sweepAngle = 360f * progress,
                        useCenter = false,
                        style = Stroke(width = 1.6.dp.toPx(), cap = StrokeCap.Round)
                    )
                }
                Text(
                    text = label,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 14.sp,
                    color = lumen.inkPrimary
                )
            }
            Text(
                text = value,
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 13.5.sp,
                color = lumen.inkSecondary
            )
        }
        HorizontalDivider(thickness = 0.5.dp, color = lumen.hairline)
    }
}

@Composable
private fun TodayChevronRow(
    label: String,
    subValue: String,
    onClick: () -> Unit,
    testTag: String
) {
    val lumen = FlipTheme.lumen
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .testTag(testTag)
                .springClickable(onClick = onClick)
                .padding(horizontal = 2.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(12.dp)
                        .clip(CircleShape)
                        .border(1.2.dp, lumen.hairlineStrong, CircleShape)
                )
                Text(
                    text = label,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 14.sp,
                    color = lumen.inkPrimary
                )
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = subValue,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 12.sp,
                    color = lumen.inkMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                GlyphIcon(FlipGlyph.FORWARD_ARROW, size = 12.dp, color = lumen.inkSecondary)
            }
        }
        HorizontalDivider(thickness = 0.5.dp, color = lumen.hairline)
    }
}

@Composable
private fun HomeDockButton(
    label: String,
    glyph: FlipGlyph,
    highlighted: Boolean,
    onClick: () -> Unit,
    testTag: String,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    Row(
        modifier = modifier
            .height(48.dp)
            .clip(RoundedCornerShape(50))
            .background(if (highlighted) lumen.pillActiveBg else lumen.card)
            .testTag(testTag)
            .springClickable(onClick = onClick),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        GlyphIcon(
            glyph = glyph,
            size = 14.dp,
            color = if (highlighted) lumen.pillActiveInk else lumen.inkPrimary
        )
        Spacer(Modifier.size(5.dp))
        Text(
            text = label,
            fontFamily = SpaceGroteskFontFamily,
            fontWeight = FontWeight.Medium,
            fontSize = 12.sp,
            color = if (highlighted) lumen.pillActiveInk else lumen.inkPrimary,
            maxLines = 1
        )
    }
}

/**
 * Half-folded Galaxy Z Flip 7 Flex Mode for Now Playing:
 * Top half above the hinge = track stage; bottom half = Slosh transport controls.
 */
@Composable
private fun FlexNowPlayingSplitScreen(
    feeds: FeedContainer,
    hingeHeightDp: Float,
    onPlayPauseMedia: () -> Unit,
    onSkipNextMedia: () -> Unit,
    onSkipPrevMedia: () -> Unit,
    onExitFlex: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    val media by feeds.mediaFeed.state.collectAsStateWithLifecycle()
    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val fraction = if (media.durationMs > 0) (media.positionMs / media.durationMs.toFloat()).coerceIn(0f, 1f) else 0f

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(lumen.canvas)
            .padding(horizontal = 18.dp, vertical = 14.dp)
    ) {
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(26.dp))
                .background(lumen.panel)
                .border(0.75.dp, lumen.hairline, RoundedCornerShape(26.dp))
                .padding(20.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "FLEX · NOW PLAYING",
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = 10.sp,
                    letterSpacing = 1.2.sp,
                    color = lumen.inkSecondary
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(lumen.card)
                        .springClickable(onClick = onExitFlex)
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text("Unfold", fontFamily = SpaceGroteskFontFamily, fontSize = 11.sp, color = lumen.inkPrimary)
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = media.album.uppercase(),
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = 10.sp,
                    color = lumen.inkMuted
                )
                Text(
                    text = media.trackTitle,
                    fontFamily = FrauncesFontFamily,
                    fontSize = 36.sp,
                    color = lumen.inkPrimary
                )
                Text(
                    text = media.artist,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 15.sp,
                    color = lumen.inkSecondary
                )
            }

            Text(
                text = clock.time12,
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = 12.sp,
                color = lumen.inkMuted
            )
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(hingeHeightDp.coerceAtLeast(24f).dp),
            contentAlignment = Alignment.Center
        ) {
            HorizontalDivider(thickness = 0.75.dp, color = lumen.hairline)
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(26.dp))
                .background(lumen.panel)
                .border(0.75.dp, lumen.hairline, RoundedCornerShape(26.dp))
                .padding(20.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            val elapsedSec = (media.positionMs / 1000).toInt()
            val totalSec = (media.durationMs / 1000).toInt()
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                RollingDigits(
                    value = "%d:%02d".format(elapsedSec / 60, elapsedSec % 60),
                    style = androidx.compose.material3.MaterialTheme.typography.labelLarge,
                    color = lumen.inkPrimary
                )
                Text(
                    text = "%d:%02d".format(totalSec / 60, totalSec % 60),
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = 12.sp,
                    color = lumen.inkSecondary
                )
            }

            SloshSlider(
                value = fraction,
                onValueChange = { feeds.mediaFeed.seekToFraction(it) },
                accentColor = lumen.pillActiveBg,
                trackColor = lumen.sliderTrack
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                MagneticButton(
                    onClick = onSkipPrevMedia,
                    contentDesc = "Previous track",
                    testTagName = "flex_prev_button",
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(lumen.card)
                ) {
                    GlyphIcon(FlipGlyph.SKIP_PREV, size = 18.dp, color = lumen.inkPrimary)
                }

                MagneticButton(
                    onClick = onPlayPauseMedia,
                    contentDesc = if (media.isPlaying) "Pause" else "Play",
                    testTagName = "flex_play_pause_button",
                    modifier = Modifier
                        .size(68.dp)
                        .clip(CircleShape)
                        .background(lumen.pillActiveBg)
                ) {
                    GlyphIcon(
                        glyph = if (media.isPlaying) FlipGlyph.PAUSE else FlipGlyph.PLAY,
                        size = 22.dp,
                        color = lumen.pillActiveInk
                    )
                }

                MagneticButton(
                    onClick = onSkipNextMedia,
                    contentDesc = "Next track",
                    testTagName = "flex_next_button",
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(lumen.card)
                ) {
                    GlyphIcon(FlipGlyph.SKIP_NEXT, size = 18.dp, color = lumen.inkPrimary)
                }
            }
        }
    }
}
