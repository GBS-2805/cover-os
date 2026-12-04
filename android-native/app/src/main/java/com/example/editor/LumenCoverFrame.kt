package com.example.editor

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.effects.LumenSurfaceBackdrop
import com.example.effects.SloshStepsBar
import com.example.effects.Y2kStickerBadge
import com.example.effects.springClickable
import com.example.faces.CoverComposition
import com.example.faces.DataMetricKind
import com.example.faces.DitherAlgorithm
import com.example.faces.ImageFilterMode
import com.example.faces.LumenPiece
import com.example.faces.LumenSettings
import com.example.faces.NoiseAlgorithm
import com.example.faces.PieceMotion
import com.example.faces.PieceTypeFinish
import com.example.faces.PieceTypeface
import com.example.faces.StyleFillMode
import com.example.faces.SurfaceConfig
import com.example.faces.Y2kStickerKind
import com.example.feeds.FeedContainer
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.icons.ThinTrayIcon
import com.example.icons.TraySymbol
import com.example.system.FoldStateDetector
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.SpaceGroteskFontFamily
import kotlin.math.PI
import kotlin.math.sin

/**
 * Custom Galaxy Z Flip 7 Cover Screen Shape with bottom-right L-shaped dual camera bay cutout,
 * matching all 13 screens of the Lumen Editor & A · Gallery reference.
 */
class ZFlip7CoverDisplayShape(
    private val cornerFraction: Float = 0.11f,
    private val cutoutWidthFraction: Float = 0.42f,
    private val cutoutHeightFraction: Float = 0.23f
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density
    ): Outline {
        val w = size.width
        val h = size.height
        val r = minOf(w, h) * cornerFraction
        val cutX = w * (1f - cutoutWidthFraction)
        val cutY = h * (1f - cutoutHeightFraction)
        val innerR = minOf(w, h) * 0.085f

        val path = Path().apply {
            moveTo(r, 0f)
            lineTo(w - r, 0f)
            quadraticTo(w, 0f, w, r)
            lineTo(w, cutY - innerR)
            quadraticTo(w, cutY, w - innerR, cutY)
            lineTo(cutX + innerR, cutY)
            quadraticTo(cutX, cutY, cutX, cutY + innerR)
            lineTo(cutX, h - innerR)
            quadraticTo(cutX, h, cutX - innerR, h)
            lineTo(r, h)
            quadraticTo(0f, h, 0f, h - r)
            lineTo(0f, r)
            quadraticTo(0f, 0f, r, 0f)
            close()
        }
        return Outline.Generic(path)
    }
}

/**
 * Renders the complete Galaxy Z Flip 7 hardware Cover frame:
 * - Matte bezel with subtle dashed editor perimeter (or solid frame in Play mode)
 * - Clipped procedural backdrop inside the bottom-right L-cutout Cover display
 * - Dual physical camera lenses seated neatly in the bottom-right camera bay
 * - Live interactive Cover overlay matching MINIMAL_PILLS, GALLERY, and MESH_BENTO compositions
 */
