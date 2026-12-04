package com.example.blocks

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.effects.AuroraField
import com.example.effects.DotMatrixClock
import com.example.effects.DotMatrixHalftone
import com.example.effects.DotMatrixText
import com.example.effects.DrawInTick
import com.example.effects.GooContainer
import com.example.effects.GooNode
import com.example.effects.GrainOverlay
import com.example.effects.HalftoneSymbol
import com.example.effects.LiquidToggle
import com.example.effects.MagneticButton
import com.example.effects.RollingDigits
import com.example.effects.SloshSlider
import com.example.effects.SloshStepsBar
import com.example.effects.StatusLevel
import com.example.effects.StatusPill
import com.example.effects.springClickable
import com.example.feeds.FeedAvailability
import com.example.feeds.FeedContainer
import com.example.icons.BadgeIcon
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.icons.ThinTrayIcon
import com.example.icons.TraySymbol
import com.example.theme.FlipTheme
import com.example.theme.FrauncesFontFamily
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.MotionTokens
import com.example.theme.SpaceGroteskFontFamily
import kotlin.math.min

/**
 * Renders any BlockConfig live at full interactive scale OR compact miniature scale
 * (for Faces Gallery & Add-Block Sheet) strictly bound to FeedContainer + LookTokens.
 */
@Composable
fun BlockView(
    config: BlockConfig,
    feeds: FeedContainer,
    modifier: Modifier = Modifier,
    isMiniature: Boolean = false,
    onActionFeedback: (String) -> Unit = {}
) {
    val look = FlipTheme.look
    val radius = (if (isMiniature) config.cornerRadiusDp * 0.65f else config.cornerRadiusDp).dp
    val shape = RoundedCornerShape(radius)

    val resolvedAccent = when (config.accentIndex) {
        1 -> look.accentSecondary
        2 -> look.surfaceDarkPill
        3 -> look.ink
        else -> look.accent
    }

    val cardBg = when {
        config.kind == BlockKind.NOW_PLAYING -> look.surfaceDarkPill
        config.kind == BlockKind.DATE_PLACE_HEADER -> Color.Transparent
        config.kind == BlockKind.DOT_MATRIX_CLOCK && config.backdropStyle == BackdropStyle.SURFACE -> Color.Transparent
        config.kind == BlockKind.MAGNETIC_ACTIONS -> Color.Transparent
        config.accentIndex == 3 -> look.bentoPalette[config.kind.ordinal % look.bentoPalette.size]
        else -> look.surface
    }

    val contentInk = when {
        config.kind == BlockKind.NOW_PLAYING -> look.inkOnDarkPill
        else -> look.ink
    }

    val lightCardBorderColor = if (!look.isDark &&
        cardBg != Color.Transparent &&
        config.kind != BlockKind.NOW_PLAYING
    ) {
        Color.White.copy(alpha = 0.72f)
    } else {
        Color.Transparent
    }

    val boxModifier = modifier
        .clip(shape)
        .then(
            if (cardBg != Color.Transparent) Modifier.background(cardBg) else Modifier
        )
        .then(
            if (lightCardBorderColor != Color.Transparent) {
                Modifier.border(0.75.dp, lightCardBorderColor, shape)
            } else Modifier
        )

    Box(modifier = boxModifier) {
        // Optional backdrop treatment (matchParentSize so Canvas/Aurora never collapses inside scrollable layouts)
        when (config.backdropStyle) {
            BackdropStyle.AURORA -> {
                AuroraField(
                    modifier = Modifier.matchParentSize(),
                    colors = look.auroraColors,
                    intensity = if (look.isDark) 0.42f else 0.42f,
                    seed = config.kind.ordinal + config.accentIndex
                )
            }
            BackdropStyle.SOFT_BLOB -> {
                val warmCore = if (config.kind == BlockKind.WEATHER) Color(0xFFFF7A38)
                else if (config.accentIndex == 0) look.accent else look.accentSecondary
                val warmMid = if (config.kind == BlockKind.WEATHER) Color(0xFFFFA864)
                else look.accentSecondary
                Canvas(modifier = Modifier.matchParentSize()) {
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                warmCore.copy(alpha = 0.78f),
                                warmMid.copy(alpha = 0.44f),
                                warmMid.copy(alpha = 0.14f),
                                Color.Transparent
                            ),
                            center = Offset(size.width * 0.44f, size.height * 0.42f),
                            radius = size.maxDimension * 0.62f
                        )
                    )
                }
            }
            BackdropStyle.PAINTING -> {
                SeascapePaintingBackdrop(modifier = Modifier.matchParentSize())
            }
            BackdropStyle.HALFTONE_SUN, BackdropStyle.HALFTONE_WAVE, BackdropStyle.SURFACE -> Unit
        }

        when (config.kind) {
            BlockKind.DATE_PLACE_HEADER -> DatePlaceHeaderContent(config, feeds, isMiniature)
            BlockKind.DOT_MATRIX_CLOCK -> DotMatrixClockContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.DOT_MATRIX_MESSAGE -> DotMatrixMessageContent(config, isMiniature, resolvedAccent)
            BlockKind.REMINDER -> ReminderBlockContent(config, feeds, isMiniature, resolvedAccent, onActionFeedback)
            BlockKind.STEPS -> StepsBlockContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.WEATHER -> WeatherBlockContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.NOW_PLAYING -> NowPlayingBlockContent(config, feeds, isMiniature, resolvedAccent, contentInk)
            BlockKind.CALENDAR_NEXT -> CalendarBlockContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.BATTERY -> BatteryBlockContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.ICON_TRAY -> IconTrayBlockContent(config, feeds, isMiniature, resolvedAccent, onActionFeedback)
            BlockKind.MAGNETIC_ACTIONS -> MagneticActionsContent(isMiniature, onActionFeedback)
            BlockKind.QUICK_TOGGLES -> QuickTogglesContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.INSIGHT -> InsightBlockContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.CHECKLIST -> ChecklistBlockContent(config, feeds, isMiniature, resolvedAccent)
            BlockKind.PHOTO_BACKDROP -> PhotoBackdropContent(config, feeds, isMiniature)
        }
    }
}

