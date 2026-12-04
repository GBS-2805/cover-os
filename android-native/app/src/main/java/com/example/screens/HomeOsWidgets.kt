package com.example.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.effects.springClickable
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.system.InstalledLaunchableApp
import com.example.system.SystemActions
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.SpaceGroteskFontFamily
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Loads and renders a real Android app icon for [packageName] with crisp OS squircle framing.
 */
@Composable
fun RealAppIconTile(
    packageName: String,
    label: String,
    size: Dp = 54.dp,
    isPinned: Boolean = false,
    showPinDot: Boolean = false,
    onClick: () -> Unit,
    onLongClick: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val lumen = FlipTheme.lumen
    val iconBitmap = produceState<ImageBitmap?>(initialValue = null, packageName) {
        value = withContext(Dispatchers.IO) {
            SystemActions.loadAppIconBitmap(context, packageName)
        }
    }

    @OptIn(ExperimentalFoundationApi::class)
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .combinedClickable(
                onClick = onClick,
                onLongClick = onLongClick
            )
            .padding(vertical = 4.dp, horizontal = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Box(
            modifier = Modifier
                .size(size)
                .clip(RoundedCornerShape(16.dp))
                .background(Color(0x5212141A))
                .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(16.dp)),
            contentAlignment = Alignment.Center
        ) {
            val bmp = iconBitmap.value
            if (bmp != null) {
                Image(
                    bitmap = bmp,
                    contentDescription = label,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(size - 6.dp)
                        .clip(RoundedCornerShape(13.dp))
                )
            } else {
                Text(
                    text = label.take(2).uppercase(),
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = 15.sp,
                    color = lumen.inkPrimary
                )
            }

            if (showPinDot && isPinned) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(4.dp)
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(lumen.accentCyan)
                )
            }
        }

        Text(
            text = label,
            fontFamily = SpaceGroteskFontFamily,
            fontSize = 11.sp,
            color = lumen.inkPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
fun OsShortcutTile(
    label: String,
    glyph: FlipGlyph,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .springClickable(onClick = onClick)
            .padding(vertical = 4.dp, horizontal = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Box(
            modifier = Modifier
                .size(54.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(Color(0x6616181E))
                .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(16.dp)),
            contentAlignment = Alignment.Center
        ) {
            GlyphIcon(glyph = glyph, size = 21.dp, color = lumen.inkPrimary)
        }
        Text(
            text = label,
            fontFamily = SpaceGroteskFontFamily,
            fontSize = 11.sp,
            color = lumen.inkPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
fun HomeOsAppGrid(
    pinnedApps: List<InstalledLaunchableApp>,
    onLaunchApp: (InstalledLaunchableApp) -> Unit,
    onUnpinApp: (InstalledLaunchableApp) -> Unit,
    onQuickShortcut: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    // Always fill at least 4 useful OS items when external package list is small
    val fallbackShortcuts = listOf(
        Triple("Dial", FlipGlyph.HOME, "me"),
        Triple("Camera", FlipGlyph.CAMERA, "cam"),
        Triple("Maps", FlipGlyph.STUDIO, "map"),
        Triple("Settings", FlipGlyph.SETTINGS, "set")
    )

    val displayItems: List<Any> = if (pinnedApps.isNotEmpty()) {
        pinnedApps.take(8)
    } else {
        fallbackShortcuts
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        displayItems.chunked(4).forEach { rowItems ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                rowItems.forEach { item ->
                    when (item) {
                        is InstalledLaunchableApp -> {
                            RealAppIconTile(
                                packageName = item.packageName,
                                label = item.label,
                                onClick = { onLaunchApp(item) },
                                onLongClick = { onUnpinApp(item) },
                                modifier = Modifier.weight(1f)
                            )
                        }

                        is Triple<*, *, *> -> {
                            @Suppress("UNCHECKED_CAST")
                            val shortcut = item as Triple<String, FlipGlyph, String>
                            OsShortcutTile(
                                label = shortcut.first,
                                glyph = shortcut.second,
                                onClick = { onQuickShortcut(shortcut.third) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
                repeat(4 - rowItems.size) {
                    Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
fun HomeTelemetryBentoCard(
    steps: Int,
    stepsGoal: Int,
    batteryPercent: Int,
    foldDeg: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    val progress = (steps.toFloat() / stepsGoal.coerceAtLeast(1)).coerceIn(0f, 1f)
    Column(
        modifier = modifier
            .height(106.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(Color(0x78101216))
            .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(18.dp))
            .testTag("home_os_telemetry_card")
            .springClickable(onClick = onClick)
            .padding(12.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "TELEMETRY",
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = 8.5.sp,
                letterSpacing = 1.sp,
                color = lumen.inkSecondary
            )
            Text(
                text = "$batteryPercent%",
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = 10.sp,
                color = lumen.accentCyan
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "%,d".format(steps),
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = 18.sp,
                    color = lumen.inkPrimary
                )
                Text(
                    text = "steps · ${foldDeg}° hinge",
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = 8.5.sp,
                    color = lumen.inkMuted
                )
            }
            Canvas(modifier = Modifier.size(28.dp)) {
                drawCircle(
                    color = lumen.hairline,
                    style = Stroke(width = 2.6.dp.toPx())
                )
                drawArc(
                    color = lumen.accentCyan,
                    startAngle = -90f,
                    sweepAngle = 360f * progress,
                    useCenter = false,
                    style = Stroke(width = 2.8.dp.toPx(), cap = StrokeCap.Round)
                )
            }
        }
    }
}

@Composable
fun HomeMediaBentoCard(
    trackTitle: String,
    artist: String,
    isPlaying: Boolean,
    onCardClick: () -> Unit,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    Column(
        modifier = modifier
            .height(106.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(Color(0x78101216))
            .border(0.75.dp, lumen.hairlineStrong, RoundedCornerShape(18.dp))
            .testTag("home_os_media_card")
            .springClickable(onClick = onCardClick)
            .padding(12.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = if (isPlaying) "PLAYING" else "MEDIA",
                fontFamily = JetBrainsMonoFontFamily,
                fontSize = 8.5.sp,
                letterSpacing = 1.sp,
                color = if (isPlaying) lumen.accentPink else lumen.inkSecondary
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .background(lumen.pillActiveBg)
                        .springClickable(onClick = onPlayPause),
                    contentAlignment = Alignment.Center
                ) {
                    GlyphIcon(
                        glyph = if (isPlaying) FlipGlyph.PAUSE else FlipGlyph.PLAY,
                        size = 10.dp,
                        color = lumen.pillActiveInk
                    )
                }
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .background(lumen.cardElevated)
                        .springClickable(onClick = onNext),
                    contentAlignment = Alignment.Center
                ) {
                    GlyphIcon(
                        glyph = FlipGlyph.SKIP_NEXT,
                        size = 10.dp,
                        color = lumen.inkPrimary
                    )
                }
            }
        }
        Column {
            Text(
                text = trackTitle,
                fontFamily = SpaceGroteskFontFamily,
                fontWeight = FontWeight.Medium,
                fontSize = 14.sp,
                color = lumen.inkPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = artist,
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 11.sp,
                color = lumen.inkSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