@Composable
fun LumenCoverPreviewFrame(
    config: SurfaceConfig,
    settings: LumenSettings,
    feeds: FeedContainer,
    inspectedPieceId: String? = null,
    activePresetName: String? = null,
    showEditorBezel: Boolean = true,
    showModeChipsOnMinimal: Boolean = true,
    isInteractivePlayMode: Boolean = false,
    isLiveHardwareDisplay: Boolean = false,
    onSelectPiece: (String) -> Unit = {},
    onSelectNoiseAlgo: (NoiseAlgorithm) -> Unit = {},
    onSelectDitherAlgo: (DitherAlgorithm) -> Unit = {},
    onSelectImageFilter: (ImageFilterMode) -> Unit = {},
    onNoteClick: () -> Unit = {},
    onQuickActionClick: (String) -> Unit = {},
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    val outerShape = RoundedCornerShape(30.dp)
    val displayShape = ZFlip7CoverDisplayShape()

    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val weather by feeds.weatherFeed.state.collectAsStateWithLifecycle()
    val steps by feeds.stepsFeed.state.collectAsStateWithLifecycle()
    val battery by feeds.batteryFeed.state.collectAsStateWithLifecycle()
    val telemetry by feeds.telemetryFeed.state.collectAsStateWithLifecycle()

    val clockPiece = config.pieces.find { it.id == "piece_clock" }
    val batteryPiece = config.pieces.find { it.id == "piece_battery" }
    val stepsPiece = config.pieces.find { it.id == "piece_steps" }
    val animateMotion = !settings.batterySaver && settings.motionLevel != "Off"

    if (isLiveHardwareDisplay) {
        // Real Galaxy Z Flip 7 Cover Screen: render 100% full-bleed across the physical OLED
        // with zero software bezel, zero fake L-cutout mask, and zero fake software cameras.
        BoxWithConstraints(modifier = modifier.fillMaxSize()) {
            val frameW = maxWidth
            val frameH = maxHeight
            val scaleFactor = minOf(frameW.value / 345f, frameH.value / 382f).coerceIn(0.80f, 1.38f)

            LumenSurfaceBackdrop(
                config = config,
                monochrome = settings.startMonochrome,
                batterySaver = settings.batterySaver,
                motionLevel = settings.motionLevel,
                motionSpeedPercent = settings.motionSpeedPercent,
                modifier = Modifier.fillMaxSize()
            )

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .windowInsetsPadding(WindowInsets.safeDrawing)
                    .padding(bottom = if (config.composition == CoverComposition.MESH_BENTO) 4.dp else 8.dp)
            ) {
                when (config.composition) {
                    CoverComposition.GALLERY -> {
                        CoverGalleryOverlay(
                            config = config,
                            clockText = clock.time24,
                            greeting = clock.greetingLine,
                            note = config.noteText,
                            dateWeather = "${clock.dateShort} · ${weather.temperatureC}° ${weather.condition}",
                            artworkTitle = config.artwork.title,
                            artworkSub = config.artwork.subtitle,
                            clockPiece = clockPiece,
                            inspectedPieceId = inspectedPieceId,
                            animateMotion = animateMotion,
                            scaleFactor = scaleFactor,
                            onSelectPiece = onSelectPiece,
                            onNoteClick = onNoteClick,
                            onQuickActionClick = onQuickActionClick
                        )
                    }

                    CoverComposition.MESH_BENTO -> {
                        CoverMeshBentoOverlay(
                            steps = steps.todaySteps,
                            stepsGoal = steps.dailyGoal,
                            batteryPercent = battery.percent,
                            soundDb = telemetry.soundDb,
                            foldDeg = telemetry.foldAngleDeg,
                            lux = telemetry.ambientLux,
                            inspectedPieceId = inspectedPieceId,
                            batteryPiece = batteryPiece,
                            stepsPiece = stepsPiece,
                            scaleFactor = scaleFactor,
                            topReserveDp = 50f,
                            onSelectPiece = onSelectPiece,
                            onQuickActionClick = onQuickActionClick
                        )
                    }

                    CoverComposition.MINIMAL_PILLS -> {
                        CoverMinimalPillsOverlay(
                            config = config,
                            timeText = clock.time12,
                            time24Text = clock.time24,
                            clockPiece = clockPiece,
                            inspectedPieceId = inspectedPieceId,
                            activePresetName = activePresetName,
                            showModeChips = showModeChipsOnMinimal,
                            animateMotion = animateMotion,
                            scaleFactor = scaleFactor,
                            onSelectPiece = onSelectPiece,
                            onSelectNoiseAlgo = onSelectNoiseAlgo,
                            onSelectDitherAlgo = onSelectDitherAlgo,
                            onSelectImageFilter = onSelectImageFilter,
                            onNoteClick = onNoteClick,
                            onQuickActionClick = onQuickActionClick
                        )
                    }
                }

                if (config.stickerKind != Y2kStickerKind.NONE) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(top = (36 * scaleFactor).dp, end = (14 * scaleFactor).dp)
                    ) {
                        Y2kStickerBadge(
                            kind = config.stickerKind,
                            tint = Color(0xFFF5F5F7),
                            accentTint = Color(0xFF39D2E6),
                            size = (36 * scaleFactor).dp
                        )
                    }
                }
            }
        }
        return
    }

    Box(
        modifier = modifier
            .aspectRatio(FoldStateDetector.Z_FLIP7_COVER_ASPECT)
            .clip(outerShape)
            .background(lumen.cameraWell)
            .then(
                if (showEditorBezel) {
                    Modifier.padding(6.dp)
                } else {
                    Modifier.padding(4.dp)
                }
            )
    ) {
        // Inner active OLED display area clipped around the bottom-right L-notch
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .clip(displayShape)
        ) {
            val frameW = maxWidth
            val frameH = maxHeight
            val scaleFactor = minOf(frameW.value / 260f, frameH.value / 285f).coerceIn(0.75f, 1.32f)

            // Procedural Canvas/Bitmap backdrop
            LumenSurfaceBackdrop(
                config = config,
                monochrome = settings.startMonochrome,
                batterySaver = settings.batterySaver,
                motionLevel = settings.motionLevel,
                motionSpeedPercent = settings.motionSpeedPercent,
                modifier = Modifier.fillMaxSize()
            )

            // Optional dashed editor perimeter inside display when in Editor mode
            if (showEditorBezel) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val stroke = Stroke(
                        width = 1.dp.toPx(),
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)
                    )
                    drawRoundRect(
                        color = Color.White.copy(alpha = 0.28f),
                        topLeft = Offset(2f, 2f),
                        size = Size(size.width - 4f, size.height - 4f),
                        cornerRadius = CornerRadius(22.dp.toPx(), 22.dp.toPx()),
                        style = stroke
                    )
                }
            }

            // Composition Content Layer
            when (config.composition) {
                CoverComposition.GALLERY -> {
                    CoverGalleryOverlay(
                        config = config,
                        clockText = clock.time24,
                        greeting = clock.greetingLine,
                        note = config.noteText,
                        dateWeather = "${clock.dateShort} · ${weather.temperatureC}° ${weather.condition}",
                        artworkTitle = config.artwork.title,
                        artworkSub = config.artwork.subtitle,
                        clockPiece = clockPiece,
                        inspectedPieceId = inspectedPieceId,
                        animateMotion = animateMotion,
                        scaleFactor = scaleFactor,
                        onSelectPiece = onSelectPiece,
                        onNoteClick = onNoteClick,
                        onQuickActionClick = onQuickActionClick
                    )
                }

                CoverComposition.MESH_BENTO -> {
                    CoverMeshBentoOverlay(
                        steps = steps.todaySteps,
                        stepsGoal = steps.dailyGoal,
                        batteryPercent = battery.percent,
                        soundDb = telemetry.soundDb,
                        foldDeg = telemetry.foldAngleDeg,
                        lux = telemetry.ambientLux,
                        inspectedPieceId = inspectedPieceId,
                        batteryPiece = batteryPiece,
                        stepsPiece = stepsPiece,
                        scaleFactor = scaleFactor,
                        onSelectPiece = onSelectPiece,
                        onQuickActionClick = onQuickActionClick
                    )
                }

                CoverComposition.MINIMAL_PILLS -> {
                    CoverMinimalPillsOverlay(
                        config = config,
                        timeText = clock.time12,
                        time24Text = clock.time24,
                        clockPiece = clockPiece,
                        inspectedPieceId = inspectedPieceId,
                        activePresetName = activePresetName,
                        showModeChips = showModeChipsOnMinimal,
                        animateMotion = animateMotion,
                        scaleFactor = scaleFactor,
                        onSelectPiece = onSelectPiece,
                        onSelectNoiseAlgo = onSelectNoiseAlgo,
                        onSelectDitherAlgo = onSelectDitherAlgo,
                        onSelectImageFilter = onSelectImageFilter,
                        onNoteClick = onNoteClick,
                        onQuickActionClick = onQuickActionClick
                    )
                }
            }

            // Optional Y2K vector sticker stamp seated safely mid-right above camera bay
            if (config.stickerKind != Y2kStickerKind.NONE) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterEnd)
                        .padding(end = (14 * scaleFactor).dp, bottom = (26 * scaleFactor).dp)
                ) {
                    Y2kStickerBadge(
                        kind = config.stickerKind,
                        tint = Color(0xFFF5F5F7),
                        accentTint = Color(0xFF39D2E6),
                        size = (40 * scaleFactor).dp
                    )
                }
            }
        }

        // Physical Z Flip 7 Dual Camera Lenses in Bottom-Right L-Bay (preview mockup only)
        Row(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .fillMaxWidth(0.41f)
                .fillMaxHeight(0.22f)
                .padding(start = 6.dp, end = 4.dp, bottom = 2.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically
        ) {
            ZFlipCameraLens(modifier = Modifier.weight(1f).aspectRatio(1f).padding(3.dp))
            ZFlipCameraLens(modifier = Modifier.weight(1f).aspectRatio(1f).padding(3.dp))
        }
    }
}