@Composable
private fun FeedFallbackCard(
    title: String,
    message: String,
    isDenied: Boolean,
    isMiniature: Boolean
) {
    val look = FlipTheme.look
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(if (isMiniature) 8.dp else 14.dp),
        verticalArrangement = Arrangement.spacedBy(if (isMiniature) 3.dp else 6.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = title.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = look.inkMuted
            )
            if (!isMiniature) {
                StatusPill(
                    label = if (isDenied) "PERMISSION" else "EMPTY",
                    level = if (isDenied) StatusLevel.CRITICAL else StatusLevel.WARNING
                )
            }
        }
        Text(
            text = message,
            fontFamily = SpaceGroteskFontFamily,
            fontSize = if (isMiniature) 9.sp else 13.sp,
            color = look.inkMuted,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun DatePlaceHeaderContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean
) {
    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val look = FlipTheme.look
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = if (isMiniature) 4.dp else 4.dp, vertical = if (isMiniature) 2.dp else 4.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = clock.dateShort,
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = if (isMiniature) 7.sp else 11.sp,
                letterSpacing = if (isMiniature) 0.6.sp else 1.5.sp,
                color = look.ink
            )
            if (config.showSecondaryMeta) {
                Text(
                    text = clock.locationLabel,
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = if (isMiniature) 7.sp else 11.sp,
                    letterSpacing = if (isMiniature) 0.6.sp else 1.5.sp,
                    color = look.ink
                )
            }
        }
        Spacer(Modifier.height(if (isMiniature) 4.dp else 8.dp))
        HorizontalDivider(thickness = 0.75.dp, color = look.hairline)
    }
}

@Composable
private fun DotMatrixClockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val look = FlipTheme.look
    val displayTime = if (config.use24HourClock) clock.time24 else clock.time12
    val height = when {
        isMiniature -> 40.dp
        config.rowSpan > 1 -> 124.dp
        config.colSpan == 1 -> 74.dp
        else -> 88.dp
    }

    // Panel contains ONLY the dot-matrix clock, scaled cleanly to the panel's bounds.
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(
                horizontal = if (isMiniature) 4.dp else 10.dp,
                vertical = if (isMiniature) 4.dp else 10.dp
            ),
        contentAlignment = Alignment.Center
    ) {
        DotMatrixClock(
            timeText = displayTime,
            modifier = Modifier
                .fillMaxWidth()
                .height(height),
            activeColor = look.ink,
            inactiveColor = look.inkSubtle,
            showMatrixGrid = config.showMatrixGrid
        )
    }
}