@Composable
private fun ZFlipCameraLens(modifier: Modifier = Modifier) {
    val lumen = FlipTheme.lumen
    Box(
        modifier = modifier
            .clip(CircleShape)
            .background(Color(0xFF060709))
            .border(1.4.dp, lumen.cameraRing, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize(0.62f)
                .clip(CircleShape)
                .background(Color(0xFF0A0D14))
                .border(0.8.dp, Color(0xFF1E2430), CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize(0.42f)
                    .clip(CircleShape)
                    .background(Color(0xFF04070E))
            ) {
                Box(
                    modifier = Modifier
                        .size(4.dp)
                        .align(Alignment.TopEnd)
                        .padding(1.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF70A8FF).copy(alpha = 0.72f))
                )
            }
        }
    }
}

@Composable
private fun CoverGalleryOverlay(
    config: SurfaceConfig,
    clockText: String,
    greeting: String,
    note: String,
    dateWeather: String,
    artworkTitle: String,
    artworkSub: String,
    clockPiece: LumenPiece?,
    inspectedPieceId: String?,
    animateMotion: Boolean,
    scaleFactor: Float,
    onSelectPiece: (String) -> Unit,
    onNoteClick: () -> Unit,
    onQuickActionClick: (String) -> Unit
) {
    val lightInk = Color(0xFFF6F1E9)
    val fontScale = ((clockPiece?.sizePercent ?: 100) / 100f).coerceIn(0.65f, 1.35f)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = (16 * scaleFactor).dp, vertical = (14 * scaleFactor).dp)
    ) {
        // Top-right painting caption (matching Screen 7 & A · Gallery)
        Column(
            modifier = Modifier.align(Alignment.TopEnd),
            horizontalAlignment = Alignment.End
        ) {
            Text(
                text = artworkTitle,
                fontFamily = SpaceGroteskFontFamily,
                fontSize = (8.5f * scaleFactor).sp,
                color = lightInk.copy(alpha = 0.85f)
            )
            Text(
                text = artworkSub,
                fontFamily = SpaceGroteskFontFamily,
                fontSize = (7.5f * scaleFactor).sp,
                color = lightInk.copy(alpha = 0.65f)
            )
        }

        // Top-left Clock + Greeting + Date
        Column(
            modifier = Modifier.align(Alignment.TopStart),
            verticalArrangement = Arrangement.spacedBy((4 * scaleFactor).dp)
        ) {
            if (clockPiece?.enabled != false) {
                PieceSelectionBoundingBox(
                    label = "Clock",
                    selected = inspectedPieceId == "piece_clock",
                    modifier = Modifier.springClickable { onSelectPiece("piece_clock") }
                ) {
                    LumenTypeDisplay(
                        text = clockText,
                        typeface = clockPiece?.typeface ?: PieceTypeface.SYSTEM,
                        finish = clockPiece?.typeFinish ?: PieceTypeFinish.PLAIN,
                        dotPitch = clockPiece?.dotPitch ?: 3,
                        sizeSp = (40f * scaleFactor * fontScale).coerceIn(28f, 66f),
                        tintColor = lightInk,
                        motion = clockPiece?.motion ?: PieceMotion.STATIC,
                        animateMotion = animateMotion,
                        modifier = Modifier
                            .width((148f * scaleFactor * fontScale).dp)
                            .height((48f * scaleFactor * fontScale).dp)
                    )
                }
            }

            PieceSelectionBoundingBox(
                label = "Greeting",
                selected = inspectedPieceId == "piece_greeting",
                modifier = Modifier.springClickable {
                    onSelectPiece("piece_greeting")
                    onNoteClick()
                }
            ) {
                Column {
                    Text(
                        text = greeting,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = (11f * scaleFactor).sp,
                        lineHeight = (14f * scaleFactor).sp,
                        color = lightInk
                    )
                    Text(
                        text = note,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = (11f * scaleFactor).sp,
                        lineHeight = (14f * scaleFactor).sp,
                        color = lightInk.copy(alpha = 0.92f)
                    )
                }
            }

            PieceSelectionBoundingBox(
                label = "Date",
                selected = inspectedPieceId == "piece_date",
                modifier = Modifier.springClickable { onSelectPiece("piece_date") }
            ) {
                Text(
                    text = dateWeather,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = (8.5f * scaleFactor).sp,
                    color = lightInk.copy(alpha = 0.78f)
                )
            }
        }

        // Bottom-left 4x2 Circular Thin-Line Icon Dock tucked cleanly left of camera bay
        if (config.showDock) {
            CoverGlassIconDock(
                scaleFactor = scaleFactor,
                onIconClick = onQuickActionClick,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .fillMaxWidth(0.55f)
            )
        }
    }
}