@Composable
private fun DotMatrixMessageContent(
    config: BlockConfig,
    isMiniature: Boolean,
    accent: Color
) {
    val look = FlipTheme.look
    val msg = config.customText.ifBlank { "GOOD\nMORNING" }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(if (isMiniature) 6.dp else 14.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        DotMatrixText(
            text = msg,
            modifier = Modifier
                .fillMaxWidth()
                .height(if (isMiniature) 40.dp else 104.dp),
            activeColor = look.ink,
            inactiveColor = look.inkSubtle,
            showInactiveDots = config.showMatrixGrid
        )
        if (config.showSecondaryMeta) {
            Spacer(Modifier.height(if (isMiniature) 4.dp else 12.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "TODAY  07:30",
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = if (isMiniature) 6.5.sp else 10.sp,
                    letterSpacing = 1.1.sp,
                    color = look.inkMuted
                )
                StatusPill(
                    label = "ON",
                    level = StatusLevel.NORMAL,
                    darkBacking = look.isDark
                )
            }
        }
    }
}

@Composable
private fun ReminderBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color,
    onActionFeedback: (String) -> Unit
) {
    val availability by feeds.remindersFeed.availability.collectAsStateWithLifecycle()
    val reminder by feeds.remindersFeed.activeReminder.collectAsStateWithLifecycle()
    val look = FlipTheme.look

    if (availability == FeedAvailability.PERMISSION_DENIED) {
        FeedFallbackCard("Reminder", "Notifications access needed to schedule reminders.", true, isMiniature)
        return
    }
    if (availability == FeedAvailability.EMPTY || reminder == null) {
        FeedFallbackCard("Reminder", "All clear — tap Studio to add a new anchor note.", false, isMiniature)
        return
    }

    val rem = reminder!!
    val titleText = config.customText.ifBlank { rem.text }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(
                horizontal = if (isMiniature) 8.dp else 14.dp,
                vertical = if (isMiniature) 5.dp else 8.dp
            ),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = "Reminder",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = if (isMiniature) 8.sp else 11.5.sp,
                color = look.inkMuted
            )
            Text(
                text = titleText,
                fontFamily = SpaceGroteskFontFamily,
                fontWeight = FontWeight.Medium,
                fontSize = if (isMiniature) 10.sp else 16.5.sp,
                color = look.ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Spacer(Modifier.width(8.dp))
        LiquidToggle(
            checked = rem.enabled,
            onCheckedChange = {
                feeds.remindersFeed.toggleReminder(it)
                onActionFeedback(if (it) "Reminder armed" else "Reminder paused")
            },
            trackWidth = if (isMiniature) 36.dp else 60.dp,
            trackHeight = if (isMiniature) 20.dp else 32.dp,
            activeColor = if (config.accentIndex == 2) look.accent else accent,
            testTagName = "reminder_liquid_toggle"
        )
    }
}

@Composable
private fun StepsBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val availability by feeds.stepsFeed.availability.collectAsStateWithLifecycle()
    val steps by feeds.stepsFeed.state.collectAsStateWithLifecycle()
    val look = FlipTheme.look

    if (availability == FeedAvailability.PERMISSION_DENIED) {
        FeedFallbackCard("Steps", "Activity recognition permission required.", true, isMiniature)
        return
    }

    val progress = (steps.todaySteps / steps.dailyGoal.toFloat()).coerceIn(0f, 1f)
    val formatted = "%,d".format(steps.todaySteps)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .then(
                if (!isMiniature) {
                    Modifier.springClickable { feeds.stepsFeed.addPreviewSteps(250) }
                } else Modifier
            )
            .border(
                width = 0.85.dp,
                color = look.hairline,
                shape = RoundedCornerShape((if (isMiniature) config.cornerRadiusDp * 0.65f else config.cornerRadiusDp).dp)
            )
            .padding(
                horizontal = if (isMiniature) 7.dp else 12.dp,
                vertical = if (isMiniature) 5.dp else 10.dp
            ),
        verticalArrangement = Arrangement.spacedBy(if (isMiniature) 4.dp else 8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Steps",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = if (isMiniature) 8.sp else 11.5.sp,
                color = look.inkMuted
            )
            RollingDigits(
                value = formatted,
                style = MaterialTheme.typography.titleMedium.copy(
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = if (isMiniature) 10.sp else 15.sp
                ),
                color = look.ink
            )
        }
        SloshStepsBar(
            progress = progress,
            modifier = Modifier
                .fillMaxWidth()
                .height(if (isMiniature) 12.dp else 20.dp),
            fillColor = if (config.accentIndex == 2) look.accent else accent,
            tickColor = look.ink,
            inactiveTickColor = look.inkSubtle,
            tickCount = if (isMiniature) 18 else 32
        )
    }
}