@Composable
private fun CoverMeshBentoOverlay(
    steps: Int,
    stepsGoal: Int,
    batteryPercent: Int,
    soundDb: Int,
    foldDeg: Int,
    lux: Int,
    inspectedPieceId: String?,
    batteryPiece: LumenPiece?,
    stepsPiece: LumenPiece?,
    scaleFactor: Float,
    topReserveDp: Float = 0f,
    onSelectPiece: (String) -> Unit,
    onQuickActionClick: (String) -> Unit
) {
    val cardBg = Color(0x4A12141A)
    val cardBorder = Color(0x38FFFFFF)
    val stepsNorm = (steps.toFloat() / stepsGoal.coerceAtLeast(1)).coerceIn(0f, 1f)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(
                start = (10 * scaleFactor).dp,
                end = (10 * scaleFactor).dp,
                top = ((10 * scaleFactor) + topReserveDp).dp,
                bottom = (10 * scaleFactor).dp
            ),
        verticalArrangement = Arrangement.spacedBy((6 * scaleFactor).dp)
    ) {
        // Top hero Steps Bento card + 78 circular badge
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1.25f)
                .clip(RoundedCornerShape((14 * scaleFactor).dp))
                .background(cardBg)
                .border(0.7.dp, cardBorder, RoundedCornerShape((14 * scaleFactor).dp))
                .springClickable { onSelectPiece("piece_steps") }
                .padding((10 * scaleFactor).dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Steps today",
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = (9f * scaleFactor).sp,
                    color = Color.White.copy(alpha = 0.78f)
                )
                Row(
                    verticalAlignment = Alignment.Bottom,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = "%,d".format(steps),
                        fontFamily = SpaceGroteskFontFamily,
                        fontWeight = FontWeight.Medium,
                        fontSize = (20f * scaleFactor).sp,
                        color = Color.White
                    )
                    Text(
                        text = "of ${stepsGoal / 1000}k",
                        fontFamily = JetBrainsMonoFontFamily,
                        fontSize = (8f * scaleFactor).sp,
                        color = Color.White.copy(alpha = 0.65f),
                        modifier = Modifier.padding(bottom = 3.dp)
                    )
                }
                // Luminous amber curved progress wave
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height((20 * scaleFactor).dp)
                ) {
                    val w = size.width
                    val h = size.height
                    val p = Path().apply {
                        for (i in 0..24) {
                            val t = i / 24f
                            val x = t * w
                            val y = h * 0.55f + sin(t * PI.toFloat() * 3f) * h * 0.28f
                            if (i == 0) moveTo(x, y) else lineTo(x, y)
                        }
                    }
                    drawPath(p, Color(0xFFE7B85B), style = Stroke(width = 1.6.dp.toPx(), cap = StrokeCap.Round))
                    drawCircle(
                        color = Color(0xFFF6D97A),
                        radius = 3.dp.toPx(),
                        center = Offset(w * stepsNorm, h * 0.55f + sin(stepsNorm * PI.toFloat() * 3f) * h * 0.28f)
                    )
                }
            }

            // Circular 78 gauge
            Box(
                modifier = Modifier
                    .size((42 * scaleFactor).dp)
                    .padding(2.dp),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawArc(
                        color = Color.White.copy(alpha = 0.22f),
                        startAngle = 0f,
                        sweepAngle = 360f,
                        useCenter = false,
                        style = Stroke(width = 2.dp.toPx())
                    )
                    drawArc(
                        color = Color(0xFFF6D97A),
                        startAngle = -90f,
                        sweepAngle = 360f * stepsNorm,
                        useCenter = false,
                        style = Stroke(width = 2.4.dp.toPx(), cap = StrokeCap.Round)
                    )
                }
                Text(
                    text = "${(stepsNorm * 100).toInt()}",
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = (11 * scaleFactor).sp,
                    color = Color.White
                )
            }
        }

        // Middle 2-column cards: Battery 78% + Sound 41 dB
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .weight(0.95f),
            horizontalArrangement = Arrangement.spacedBy((6 * scaleFactor).dp)
        ) {
            PieceSelectionBoundingBox(
                label = "Battery",
                selected = inspectedPieceId == "piece_battery",
                paddingDp = 0.dp,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape((13 * scaleFactor).dp))
                    .background(cardBg)
                    .border(0.7.dp, cardBorder, RoundedCornerShape((13 * scaleFactor).dp))
                    .springClickable { onSelectPiece("piece_battery") }
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding((9 * scaleFactor).dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    if (batteryPiece?.showLabel != false) {
                        Text(
                            text = "Battery",
                            fontFamily = SpaceGroteskFontFamily,
                            fontSize = (8.5f * scaleFactor).sp,
                            color = Color.White.copy(alpha = 0.78f)
                        )
                    }
                    if (batteryPiece?.showValue != false) {
                        Text(
                            text = "$batteryPercent %",
                            fontFamily = SpaceGroteskFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = (17 * scaleFactor).sp,
                            color = Color.White
                        )
                    }
                    SloshStepsBar(
                        progress = batteryPercent / 100f,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height((10 * scaleFactor).dp),
                        fillColor = Color(0xFF4BE29A),
                        tickColor = Color.White.copy(alpha = 0.8f),
                        inactiveTickColor = Color.White.copy(alpha = 0.22f),
                        tickCount = 16
                    )
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape((13 * scaleFactor).dp))
                    .background(cardBg)
                    .border(0.7.dp, cardBorder, RoundedCornerShape((13 * scaleFactor).dp))
                    .padding((9 * scaleFactor).dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Sound",
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = (8.5f * scaleFactor).sp,
                    color = Color.White.copy(alpha = 0.78f)
                )
                Text(
                    text = "$soundDb dB",
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = (17 * scaleFactor).sp,
                    color = Color.White
                )
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height((10 * scaleFactor).dp)
                ) {
                    val count = 10
                    val stepX = size.width / count
                    for (i in 0 until count) {
                        val active = i <= (soundDb / 8)
                        drawCircle(
                            color = if (active) Color.White else Color.White.copy(alpha = 0.25f),
                            radius = 2.dp.toPx(),
                            center = Offset(stepX * (i + 0.5f), size.height / 2f)
                        )
                    }
                }
            }
        }

        // Bottom row: Fold + Light on left, camera bay sits bottom-right so keep cards compact
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .weight(0.95f),
            horizontalArrangement = Arrangement.spacedBy((6 * scaleFactor).dp)
        ) {
            Row(
                modifier = Modifier
                    .weight(0.56f)
                    .fillMaxHeight(),
                horizontalArrangement = Arrangement.spacedBy((5 * scaleFactor).dp)
            ) {
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape((12 * scaleFactor).dp))
                        .background(cardBg)
                        .border(0.7.dp, cardBorder, RoundedCornerShape((12 * scaleFactor).dp))
                        .padding((7 * scaleFactor).dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Fold", fontFamily = SpaceGroteskFontFamily, fontSize = (7.5f * scaleFactor).sp, color = Color.White.copy(0.75f))
                    Text("${foldDeg}°", fontFamily = SpaceGroteskFontFamily, fontSize = (14f * scaleFactor).sp, color = Color.White)
                }
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape((12 * scaleFactor).dp))
                        .background(cardBg)
                        .border(0.7.dp, cardBorder, RoundedCornerShape((12 * scaleFactor).dp))
                        .padding((7 * scaleFactor).dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Light", fontFamily = SpaceGroteskFontFamily, fontSize = (7.5f * scaleFactor).sp, color = Color.White.copy(0.75f))
                    Text("$lux lx", fontFamily = SpaceGroteskFontFamily, fontSize = (13f * scaleFactor).sp, color = Color.White, maxLines = 1)
                }
            }
            Spacer(modifier = Modifier.weight(0.44f))
        }

        // Compact 4x2 glass icon tray on bottom left
        CoverGlassIconDock(
            scaleFactor = scaleFactor * 0.84f,
            compact = true,
            onIconClick = onQuickActionClick,
            modifier = Modifier.fillMaxWidth(0.55f)
        )
    }
}