@Composable
private fun WeatherBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val availability by feeds.weatherFeed.availability.collectAsStateWithLifecycle()
    val weather by feeds.weatherFeed.state.collectAsStateWithLifecycle()
    val look = FlipTheme.look

    if (availability != FeedAvailability.READY) {
        FeedFallbackCard("Weather", "Cached forecast unavailable offline.", availability == FeedAvailability.PERMISSION_DENIED, isMiniature)
        return
    }

    val useSunHalftone = config.backdropStyle == BackdropStyle.HALFTONE_SUN
    val useWaveHalftone = config.backdropStyle == BackdropStyle.HALFTONE_WAVE

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(if (isMiniature) 58.dp else if (config.colSpan == 1) 86.dp else 132.dp)
            .then(if (!isMiniature) Modifier.springClickable { feeds.weatherFeed.refreshPreview() } else Modifier)
            .padding(if (isMiniature) 7.dp else 12.dp)
    ) {
        if (useSunHalftone) {
            DotMatrixHalftone(
                symbol = HalftoneSymbol.SUN,
                modifier = Modifier
                    .align(Alignment.Center)
                    .size(if (isMiniature) 42.dp else 88.dp),
                dotColor = look.ink
            )
        } else if (useWaveHalftone) {
            DotMatrixHalftone(
                symbol = HalftoneSymbol.RADIAL_ORB,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .size(if (isMiniature) 28.dp else 64.dp),
                dotColor = look.ink,
                secondaryColor = accent,
                cols = 11,
                rows = 11
            )
            DotMatrixHalftone(
                symbol = HalftoneSymbol.CLOUD_WAVE,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .height(if (isMiniature) 26.dp else 54.dp),
                dotColor = look.ink,
                cols = 18,
                rows = 6
            )
        }

        Column(
            modifier = Modifier.align(Alignment.TopStart)
        ) {
            if (config.showSecondaryMeta && !isMiniature) {
                Text(
                    text = "NOW",
                    style = MaterialTheme.typography.labelSmall,
                    color = look.inkMuted
                )
            }
            RollingDigits(
                value = "${weather.temperatureF}°",
                style = MaterialTheme.typography.displaySmall.copy(
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Normal,
                    fontSize = if (isMiniature) 15.sp else 28.sp
                ),
                color = look.ink
            )
        }

        Row(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = weather.condition,
                fontFamily = SpaceGroteskFontFamily,
                fontSize = if (isMiniature) 8.sp else 12.5.sp,
                color = look.ink
            )
            if (config.showSecondaryMeta && config.colSpan > 1 && !isMiniature) {
                Text(
                    text = "OPEN-METEO · ${weather.lastFetchedLabel.uppercase()}",
                    style = MaterialTheme.typography.labelSmall,
                    color = look.inkMuted
                )
            }
        }
    }
}

@Composable
private fun NowPlayingBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color,
    inkOnDark: Color
) {
    val availability by feeds.mediaFeed.availability.collectAsStateWithLifecycle()
    val media by feeds.mediaFeed.state.collectAsStateWithLifecycle()
    val look = FlipTheme.look
    var expanded by remember { mutableStateOf(false) }

    if (availability != FeedAvailability.READY) {
        FeedFallbackCard("Now Playing", "No active media session.", availability == FeedAvailability.PERMISSION_DENIED, isMiniature)
        return
    }

    val pillAccent = if (config.accentIndex == 2) look.accent else accent
    val fraction = if (media.durationMs > 0) (media.positionMs / media.durationMs.toFloat()).coerceIn(0f, 1f) else 0f

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .animateContentSize(animationSpec = MotionTokens.spec(config.springKind))
            .then(
                if (!isMiniature) {
                    Modifier.springClickable { expanded = !expanded }
                } else Modifier
            )
            .padding(
                horizontal = if (isMiniature) 8.dp else 14.dp,
                vertical = if (isMiniature) 6.dp else 9.dp
            )
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Now playing",
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = if (isMiniature) 7.5.sp else 11.sp,
                    color = inkOnDark.copy(alpha = 0.62f)
                )
                Text(
                    text = "${media.artist} — ${media.trackTitle}",
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = if (isMiniature) 9.5.sp else 15.5.sp,
                    color = inkOnDark,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Row(
                horizontalArrangement = Arrangement.spacedBy(if (isMiniature) 6.dp else 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (!isMiniature) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .springClickable { feeds.mediaFeed.skipPrevious() },
                        contentAlignment = Alignment.Center
                    ) {
                        GlyphIcon(FlipGlyph.SKIP_PREV, size = 14.dp, color = inkOnDark)
                    }
                }

                Box(
                    modifier = Modifier
                        .size(if (isMiniature) 22.dp else 44.dp)
                        .clip(CircleShape)
                        .background(pillAccent)
                        .then(
                            if (!isMiniature) {
                                Modifier
                                    .testTag("now_playing_play_pause")
                                    .springClickable { feeds.mediaFeed.togglePlayPause() }
                            } else Modifier
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    GlyphIcon(
                        glyph = if (media.isPlaying) FlipGlyph.PAUSE else FlipGlyph.PLAY,
                        size = if (isMiniature) 10.dp else 16.dp,
                        color = look.inkOnAccent
                    )
                }

                if (!isMiniature) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .springClickable { feeds.mediaFeed.skipNext() },
                        contentAlignment = Alignment.Center
                    ) {
                        GlyphIcon(FlipGlyph.SKIP_NEXT, size = 14.dp, color = inkOnDark)
                    }
                }
            }
        }

        AnimatedVisibility(
            visible = expanded && !isMiniature,
            enter = expandVertically(MotionTokens.gentle()),
            exit = shrinkVertically(MotionTokens.gentle())
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = media.album.uppercase(),
                        style = MaterialTheme.typography.labelSmall,
                        color = inkOnDark.copy(alpha = 0.6f)
                    )
                    StatusPill(
                        label = if (media.isPlaying) "PLAYING" else "PAUSED",
                        level = if (media.isPlaying) StatusLevel.NORMAL else StatusLevel.WARNING,
                        darkBacking = true
                    )
                }
                SloshSlider(
                    value = fraction,
                    onValueChange = { feeds.mediaFeed.seekToFraction(it) },
                    accentColor = pillAccent,
                    trackColor = Color.White.copy(alpha = 0.14f)
                )
            }
        }
    }
}

@Composable
private fun CalendarBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val availability by feeds.calendarFeed.availability.collectAsStateWithLifecycle()
    val events by feeds.calendarFeed.events.collectAsStateWithLifecycle()
    val look = FlipTheme.look

    if (availability == FeedAvailability.PERMISSION_DENIED) {
        FeedFallbackCard("Calendar", "Grant calendar permission to preview upcoming events.", true, isMiniature)
        return
    }
    val next = events.firstOrNull()
    if (availability == FeedAvailability.EMPTY || next == null) {
        FeedFallbackCard("Calendar", "Nothing scheduled for the rest of today.", false, isMiniature)
        return
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(if (isMiniature) 8.dp else 16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = "UP NEXT · ${next.startTimeLabel}",
                style = MaterialTheme.typography.labelSmall,
                color = look.inkMuted
            )
            Text(
                text = next.title,
                fontFamily = SpaceGroteskFontFamily,
                fontWeight = FontWeight.Medium,
                fontSize = if (isMiniature) 10.sp else 16.sp,
                color = look.ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (config.showSecondaryMeta && !isMiniature) {
                Text(
                    text = "${next.location} · ${next.durationLabel}",
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 12.sp,
                    color = look.inkMuted
                )
            }
        }
        if (config.showStatusPill && !isMiniature) {
            StatusPill(
                label = "IN ${next.startsInMinutes}M",
                level = if (next.startsInMinutes <= 30) StatusLevel.ACCENT else StatusLevel.NORMAL
            )
        }
    }
}