@Composable
private fun CoverMinimalPillsOverlay(
    config: SurfaceConfig,
    timeText: String,
    time24Text: String,
    clockPiece: LumenPiece?,
    inspectedPieceId: String?,
    activePresetName: String?,
    showModeChips: Boolean,
    animateMotion: Boolean,
    scaleFactor: Float,
    onSelectPiece: (String) -> Unit,
    onSelectNoiseAlgo: (NoiseAlgorithm) -> Unit,
    onSelectDitherAlgo: (DitherAlgorithm) -> Unit,
    onSelectImageFilter: (ImageFilterMode) -> Unit,
    onNoteClick: () -> Unit,
    onQuickActionClick: (String) -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding((14 * scaleFactor).dp)
    ) {
        // When inspecting the Clock piece in Piece Detail (Screen 9), show full selected clock bounding box
        if (inspectedPieceId == "piece_clock") {
            PieceSelectionBoundingBox(
                label = "Clock",
                selected = true,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .springClickable { onSelectPiece("piece_clock") }
            ) {
                LumenTypeDisplay(
                    text = time24Text,
                    typeface = clockPiece?.typeface ?: PieceTypeface.DISPLAY,
                    finish = clockPiece?.typeFinish ?: PieceTypeFinish.PLAIN,
                    dotPitch = clockPiece?.dotPitch ?: 3,
                    sizeSp = 40f * scaleFactor,
                    tintColor = Color(0xFFF5F5F7),
                    motion = clockPiece?.motion ?: PieceMotion.STATIC,
                    animateMotion = animateMotion,
                    modifier = Modifier
                        .width((150 * scaleFactor).dp)
                        .height((48 * scaleFactor).dp)
                )
            }
        } else {
            // Top-right small black time pill ("5:37") matching Screens 2, 4, 5, 6, 12
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .clip(RoundedCornerShape(50))
                    .background(Color(0xD80A0B0D))
                    .border(0.6.dp, Color.White.copy(alpha = 0.2f), RoundedCornerShape(50))
                    .springClickable { onSelectPiece("piece_clock") }
                    .padding(horizontal = (11 * scaleFactor).dp, vertical = (4 * scaleFactor).dp)
            ) {
                Text(
                    text = timeText,
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = (11 * scaleFactor).sp,
                    color = Color.White
                )
            }
        }

        // Left floating stack of interactive algorithm / filter pills + "Remember the sea."
        Column(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(top = if (inspectedPieceId == "piece_clock") (62 * scaleFactor).dp else 0.dp),
            verticalArrangement = Arrangement.spacedBy((4 * scaleFactor).dp)
        ) {
            if (showModeChips) {
                when (config.fillMode) {
                    StyleFillMode.NOISE, StyleFillMode.GRADIENT -> {
                        if (config.fillMode == StyleFillMode.NOISE || activePresetName == null) {
                            NoiseAlgorithm.entries.forEach { algo ->
                                val selected = config.noiseAlgorithm == algo && config.fillMode == StyleFillMode.NOISE
                                CoverFloatingPill(
                                    label = algo.label,
                                    selected = selected,
                                    scaleFactor = scaleFactor,
                                    onClick = { onSelectNoiseAlgo(algo) }
                                )
                            }
                        }
                    }

                    StyleFillMode.DITHER -> {
                        DitherAlgorithm.entries.forEach { algo ->
                            CoverFloatingPill(
                                label = algo.label,
                                selected = config.ditherAlgorithm == algo,
                                scaleFactor = scaleFactor,
                                onClick = { onSelectDitherAlgo(algo) }
                            )
                        }
                    }

                    StyleFillMode.IMAGE -> {
                        ImageFilterMode.entries.forEach { filter ->
                            CoverFloatingPill(
                                label = filter.label,
                                selected = config.imageFilter == filter,
                                scaleFactor = scaleFactor,
                                onClick = { onSelectImageFilter(filter) }
                            )
                        }
                    }

                    else -> {
                        if (activePresetName != null) {
                            CoverFloatingPill(
                                label = activePresetName,
                                selected = true,
                                scaleFactor = scaleFactor,
                                onClick = {}
                            )
                        }
                    }
                }
            } else if (activePresetName != null) {
                CoverFloatingPill(
                    label = activePresetName,
                    selected = true,
                    scaleFactor = scaleFactor,
                    onClick = {}
                )
            }

            Spacer(Modifier.height((4 * scaleFactor).dp))
            CoverFloatingPill(
                label = config.noteText,
                selected = true,
                scaleFactor = scaleFactor,
                onClick = onNoteClick
            )
        }

        // Bottom-left 3 circular quick action slots matching Screens 2, 4, 5, 6, 9, 12
        Row(
            modifier = Modifier.align(Alignment.BottomStart),
            horizontalArrangement = Arrangement.spacedBy((8 * scaleFactor).dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            listOf(
                Triple("cam", FlipGlyph.CAMERA, "Cam"),
                Triple("torch", FlipGlyph.TORCH, "Torch"),
                Triple("note", FlipGlyph.NOTE, "Note")
            ).forEach { (id, glyph, desc) ->
                Box(
                    modifier = Modifier
                        .size((28 * scaleFactor).dp)
                        .clip(CircleShape)
                        .background(Color(0x88101216))
                        .border(0.9.dp, Color.White.copy(alpha = 0.55f), CircleShape)
                        .springClickable { onQuickActionClick(desc) },
                    contentAlignment = Alignment.Center
                ) {
                    GlyphIcon(glyph, size = (12 * scaleFactor).dp, color = Color.White)
                }
            }
        }
    }
}