@Composable
private fun BatteryBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val battery by feeds.batteryFeed.state.collectAsStateWithLifecycle()
    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val look = FlipTheme.look
    val gaugeColor = if (config.accentIndex == 2) look.accent else accent

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(if (isMiniature) 8.dp else 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(if (isMiniature) 6.dp else 12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "BATTERY",
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = if (isMiniature) 7.sp else 10.5.sp,
                letterSpacing = 1.2.sp,
                color = look.inkMuted
            )
            Text(
                text = clock.time12,
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = if (isMiniature) 7.sp else 10.5.sp,
                color = look.inkMuted
            )
        }

        Box(
            modifier = Modifier.size(if (isMiniature) 58.dp else 136.dp),
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val strokeW = (if (isMiniature) 7.dp else 12.dp).toPx()
                drawArc(
                    color = look.inkSubtle.copy(alpha = 0.35f),
                    startAngle = 140f,
                    sweepAngle = 260f,
                    useCenter = false,
                    style = Stroke(width = strokeW, cap = StrokeCap.Butt)
                )
                drawArc(
                    color = gaugeColor,
                    startAngle = 140f,
                    sweepAngle = 260f * (battery.percent / 100f),
                    useCenter = false,
                    style = Stroke(width = strokeW, cap = StrokeCap.Butt)
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                RollingDigits(
                    value = "${battery.percent}",
                    style = MaterialTheme.typography.displaySmall.copy(
                        fontFamily = SpaceGroteskFontFamily,
                        fontWeight = FontWeight.Medium,
                        fontSize = if (isMiniature) 18.sp else 34.sp
                    ),
                    color = look.ink
                )
                Text(
                    text = "PERCENT",
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = if (isMiniature) 6.sp else 9.5.sp,
                    letterSpacing = 1.2.sp,
                    color = look.inkMuted
                )
            }
        }

        if (config.showSecondaryMeta && !isMiniature) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)
            ) {
                TelemetryChip("${battery.ambientLux} lx")
                TelemetryChip(battery.postureLabel)
                TelemetryChip(battery.headingLabel)
            }
        }
    }
}

@Composable
private fun TelemetryChip(label: String) {
    val look = FlipTheme.look
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(look.ink.copy(alpha = 0.08f))
            .padding(horizontal = 12.dp, vertical = 5.dp)
    ) {
        Text(
            text = label,
            fontFamily = JetBrainsMonoFontFamily,
            fontSize = 10.sp,
            color = look.inkMuted
        )
    }
}