@Composable
private fun CoverFloatingPill(
    label: String,
    selected: Boolean,
    scaleFactor: Float,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(if (selected) Color(0xFFF5F5F7) else Color(0x66121418))
            .border(
                0.6.dp,
                if (selected) Color.White else Color.White.copy(alpha = 0.22f),
                RoundedCornerShape(50)
            )
            .springClickable(onClick = onClick)
            .padding(horizontal = (10 * scaleFactor).dp, vertical = (4 * scaleFactor).dp)
    ) {
        Text(
            text = label,
            fontFamily = SpaceGroteskFontFamily,
            fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
            fontSize = (9f * scaleFactor).sp,
            color = if (selected) Color(0xFF0A0B0D) else Color.White.copy(alpha = 0.85f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun CoverGlassIconDock(
    scaleFactor: Float,
    compact: Boolean = false,
    onIconClick: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val items = listOf(
        "Me" to TraySymbol.PERSON,
        "Map" to TraySymbol.PIN,
        "Fit" to TraySymbol.PULSE,
        "Tips" to TraySymbol.BULB,
        "Tune" to TraySymbol.MUSIC,
        "Cam" to TraySymbol.CAMERA,
        "Note" to TraySymbol.MENU,
        "Set" to TraySymbol.SUN
    )
    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy((4 * scaleFactor).dp)
    ) {
        items.chunked(4).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy((6 * scaleFactor).dp)
            ) {
                row.forEach { (label, symbol) ->
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(2.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size((if (compact) 20f else 24f * scaleFactor).dp)
                                .clip(CircleShape)
                                .background(Color(0x36FFFFFF))
                                .border(0.6.dp, Color(0x52FFFFFF), CircleShape)
                                .testTag("cover_dock_${label.lowercase()}")
                                .springClickable { onIconClick(label) },
                            contentAlignment = Alignment.Center
                        ) {
                            ThinTrayIcon(
                                symbol = symbol,
                                size = (if (compact) 10f else 12f * scaleFactor).dp,
                                color = Color.White
                            )
                        }
                        if (!compact) {
                            Text(
                                text = label,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = (7 * scaleFactor).sp,
                                color = Color.White.copy(alpha = 0.88f),
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Centered portrait inner-screen preview frame matching Screen 11 ("main pass"):
 * shows "5:37 / THU DEC 3", "WEATHER Rain · 8°", "SLEEP 7h 12m", and minimal 4-dot dock.
 */
@Composable
fun LumenMainPreviewFrame(
    config: SurfaceConfig,
    settings: LumenSettings,
    feeds: FeedContainer,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    val clock by feeds.clockFeed.state.collectAsStateWithLifecycle()
    val weather by feeds.weatherFeed.state.collectAsStateWithLifecycle()
    val telemetry by feeds.telemetryFeed.state.collectAsStateWithLifecycle()

    Box(
        modifier = modifier
            .aspectRatio(0.46f)
            .clip(RoundedCornerShape(24.dp))
            .background(lumen.canvas)
            .border(1.dp, lumen.hairlineStrong, RoundedCornerShape(24.dp))
    ) {
        LumenSurfaceBackdrop(
            config = config,
            monochrome = settings.startMonochrome,
            batterySaver = settings.batterySaver,
            motionLevel = settings.motionLevel,
            motionSpeedPercent = settings.motionSpeedPercent,
            modifier = Modifier.fillMaxSize()
        )

        // Dashed safe border like Screen 11
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawRoundRect(
                color = Color.White.copy(alpha = 0.25f),
                topLeft = Offset(3.dp.toPx(), 3.dp.toPx()),
                size = Size(size.width - 6.dp.toPx(), size.height - 6.dp.toPx()),
                cornerRadius = CornerRadius(20.dp.toPx(), 20.dp.toPx()),
                style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f))
            )
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 14.dp, vertical = 18.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = clock.time12,
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Light,
                    fontSize = 36.sp,
                    color = lumen.inkPrimary
                )
                Text(
                    text = clock.dateMainShort,
                    fontFamily = JetBrainsMonoFontFamily,
                    fontSize = 8.sp,
                    letterSpacing = 1.4.sp,
                    color = lumen.inkSecondary
                )
            }

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "WEATHER",
                        fontFamily = JetBrainsMonoFontFamily,
                        fontSize = 7.5.sp,
                        letterSpacing = 1.1.sp,
                        color = lumen.inkSecondary
                    )
                    Text(
                        text = weather.mainCondition,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 14.sp,
                        color = lumen.inkPrimary
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "SLEEP",
                        fontFamily = JetBrainsMonoFontFamily,
                        fontSize = 7.5.sp,
                        letterSpacing = 1.1.sp,
                        color = lumen.inkSecondary
                    )
                    Text(
                        text = telemetry.sleepDurationLabel,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 14.sp,
                        color = lumen.inkPrimary
                    )
                }
            }

            // Minimal 4-icon bottom dock
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                repeat(4) {
                    Box(
                        modifier = Modifier
                            .size(16.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(alpha = 0.14f))
                            .border(0.6.dp, Color.White.copy(alpha = 0.3f), CircleShape)
                    )
                }
            }
        }
    }
}