@Composable
private fun IconTrayBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color,
    onActionFeedback: (String) -> Unit
) {
    val look = FlipTheme.look
    val apps by feeds.appsFeed.apps.collectAsStateWithLifecycle()
    val traySymbols = remember {
        listOf(
            TraySymbol.PERSON to "Contacts",
            TraySymbol.PIN to "Maps",
            TraySymbol.PULSE to "Health",
            TraySymbol.BULB to "Tips",
            TraySymbol.MUSIC to "Music",
            TraySymbol.CAMERA to "Camera",
            TraySymbol.MENU to "Notes",
            TraySymbol.SUN to "Weather"
        )
    }

    val useBadgeStickers = config.backdropStyle == BackdropStyle.AURORA

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = if (isMiniature) 38.dp else 72.dp)
            .padding(
                horizontal = if (isMiniature) 6.dp else 12.dp,
                vertical = if (isMiniature) 5.dp else 11.dp
            ),
        verticalArrangement = Arrangement.spacedBy(if (isMiniature) 4.dp else 10.dp, Alignment.CenterVertically)
    ) {
        for (rowIdx in 0..1) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                for (colIdx in 0..3) {
                    val idx = rowIdx * 4 + colIdx
                    val (sym, label) = traySymbols[idx]
                    val badgeShape = apps.getOrNull(idx)?.badgeShape ?: config.badgeShape
                    Box(
                        modifier = Modifier
                            .size(if (isMiniature) 16.dp else 26.dp)
                            .then(
                                if (!isMiniature) {
                                    Modifier.springClickable { onActionFeedback("Opened $label") }
                                } else Modifier
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        if (useBadgeStickers) {
                            BadgeIcon(
                                shape = badgeShape,
                                symbol = sym,
                                size = if (isMiniature) 16.dp else 28.dp,
                                badgeColor = accent,
                                glyphColor = look.inkOnAccent
                            )
                        } else {
                            // Thin line icons only inside Icon Tray block, per mockup!
                            ThinTrayIcon(
                                symbol = sym,
                                size = if (isMiniature) 12.dp else 18.dp,
                                color = look.ink
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MagneticActionsContent(
    isMiniature: Boolean,
    onActionFeedback: (String) -> Unit
) {
    val look = FlipTheme.look
    var torchOn by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = if (isMiniature) 38.dp else 72.dp),
        horizontalArrangement = Arrangement.spacedBy(if (isMiniature) 6.dp else 12.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically
    ) {
        MagneticButton(
            onClick = { onActionFeedback("Cover Camera ready") },
            contentDesc = "Camera",
            testTagName = "cover_magnetic_camera",
            modifier = Modifier
                .size(if (isMiniature) 30.dp else 64.dp)
                .clip(CircleShape)
                .background(look.surfaceDarkPill)
        ) {
            GlyphIcon(
                glyph = FlipGlyph.CAMERA,
                size = if (isMiniature) 12.dp else 22.dp,
                color = look.inkOnDarkPill
            )
        }

        MagneticButton(
            onClick = {
                torchOn = !torchOn
                onActionFeedback(if (torchOn) "Torch ON" else "Torch OFF")
            },
            contentDesc = "Torch",
            testTagName = "cover_magnetic_torch",
            modifier = Modifier
                .size(if (isMiniature) 30.dp else 64.dp)
                .clip(CircleShape)
                .background(if (torchOn) look.accent else look.surfaceDarkPill)
        ) {
            GlyphIcon(
                glyph = FlipGlyph.TORCH,
                size = if (isMiniature) 12.dp else 22.dp,
                color = if (torchOn) look.inkOnAccent else look.inkOnDarkPill
            )
        }
    }
}

@Composable
private fun QuickTogglesContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val toggles by feeds.appsFeed.quickToggles.collectAsStateWithLifecycle()
    val look = FlipTheme.look
    val items = toggles.entries.take(4).toList()

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxWidth()
            .height(if (isMiniature) 54.dp else 88.dp)
            .padding(horizontal = if (isMiniature) 6.dp else 12.dp, vertical = 6.dp)
    ) {
        val w = constraints.maxWidth.toFloat()
        val h = constraints.maxHeight.toFloat()
        val step = w / items.size.coerceAtLeast(1)
        val radius = min(step * 0.42f, h * 0.44f)

        val nodes = items.mapIndexed { idx, (_, active) ->
            GooNode(
                center = Offset(step * (idx + 0.5f), h / 2f),
                radius = if (active) radius * 1.04f else radius * 0.86f,
                color = if (active) accent else look.surfaceMuted
            )
        }

        GooContainer(
            nodes = nodes,
            gooAmount = config.gooAmount,
            idleBreathing = !isMiniature,
            modifier = Modifier.fillMaxSize()
        ) {
            Row(
                modifier = Modifier.fillMaxSize(),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                items.forEach { (label, active) ->
                    Box(
                        modifier = Modifier
                            .size(if (isMiniature) 28.dp else 54.dp)
                            .then(
                                if (!isMiniature) {
                                    Modifier.springClickable { feeds.appsFeed.toggleQuickSetting(label) }
                                } else Modifier
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = label,
                            fontFamily = JetBrainsMonoFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = if (isMiniature) 6.5.sp else 10.5.sp,
                            color = if (active) look.inkOnAccent else look.inkMuted
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun InsightBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val patterns by feeds.insightsFeed.patterns.collectAsStateWithLifecycle()
    val look = FlipTheme.look
    val item = patterns.firstOrNull() ?: return

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(if (isMiniature) 8.dp else 16.dp),
        verticalArrangement = Arrangement.spacedBy(if (isMiniature) 4.dp else 10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            RollingDigits(
                value = item.metricValue,
                style = MaterialTheme.typography.displaySmall.copy(
                    fontFamily = FrauncesFontFamily,
                    fontSize = if (isMiniature) 16.sp else 32.sp
                ),
                color = look.ink
            )
            if (config.showStatusPill && !isMiniature) {
                StatusPill(
                    label = item.statusLabel,
                    level = if (item.isCritical) StatusLevel.CRITICAL else StatusLevel.NORMAL
                )
            }
        }
        Text(
            text = item.summary,
            fontFamily = SpaceGroteskFontFamily,
            fontSize = if (isMiniature) 8.sp else 13.5.sp,
            lineHeight = if (isMiniature) 10.sp else 19.sp,
            color = look.inkMuted,
            maxLines = if (isMiniature) 2 else 3,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun ChecklistBlockContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean,
    accent: Color
) {
    val availability by feeds.remindersFeed.availability.collectAsStateWithLifecycle()
    val items by feeds.remindersFeed.checklist.collectAsStateWithLifecycle()
    val look = FlipTheme.look

    if (availability != FeedAvailability.READY || items.isEmpty()) {
        FeedFallbackCard("Checklist", "No active checklist tasks.", availability == FeedAvailability.PERMISSION_DENIED, isMiniature)
        return
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(if (isMiniature) 8.dp else 16.dp),
        verticalArrangement = Arrangement.spacedBy(if (isMiniature) 4.dp else 10.dp)
    ) {
        Text(
            text = "CHECKLIST",
            style = MaterialTheme.typography.labelSmall,
            color = look.inkMuted
        )
        items.take(if (isMiniature) 2 else 3).forEach { item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = if (isMiniature) 18.dp else 40.dp)
                    .then(
                        if (!isMiniature) {
                            Modifier.springClickable { feeds.remindersFeed.toggleChecklistItem(item.id) }
                        } else Modifier
                    ),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(if (isMiniature) 14.dp else 24.dp)
                        .clip(CircleShape)
                        .background(if (item.checked) accent else look.inkSubtle.copy(alpha = 0.25f)),
                    contentAlignment = Alignment.Center
                ) {
                    DrawInTick(
                        checked = item.checked,
                        size = if (isMiniature) 10.dp else 16.dp,
                        color = look.inkOnAccent
                    )
                }
                Text(
                    text = item.text,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = if (isMiniature) 8.sp else 14.sp,
                    color = if (item.checked) look.inkMuted else look.ink,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun PhotoBackdropContent(
    config: BlockConfig,
    feeds: FeedContainer,
    isMiniature: Boolean
) {
    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val weather by feeds.weatherFeed.state.collectAsStateWithLifecycle()
    val greeting = config.customText.ifBlank { "Afternoon, Alfredo.\nRemember the sea." }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(if (isMiniature) 84.dp else 210.dp)
            .padding(if (isMiniature) 8.dp else 18.dp)
    ) {
        if (!isMiniature) {
            Text(
                text = "The Ninth Wave\nAivazovsky, 1850",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 10.sp,
                lineHeight = 13.sp,
                color = Color(0xFFF5F2EC).copy(alpha = 0.72f),
                modifier = Modifier.align(Alignment.TopEnd)
            )
        }
        Column(
            modifier = Modifier.align(Alignment.BottomStart),
            verticalArrangement = Arrangement.spacedBy(if (isMiniature) 2.dp else 6.dp)
        ) {
            Text(
                text = clock.time12.padStart(5, '0'),
                fontFamily = SpaceGroteskFontFamily,
                fontWeight = FontWeight.Normal,
                fontSize = if (isMiniature) 20.sp else 48.sp,
                letterSpacing = (-1.2).sp,
                color = Color(0xFFF5F2EC)
            )
            Text(
                text = greeting,
                fontFamily = SpaceGroteskFontFamily,
                fontSize = if (isMiniature) 8.sp else 15.sp,
                lineHeight = if (isMiniature) 10.sp else 20.sp,
                color = Color(0xFFF5F2EC)
            )
            if (config.showSecondaryMeta && !isMiniature) {
                Text(
                    text = "${clock.dateShort} · ${weather.temperatureC}° ${weather.condition.lowercase()}",
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 11.5.sp,
                    color = Color(0xFFF5F2EC).copy(alpha = 0.78f)
                )
            }
        }
    }
}

@Composable
private fun SeascapePaintingBackdrop(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height
        // Warm golden horizon & stormy ocean waves inspired by Aivazovsky's Ninth Wave
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(
                    Color(0xFF3E3B33),
                    Color(0xFF7B6342),
                    Color(0xFFB98B4A),
                    Color(0xFF42544D),
                    Color(0xFF1A2524)
                )
            )
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color(0xFFE7BA6B).copy(alpha = 0.72f),
                    Color(0xFFB4783F).copy(alpha = 0.35f),
                    Color.Transparent
                ),
                center = Offset(w * 0.56f, h * 0.44f),
                radius = size.maxDimension * 0.52f
            )
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color(0xFF121C1B).copy(alpha = 0.65f),
                    Color.Transparent
                ),
                center = Offset(w * 0.25f, h * 0.90f),
                radius = size.maxDimension * 0.55f
            )
        )
    }
}
