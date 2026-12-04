package com.example.editor

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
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
import com.example.effects.LiquidToggle
import com.example.effects.LumenSurfaceBackdrop
import com.example.effects.SloshSlider
import com.example.effects.Y2kStickerBadge
import com.example.effects.springClickable
import com.example.faces.CoverComposition
import com.example.faces.DataMetricKind
import com.example.faces.DitherAlgorithm
import com.example.faces.DriftSpeed
import com.example.faces.EditorPosture
import com.example.faces.GradientVariant
import com.example.faces.ImageFilterMode
import com.example.faces.ImageFraming
import com.example.faces.LumenLookPreset
import com.example.faces.LumenPiece
import com.example.faces.LumenSettings
import com.example.faces.NoiseAlgorithm
import com.example.faces.PieceCategory
import com.example.faces.PieceMotion
import com.example.faces.PieceTypeFinish
import com.example.faces.PieceTypeface
import com.example.faces.StyleFillMode
import com.example.faces.SurfaceConfig
import com.example.faces.SurfaceTextureMode
import com.example.faces.Y2kStickerKind
import com.example.feeds.FeedContainer
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.screens.PieceDetailTab
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.SpaceGroteskFontFamily
import kotlin.math.roundToInt

/**
 * Screens 2–6 & 11 ("style · gradient / mesh / dither / image / main pass"):
 */
@Composable
fun LumenStyleInspector(
    config: SurfaceConfig,
    posture: EditorPosture,
    selectedGradientStopId: String?,
    onSelectFillMode: (StyleFillMode) -> Unit,
    onSelectGradientVariant: (GradientVariant) -> Unit,
    onSelectStop: (String) -> Unit,
    onMoveStop: (String, Float) -> Unit,
    onCycleStopColor: (String) -> Unit,
    onUpdateAngle: (Float) -> Unit,
    onUpdateGrain: (Int) -> Unit,
    onCycleMeshColor: (Int) -> Unit,
    onAddMeshColor: () -> Unit,
    onUpdateMeshSoftness: (Int) -> Unit,
    onUpdateMeshDrift: (DriftSpeed) -> Unit,
    onToggleMeshBento: () -> Unit,
    onSelectNoiseAlgo: (NoiseAlgorithm) -> Unit,
    onUpdateNoiseScale: (Int) -> Unit,
    onSelectDitherAlgo: (DitherAlgorithm) -> Unit,
    onCycleDitherColor: (Int) -> Unit,
    onAddDitherColor: () -> Unit,
    onUpdateDitherCellSize: (Int) -> Unit,
    onUpdateDitherSpread: (Int) -> Unit,
    onToggleDitherInvert: (Boolean) -> Unit,
    onCycleArtwork: () -> Unit,
    onPickDeviceImage: () -> Unit,
    onSelectImageFilter: (ImageFilterMode) -> Unit,
    onUpdateImageFraming: (ImageFraming) -> Unit,
    onUpdateImageZoom: (Int) -> Unit,
    onUpdateImageDim: (Int) -> Unit,
    onUpdateImageBlur: (Int) -> Unit,
    onSelectTexture: (SurfaceTextureMode) -> Unit,
    onUpdateTextureStrength: (Int) -> Unit,
    onUpdateSolidColor: (Long) -> Unit,
    onUpdateTone: (Int) -> Unit,
    onUpdatePaper: (Int) -> Unit
) {
    val lumen = FlipTheme.lumen

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // Style Sub-tabs row: Solid | Gradient | Mesh | Noise | Dither | Image
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            StyleFillMode.entries.forEach { mode ->
                val selected = config.fillMode == mode
                Box(
                    modifier = Modifier
                        .height(34.dp)
                        .clip(RoundedCornerShape(50))
                        .background(if (selected) lumen.pillActiveBg else lumen.pillInactiveBg)
                        .testTag("style_subtab_${mode.name.lowercase()}")
                        .springClickable { onSelectFillMode(mode) }
                        .padding(horizontal = 12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = mode.label,
                        fontFamily = SpaceGroteskFontFamily,
                        fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                        fontSize = 11.5.sp,
                        color = if (selected) lumen.pillActiveInk else lumen.inkSecondary
                    )
                }
            }
        }

        // Main pass compact controls (Screen 11: Tone / Paper / Grain)
        if (posture == EditorPosture.MAIN && config.fillMode == StyleFillMode.SOLID) {
            LumenLabeledSlider(
                label = "Tone",
                valueText = "${config.tone}",
                value = config.tone / 100f,
                onValueChange = { onUpdateTone((it * 100).roundToInt()) }
            )
            LumenLabeledSlider(
                label = "Paper",
                valueText = "${config.paper}",
                value = config.paper / 100f,
                onValueChange = { onUpdatePaper((it * 100).roundToInt()) }
            )
            LumenLabeledSlider(
                label = "Grain",
                valueText = "${config.grain}",
                value = config.grain / 100f,
                onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
            )
            return@Column
        }

        when (config.fillMode) {
            StyleFillMode.THERMAL -> {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Ramp", fontFamily = SpaceGroteskFontFamily, fontSize = 12.sp, color = lumen.inkSecondary)
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(22.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.verticalGradient(
                                    listOf(
                                        Color(0xFF0B2777),
                                        Color(0xFF2C4898),
                                        Color(0xFF3854A4),
                                        Color(0xFF40BA9D)
                                    )
                                )
                            )
                    )
                }
                LumenLabeledSlider(
                    label = "Grain",
                    valueText = "${config.grain}",
                    value = config.grain / 100f,
                    onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
                )
            }
            StyleFillMode.SOLID -> {
                val solids = listOf(0xFF0A0B0DL, 0xFF16181DL, 0xFF1F1612L, 0xFF0F1B1CL, 0xFF1C1726L, 0xFFEFECE6L)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Tone", fontFamily = SpaceGroteskFontFamily, fontSize = 12.sp, color = lumen.inkSecondary)
                    solids.forEach { argb ->
                        val active = config.solidColorArgb == argb
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .background(Color(argb.toInt()))
                                .border(if (active) 2.dp else 0.75.dp, if (active) lumen.pillActiveBg else lumen.hairline, CircleShape)
                                .springClickable { onUpdateSolidColor(argb) }
                        )
                    }
                }
                LumenLabeledSlider(
                    label = "Grain",
                    valueText = "${config.grain}",
                    value = config.grain / 100f,
                    onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
                )
            }

            StyleFillMode.GRADIENT -> {
                // 4 Gradient style thumbnails (Linear / Radial / Split / HeatMap)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    GradientVariant.entries.forEach { variant ->
                        val active = config.gradientVariant == variant
                        val stops = config.gradientStops.sortedBy { it.position }
                            .map { Color(it.colorArgb.toInt()) }
                            .ifEmpty { listOf(Color(0xFF0E0E10), Color(0xFF2FA98C)) }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .border(
                                    width = if (active) 1.5.dp else 0.75.dp,
                                    color = if (active) lumen.pillActiveBg else lumen.hairline,
                                    shape = RoundedCornerShape(10.dp)
                                )
                                .springClickable { onSelectGradientVariant(variant) }
                        ) {
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                when (variant) {
                                    GradientVariant.LINEAR -> drawRect(Brush.linearGradient(stops))
                                    GradientVariant.RADIAL -> drawRect(Brush.radialGradient(stops.reversed()))
                                    GradientVariant.SPLIT -> drawRect(Brush.horizontalGradient(stops))
                                    GradientVariant.HEATMAP -> drawRect(
                                        Brush.linearGradient(
                                            listOf(
                                                Color(0xFF237BFF),
                                                Color(0xFF28E6C8),
                                                Color(0xFFDFF45B),
                                                Color(0xFFFF6D2E),
                                                Color(0xFFE449B8)
                                            )
                                        )
                                    )
                                }
                            }
                        }
                    }
                }

                // Interactive multi-stop gradient bar
                val activeStopId = selectedGradientStopId ?: config.gradientStops.getOrNull(1)?.id ?: config.gradientStops.firstOrNull()?.id
                InteractiveGradientStopBar(
                    config = config,
                    selectedStopId = activeStopId,
                    onSelectStop = onSelectStop,
                    onMoveStop = onMoveStop,
                    onCycleStopColor = onCycleStopColor
                )

                LumenLabeledSlider(
                    label = "Angle",
                    valueText = "${config.gradientAngle.roundToInt()}°",
                    value = config.gradientAngle / 360f,
                    onValueChange = { onUpdateAngle((it * 360f).roundToInt().toFloat()) }
                )
                LumenLabeledSlider(
                    label = "Grain",
                    valueText = "${config.grain}",
                    value = config.grain / 100f,
                    onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
                )
            }

            StyleFillMode.MESH -> {
                // Palette swatches + '+' + Bento toggle chip
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Palette", fontFamily = SpaceGroteskFontFamily, fontSize = 11.5.sp, color = lumen.inkSecondary)
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(if (config.composition == CoverComposition.MESH_BENTO) lumen.pillActiveBg else lumen.card)
                            .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                            .springClickable(onClick = onToggleMeshBento)
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = if (config.composition == CoverComposition.MESH_BENTO) "Bento On" else "Mesh Only",
                            fontFamily = JetBrainsMonoFontFamily,
                            fontSize = 9.5.sp,
                            color = if (config.composition == CoverComposition.MESH_BENTO) lumen.pillActiveInk else lumen.inkSecondary
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    config.meshPaletteArgb.forEachIndexed { idx, argb ->
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(Color(argb.toInt()))
                                .border(1.dp, lumen.hairlineStrong, CircleShape)
                                .springClickable { onCycleMeshColor(idx) }
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(lumen.card)
                            .border(0.75.dp, lumen.hairlineStrong, CircleShape)
                            .springClickable(onClick = onAddMeshColor),
                        contentAlignment = Alignment.Center
                    ) {
                        GlyphIcon(FlipGlyph.PLUS, size = 12.dp, color = lumen.inkPrimary)
                    }
                }

                LumenLabeledSlider(
                    label = "Softness",
                    valueText = "${config.meshSoftness}",
                    value = config.meshSoftness / 100f,
                    onValueChange = { onUpdateMeshSoftness((it * 100).roundToInt()) }
                )
                LumenLabeledSlider(
                    label = "Grain",
                    valueText = "${config.grain}",
                    value = config.grain / 100f,
                    onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
                )
                LumenLabeledSlider(
                    label = "Drift",
                    valueText = config.meshDrift.label,
                    value = DriftSpeed.entries.indexOf(config.meshDrift) / (DriftSpeed.entries.size - 1f),
                    onValueChange = { frac ->
                        val idx = (frac * (DriftSpeed.entries.size - 1)).roundToInt().coerceIn(0, DriftSpeed.entries.lastIndex)
                        onUpdateMeshDrift(DriftSpeed.entries[idx])
                    }
                )
            }

            StyleFillMode.NOISE -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    NoiseAlgorithm.entries.forEach { algo ->
                        val selected = config.noiseAlgorithm == algo
                        Box(
                            modifier = Modifier
                                .height(34.dp)
                                .clip(RoundedCornerShape(50))
                                .background(if (selected) lumen.pillActiveBg else lumen.card)
                                .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                                .springClickable { onSelectNoiseAlgo(algo) }
                                .padding(horizontal = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = algo.label,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 11.sp,
                                color = if (selected) lumen.pillActiveInk else lumen.inkPrimary
                            )
                        }
                    }
                }
                LumenLabeledSlider(
                    label = "Scale",
                    valueText = "${config.noiseScale}",
                    value = (config.noiseScale - 16) / 84f,
                    onValueChange = { onUpdateNoiseScale((16 + it * 84).roundToInt()) }
                )
                LumenLabeledSlider(
                    label = "Grain",
                    valueText = "${config.grain}",
                    value = config.grain / 100f,
                    onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
                )
            }

            StyleFillMode.DITHER -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    DitherAlgorithm.entries.forEach { algo ->
                        val selected = config.ditherAlgorithm == algo
                        Box(
                            modifier = Modifier
                                .height(32.dp)
                                .clip(RoundedCornerShape(50))
                                .background(if (selected) lumen.pillActiveBg else lumen.card)
                                .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                                .springClickable { onSelectDitherAlgo(algo) }
                                .padding(horizontal = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = algo.label,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 11.sp,
                                color = if (selected) lumen.pillActiveInk else lumen.inkPrimary
                            )
                        }
                    }
                }
                Text("Palette", fontFamily = SpaceGroteskFontFamily, fontSize = 11.5.sp, color = lumen.inkSecondary)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    config.ditherPaletteArgb.forEachIndexed { idx, argb ->
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(Color(argb.toInt()))
                                .border(1.dp, lumen.hairlineStrong, CircleShape)
                                .springClickable { onCycleDitherColor(idx) }
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(lumen.card)
                            .border(0.75.dp, lumen.hairlineStrong, CircleShape)
                            .springClickable(onClick = onAddDitherColor),
                        contentAlignment = Alignment.Center
                    ) {
                        GlyphIcon(FlipGlyph.PLUS, size = 12.dp, color = lumen.inkPrimary)
                    }
                }
                LumenLabeledSlider(
                    label = "Cell size",
                    valueText = "${config.ditherCellSize}",
                    value = (config.ditherCellSize - 1) / 7f,
                    onValueChange = { onUpdateDitherCellSize((1 + it * 7f).roundToInt().coerceIn(1, 8)) }
                )
                LumenLabeledSlider(
                    label = "Density",
                    valueText = "${config.ditherSpread}%",
                    value = config.ditherSpread / 100f,
                    onValueChange = { onUpdateDitherSpread((it * 100).roundToInt()) }
                )
                LumenLabeledSlider(
                    label = "Grain",
                    valueText = "${config.grain}",
                    value = config.grain / 100f,
                    onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Invert", fontFamily = SpaceGroteskFontFamily, fontSize = 13.sp, color = lumen.inkPrimary)
                    LiquidToggle(
                        checked = config.ditherInvert,
                        onCheckedChange = onToggleDitherInvert,
                        contentDesc = "Invert dither palette",
                        testTagName = "dither_invert_toggle",
                        trackWidth = 52.dp,
                        trackHeight = 28.dp,
                        activeColor = lumen.pillActiveBg,
                        trackColor = lumen.cardElevated,
                        inactiveThumbColor = lumen.inkSecondary
                    )
                }
            }

            StyleFillMode.IMAGE -> {
                // Artwork selector row ("The Ninth Wave / Aivazovsky, 1850" + "Change")
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(lumen.card)
                        .border(0.75.dp, lumen.hairline, RoundedCornerShape(14.dp))
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .springClickable(onClick = onCycleArtwork),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .border(0.6.dp, lumen.hairlineStrong, RoundedCornerShape(8.dp))
                        ) {
                            LumenSurfaceBackdrop(
                                config = config.copy(imageDim = 0, imageBlur = 0, grain = 0),
                                monochrome = false,
                                batterySaver = true,
                                motionLevel = "Off",
                                motionSpeedPercent = 100
                            )
                        }
                        Column {
                            Text(
                                text = if (config.customImageUri != null) "Custom Photo" else config.artwork.title,
                                fontFamily = SpaceGroteskFontFamily,
                                fontWeight = FontWeight.Medium,
                                fontSize = 12.5.sp,
                                color = lumen.inkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = if (config.customImageUri != null) "Tap thumb to cycle built-in" else config.artwork.subtitle,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 10.sp,
                                color = lumen.inkSecondary
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .height(36.dp)
                            .clip(RoundedCornerShape(50))
                            .background(lumen.cardElevated)
                            .border(0.6.dp, lumen.hairlineStrong, RoundedCornerShape(50))
                            .testTag("style_image_change_btn")
                            .springClickable(onClick = onPickDeviceImage)
                            .padding(horizontal = 12.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Change",
                            fontFamily = SpaceGroteskFontFamily,
                            fontSize = 11.sp,
                            color = lumen.inkPrimary
                        )
                    }
                }

                // Fill | Fit | Tile selector
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    ImageFraming.entries.forEach { framing ->
                        val active = config.imageFraming == framing
                        Box(
                            modifier = Modifier
                                .height(32.dp)
                                .clip(RoundedCornerShape(50))
                                .background(if (active) lumen.pillActiveBg else lumen.card)
                                .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                                .springClickable { onUpdateImageFraming(framing) }
                                .padding(horizontal = 14.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = framing.label,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 11.sp,
                                color = if (active) lumen.pillActiveInk else lumen.inkSecondary
                            )
                        }
                    }
                }

                // Image FX strip (None | Duotone | Halftone | Dither | Engrave | Chrome | CRT | Grunge)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Effect",
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 11.sp,
                        color = lumen.inkSecondary,
                        modifier = Modifier.padding(end = 4.dp)
                    )
                    ImageFilterMode.entries.forEach { filter ->
                        val active = config.imageFilter == filter
                        Box(
                            modifier = Modifier
                                .height(30.dp)
                                .clip(RoundedCornerShape(50))
                                .background(if (active) lumen.pillActiveBg else lumen.card)
                                .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                                .springClickable { onSelectImageFilter(filter) }
                                .padding(horizontal = 11.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = filter.label,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 10.5.sp,
                                color = if (active) lumen.pillActiveInk else lumen.inkPrimary
                            )
                        }
                    }
                }

                LumenLabeledSlider(
                    label = "Zoom",
                    valueText = "${config.imageZoom}%",
                    value = (config.imageZoom - 60) / 120f,
                    onValueChange = { onUpdateImageZoom((60 + it * 120).roundToInt()) }
                )
                LumenLabeledSlider(
                    label = "Dim",
                    valueText = "${config.imageDim}%",
                    value = config.imageDim / 80f,
                    onValueChange = { onUpdateImageDim((it * 80).roundToInt()) }
                )
                LumenLabeledSlider(
                    label = "Blur",
                    valueText = "${config.imageBlur}",
                    value = config.imageBlur / 24f,
                    onValueChange = { onUpdateImageBlur((it * 24).roundToInt()) }
                )
                LumenLabeledSlider(
                    label = "Grain",
                    valueText = "${config.grain}",
                    value = config.grain / 100f,
                    onValueChange = { onUpdateGrain((it * 100).roundToInt()) }
                )
            }
        }

        // Surface Texture Overlay Pack strip available across all Style fills
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Texture",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 11.sp,
                color = lumen.inkSecondary,
                modifier = Modifier.padding(end = 4.dp)
            )
            SurfaceTextureMode.entries.forEach { tex ->
                val selected = config.surfaceTexture == tex
                Box(
                    modifier = Modifier
                        .height(30.dp)
                        .clip(RoundedCornerShape(50))
                        .background(if (selected) lumen.pillActiveBg else lumen.card)
                        .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                        .testTag("style_texture_${tex.name.lowercase()}")
                        .springClickable { onSelectTexture(tex) }
                        .padding(horizontal = 11.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = tex.label,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 10.5.sp,
                        color = if (selected) lumen.pillActiveInk else lumen.inkPrimary
                    )
                }
            }
        }
        if (config.surfaceTexture != SurfaceTextureMode.NONE) {
            LumenLabeledSlider(
                label = "Tex mix",
                valueText = "${config.textureStrength}%",
                value = config.textureStrength / 100f,
                onValueChange = { onUpdateTextureStrength((it * 100).roundToInt()) }
            )
        }
    }
}

@Composable
private fun InteractiveGradientStopBar(
    config: SurfaceConfig,
    selectedStopId: String?,
    onSelectStop: (String) -> Unit,
    onMoveStop: (String, Float) -> Unit,
    onCycleStopColor: (String) -> Unit
) {
    val lumen = FlipTheme.lumen
    val stops = config.gradientStops.sortedBy { it.position }
    val brushStops = stops.map { it.position.coerceIn(0f, 1f) to Color(it.colorArgb.toInt()) }
        .ifEmpty { listOf(0f to Color.Black, 1f to Color(0xFF2FA98C)) }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(34.dp)
            .pointerInput(stops, selectedStopId) {
                detectTapGestures { offset ->
                    val fx = (offset.x / size.width.toFloat()).coerceIn(0f, 1f)
                    val nearest = stops.minByOrNull { kotlin.math.abs(it.position - fx) }
                    if (nearest != null) {
                        if (nearest.id == selectedStopId) onCycleStopColor(nearest.id)
                        else onSelectStop(nearest.id)
                    }
                }
            }
            .pointerInput(selectedStopId) {
                detectHorizontalDragGestures { change, _ ->
                    change.consume()
                    val fx = (change.position.x / size.width.toFloat()).coerceIn(0f, 1f)
                    val id = selectedStopId ?: return@detectHorizontalDragGestures
                    onMoveStop(id, fx)
                }
            },
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val barH = 6.dp.toPx()
            val top = (size.height - barH) / 2f
            drawRoundRect(
                brush = Brush.horizontalGradient(colorStops = brushStops.toTypedArray()),
                topLeft = Offset(0f, top),
                size = androidx.compose.ui.geometry.Size(size.width, barH),
                cornerRadius = CornerRadius(barH / 2f, barH / 2f)
            )
            stops.forEach { stop ->
                val x = (stop.position.coerceIn(0f, 1f) * size.width)
                val selected = stop.id == selectedStopId
                drawCircle(
                    color = Color(stop.colorArgb.toInt()),
                    radius = if (selected) 7.5.dp.toPx() else 5.5.dp.toPx(),
                    center = Offset(x, size.height / 2f)
                )
                drawCircle(
                    color = if (selected) lumen.pillActiveBg else Color.White.copy(alpha = 0.65f),
                    radius = if (selected) 7.5.dp.toPx() else 5.5.dp.toPx(),
                    center = Offset(x, size.height / 2f),
                    style = Stroke(width = if (selected) 2.dp.toPx() else 1.2.dp.toPx())
                )
            }
        }
    }
}

/**
 * Screen 7 ("data"):
 * 2x3 grid of circular sensor gauge tiles (Battery, Steps, Fold, Timer, Day, Sound) + Full at slider.
 */
@Composable
fun LumenDataInspector(
    config: SurfaceConfig,
    feeds: FeedContainer,
    onSelectMetric: (DataMetricKind) -> Unit,
    onUpdateFullAt: (Int) -> Unit
) {
    val lumen = FlipTheme.lumen
    val battery by feeds.batteryFeed.state.collectAsStateWithLifecycle()
    val steps by feeds.stepsFeed.state.collectAsStateWithLifecycle()
    val telemetry by feeds.telemetryFeed.state.collectAsStateWithLifecycle()

    val tiles = listOf(
        Triple(DataMetricKind.BATTERY, "${battery.percent}%", battery.percent / 100f),
        Triple(DataMetricKind.STEPS, "%.1fk".format(steps.todaySteps / 1000f), steps.todaySteps / steps.dailyGoal.toFloat()),
        Triple(DataMetricKind.FOLD, "${telemetry.foldAngleDeg}°", telemetry.foldAngleDeg / 180f),
        Triple(DataMetricKind.TIMER, "%d:%02d".format(telemetry.timerSecondsLeft / 60, telemetry.timerSecondsLeft % 60), telemetry.timerSecondsLeft / 300f),
        Triple(DataMetricKind.DAY, "${telemetry.dayElapsedPercent}%", telemetry.dayElapsedPercent / 100f),
        Triple(DataMetricKind.SOUND, "${telemetry.soundDb}dB", telemetry.soundDb / 90f)
    )

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        tiles.chunked(3).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                row.forEach { (metric, readout, fraction) ->
                    val selected = config.selectedMetric == metric
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (selected) lumen.cardElevated else lumen.card)
                            .border(
                                width = if (selected) 1.2.dp else 0.7.dp,
                                color = if (selected) lumen.pillActiveBg else lumen.hairline,
                                shape = RoundedCornerShape(14.dp)
                            )
                            .testTag("data_tile_${metric.name.lowercase()}")
                            .springClickable { onSelectMetric(metric) }
                            .padding(vertical = 10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(modifier = Modifier.size(46.dp), contentAlignment = Alignment.Center) {
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                val sw = 5.5.dp.toPx()
                                drawCircle(
                                    color = Color.White.copy(alpha = 0.14f),
                                    style = Stroke(width = sw)
                                )
                                drawArc(
                                    color = if (selected) lumen.pillActiveBg else Color.White.copy(alpha = 0.72f),
                                    startAngle = -90f,
                                    sweepAngle = (360f * fraction.coerceIn(0.05f, 1f)),
                                    useCenter = false,
                                    style = Stroke(width = sw, cap = StrokeCap.Round)
                                )
                            }
                            Text(
                                text = readout,
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 9.5.sp,
                                color = lumen.inkPrimary
                            )
                        }
                        Text(
                            text = metric.label,
                            fontFamily = SpaceGroteskFontFamily,
                            fontSize = 11.5.sp,
                            color = if (selected) lumen.inkPrimary else lumen.inkSecondary
                        )
                    }
                }
            }
        }

        LumenLabeledSlider(
            label = "Full at",
            valueText = "${config.fullAtPercent}%",
            value = (config.fullAtPercent - 20) / 80f,
            onValueChange = { onUpdateFullAt((20 + it * 80).roundToInt()) }
        )
    }
}

/**
 * Screen 8 ("pieces"):
 * Category sub-tabs (Text|Rings|Media|Dock|Shape), 2x3 piece cards, Size slider, Motion pills.
 */
@Composable
fun LumenPiecesInspector(
    config: SurfaceConfig,
    activeCategory: PieceCategory,
    onSelectCategory: (PieceCategory) -> Unit,
    onSelectPiece: (String) -> Unit,
    onAddPiece: () -> Unit,
    onSelectSticker: (Y2kStickerKind) -> Unit,
    onUpdateAllSize: (Int) -> Unit,
    onUpdateAllMotion: (PieceMotion) -> Unit
) {
    val lumen = FlipTheme.lumen
    val piecesToShow = config.pieces.take(5)
    val clockPiece = config.pieces.firstOrNull()
    val sizePercent = clockPiece?.sizePercent ?: 62
    val currentMotion = clockPiece?.motion ?: PieceMotion.PULSE

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            PieceCategory.entries.forEach { cat ->
                val selected = activeCategory == cat
                Box(
                    modifier = Modifier
                        .height(32.dp)
                        .clip(RoundedCornerShape(50))
                        .background(if (selected) lumen.pillActiveBg else lumen.pillInactiveBg)
                        .springClickable { onSelectCategory(cat) }
                        .padding(horizontal = 12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = cat.label,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 11.sp,
                        color = if (selected) lumen.pillActiveInk else lumen.inkSecondary
                    )
                }
            }
        }

        // 2x3 Grid: Clock, Date, Greeting, Battery, Steps, + Add piece
        val cards = piecesToShow.map<LumenPiece, Pair<LumenPiece?, String>> { it to it.name } + (null to "Add piece")
        cards.chunked(3).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                row.forEach { (piece, label) ->
                    val highlighted = piece?.id == "piece_clock"
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .height(68.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (highlighted) lumen.cardElevated else lumen.card)
                            .border(
                                width = if (highlighted) 1.2.dp else 0.7.dp,
                                color = if (highlighted) lumen.pillActiveBg else lumen.hairline,
                                shape = RoundedCornerShape(14.dp)
                            )
                            .springClickable {
                                if (piece != null) onSelectPiece(piece.id) else onAddPiece()
                            },
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        val glyph = when (piece?.id) {
                            "piece_clock" -> FlipGlyph.CLOCK
                            "piece_date" -> FlipGlyph.NOTE
                            "piece_greeting" -> FlipGlyph.EDIT
                            "piece_battery" -> FlipGlyph.SLIDERS
                            "piece_steps" -> FlipGlyph.PATTERNS
                            else -> FlipGlyph.PLUS
                        }
                        GlyphIcon(glyph, size = 16.dp, color = lumen.inkPrimary)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = label,
                            fontFamily = SpaceGroteskFontFamily,
                            fontSize = 11.sp,
                            color = lumen.inkPrimary,
                            maxLines = 1
                        )
                    }
                }
            }
        }

        LumenLabeledSlider(
            label = "Size",
            valueText = "$sizePercent%",
            value = (sizePercent - 40) / 100f,
            onValueChange = { onUpdateAllSize((40 + it * 100).roundToInt()) }
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Sticker",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 11.5.sp,
                color = lumen.inkSecondary,
                modifier = Modifier.padding(end = 4.dp)
            )
            Y2kStickerKind.entries.forEach { sticker ->
                val selected = config.stickerKind == sticker
                Row(
                    modifier = Modifier
                        .height(30.dp)
                        .clip(RoundedCornerShape(50))
                        .background(if (selected) lumen.pillActiveBg else lumen.card)
                        .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                        .springClickable { onSelectSticker(sticker) }
                        .padding(horizontal = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (sticker != Y2kStickerKind.NONE) {
                        Y2kStickerBadge(
                            kind = sticker,
                            tint = if (selected) lumen.pillActiveInk else lumen.inkPrimary,
                            accentTint = lumen.accentCyan,
                            size = 14.dp
                        )
                    }
                    Text(
                        text = sticker.label,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 10.5.sp,
                        color = if (selected) lumen.pillActiveInk else lumen.inkSecondary
                    )
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Motion",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 11.5.sp,
                color = lumen.inkSecondary,
                modifier = Modifier.padding(end = 4.dp)
            )
            PieceMotion.entries.forEach { motion ->
                val selected = currentMotion == motion
                Box(
                    modifier = Modifier
                        .height(30.dp)
                        .clip(RoundedCornerShape(50))
                        .background(if (selected) lumen.pillActiveBg else lumen.card)
                        .springClickable { onUpdateAllMotion(motion) }
                        .padding(horizontal = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = motion.label,
                        fontFamily = SpaceGroteskFontFamily,
                        fontSize = 10.5.sp,
                        color = if (selected) lumen.pillActiveInk else lumen.inkSecondary
                    )
                }
            }
        }
    }
}

/**
 * Screens 9 & 10 ("piece · type" and "piece · edit"):
 * Focused sub-inspector for a single selected piece.
 */
@Composable
fun LumenPieceDetailInspector(
    piece: LumenPiece,
    detailTab: PieceDetailTab,
    onSelectDetailTab: (PieceDetailTab) -> Unit,
    onBack: () -> Unit,
    onUpdatePiece: ((LumenPiece) -> LumenPiece) -> Unit
) {
    val lumen = FlipTheme.lumen
    val isMetricPiece = piece.category == PieceCategory.RINGS || piece.metricKind != null
    val middleLabel = if (isMetricPiece) "Data" else "Type"

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // Header row: "<Clock> piece" + Back pill
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = piece.name,
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = 14.sp,
                    color = lumen.inkPrimary
                )
                Text(
                    text = "piece",
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 12.sp,
                    color = lumen.inkMuted
                )
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(lumen.card)
                    .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                    .testTag("piece_detail_back_btn")
                    .springClickable(onClick = onBack)
                    .padding(horizontal = 12.dp, vertical = 5.dp)
            ) {
                Text("All pieces", fontFamily = SpaceGroteskFontFamily, fontSize = 11.sp, color = lumen.inkPrimary)
            }
        }

        // Fill | Type/Data | Motion bar
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            listOf(
                PieceDetailTab.FILL to "Fill",
                PieceDetailTab.MIDDLE to middleLabel,
                PieceDetailTab.MOTION to "Motion"
            ).forEach { (tab, title) ->
                val selected = detailTab == tab
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(34.dp)
                        .clip(RoundedCornerShape(50))
                        .background(if (selected) lumen.pillActiveBg else lumen.card)
                        .springClickable { onSelectDetailTab(tab) },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = title,
                        fontFamily = SpaceGroteskFontFamily,
                        fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                        fontSize = 11.5.sp,
                        color = if (selected) lumen.pillActiveInk else lumen.inkSecondary
                    )
                }
            }
        }

        when (detailTab) {
            PieceDetailTab.FILL -> {
                val tints = listOf(0xFFF5F5F7L, 0xFFB6E83AL, 0xFF39D2E6L, 0xFFC9A2E8L, 0xFFD8F34EL)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Tint", fontFamily = SpaceGroteskFontFamily, fontSize = 12.sp, color = lumen.inkSecondary)
                    tints.forEach { argb ->
                        val active = piece.fillColorArgb == argb
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(Color(argb.toInt()))
                                .border(if (active) 2.dp else 0.75.dp, if (active) lumen.pillActiveBg else lumen.hairline, CircleShape)
                                .springClickable { onUpdatePiece { it.copy(fillColorArgb = argb) } }
                        )
                    }
                }
                LumenLabeledSlider(
                    label = "Opacity",
                    valueText = "${(piece.fillOpacity * 100).roundToInt()}%",
                    value = piece.fillOpacity,
                    onValueChange = { f -> onUpdatePiece { it.copy(fillOpacity = f.coerceIn(0.25f, 1f)) } }
                )
            }

            PieceDetailTab.MIDDLE -> {
                if (!isMetricPiece) {
                    // Scrollable Typeface pills (System, Mono, Display, Serif, Cyber, Syne, Grunge)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        PieceTypeface.entries.forEach { tf ->
                            val selected = piece.typeface == tf
                            Box(
                                modifier = Modifier
                                    .height(32.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(if (selected) lumen.pillActiveBg else lumen.card)
                                    .springClickable { onUpdatePiece { it.copy(typeface = tf) } }
                                    .padding(horizontal = 12.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = tf.label,
                                    fontFamily = SpaceGroteskFontFamily,
                                    fontSize = 10.5.sp,
                                    color = if (selected) lumen.pillActiveInk else lumen.inkSecondary,
                                    maxLines = 1
                                )
                            }
                        }
                    }

                    // 8 live 04 finish tiles (Plain, Halftone, HaloRing, Chrome, Grunge, Acid, Scanline, Outline)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        PieceTypeFinish.entries.forEach { finish ->
                            val selected = piece.typeFinish == finish
                            Column(
                                modifier = Modifier
                                    .width(72.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (selected) lumen.cardElevated else lumen.card)
                                    .border(
                                        width = if (selected) 1.3.dp else 0.7.dp,
                                        color = if (selected) lumen.pillActiveBg else lumen.hairline,
                                        shape = RoundedCornerShape(12.dp)
                                    )
                                    .testTag("type_finish_${finish.name.lowercase()}")
                                    .springClickable { onUpdatePiece { it.copy(typeFinish = finish) } }
                                    .padding(vertical = 8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                LumenTypeDisplay(
                                    text = "04",
                                    typeface = piece.typeface,
                                    finish = finish,
                                    dotPitch = piece.dotPitch,
                                    sizeSp = 22f,
                                    tintColor = lumen.inkPrimary,
                                    animateMotion = false,
                                    modifier = Modifier
                                        .width(42.dp)
                                        .height(28.dp)
                                )
                                Text(
                                    text = finish.label,
                                    fontFamily = SpaceGroteskFontFamily,
                                    fontSize = 10.sp,
                                    color = if (selected) lumen.inkPrimary else lumen.inkSecondary,
                                    maxLines = 1
                                )
                            }
                        }
                    }

                    LumenLabeledSlider(
                        label = "Size",
                        valueText = "${piece.sizePercent}%",
                        value = (piece.sizePercent - 60) / 80f,
                        onValueChange = { f -> onUpdatePiece { it.copy(sizePercent = (60 + f * 80).roundToInt()) } }
                    )
                    LumenLabeledSlider(
                        label = "Dot pitch",
                        valueText = "${piece.dotPitch}",
                        value = (piece.dotPitch - 1) / 7f,
                        onValueChange = { f -> onUpdatePiece { it.copy(dotPitch = (1 + f * 7).roundToInt().coerceIn(1, 8)) } }
                    )
                } else {
                    // Screen 10 ("piece · edit"): Live / Show value / Label switches, Size, Ring width - +, bound row
                    PieceToggleRow("Live", piece.live) { v -> onUpdatePiece { it.copy(live = v) } }
                    PieceToggleRow("Show value", piece.showValue) { v -> onUpdatePiece { it.copy(showValue = v) } }
                    PieceToggleRow("Label", piece.showLabel) { v -> onUpdatePiece { it.copy(showLabel = v) } }

                    LumenLabeledSlider(
                        label = "Size",
                        valueText = "${piece.sizePercent}%",
                        value = (piece.sizePercent - 50) / 90f,
                        onValueChange = { f -> onUpdatePiece { it.copy(sizePercent = (50 + f * 90).roundToInt()) } }
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Ring width", fontFamily = SpaceGroteskFontFamily, fontSize = 12.5.sp, color = lumen.inkSecondary)
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${piece.ringWidth}",
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 12.sp,
                                color = lumen.inkPrimary
                            )
                            StepperCircleButton("-") {
                                onUpdatePiece { it.copy(ringWidth = (it.ringWidth - 2).coerceAtLeast(4)) }
                            }
                            StepperCircleButton("+") {
                                onUpdatePiece { it.copy(ringWidth = (it.ringWidth + 2).coerceAtMost(28)) }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(lumen.card)
                            .border(0.6.dp, lumen.hairline, RoundedCornerShape(10.dp))
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF4BE29A))
                            )
                            Text(
                                text = piece.boundFeedLabel,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 11.5.sp,
                                color = lumen.inkSecondary
                            )
                        }
                        GlyphIcon(FlipGlyph.FORWARD_ARROW, size = 12.dp, color = lumen.inkMuted)
                    }
                }
            }

            PieceDetailTab.MOTION -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    PieceMotion.entries.forEach { motion ->
                        val selected = piece.motion == motion
                        Box(
                            modifier = Modifier
                                .height(34.dp)
                                .clip(RoundedCornerShape(50))
                                .background(if (selected) lumen.pillActiveBg else lumen.card)
                                .springClickable { onUpdatePiece { it.copy(motion = motion) } }
                                .padding(horizontal = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = motion.label,
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 11.5.sp,
                                color = if (selected) lumen.pillActiveInk else lumen.inkSecondary
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Screen 12 ("looks"):
 * Saved Looks visual gallery ("Ninth Wave", "Static bloom", "Gridrain", "Paper fold", "Heat map", "+ New look").
 */
@Composable
fun LumenLooksInspector(
    presets: List<LumenLookPreset>,
    activePresetId: String,
    settings: LumenSettings,
    onSelectPreset: (LumenLookPreset) -> Unit,
    onSaveCurrentClick: () -> Unit
) {
    val lumen = FlipTheme.lumen

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Looks",
                fontFamily = SpaceGroteskFontFamily,
                fontWeight = FontWeight.Medium,
                fontSize = 14.sp,
                color = lumen.inkPrimary
            )
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(lumen.card)
                    .border(0.6.dp, lumen.hairlineStrong, RoundedCornerShape(50))
                    .testTag("looks_save_current_btn")
                    .springClickable(onClick = onSaveCurrentClick)
                    .padding(horizontal = 12.dp, vertical = 5.dp)
            ) {
                Text("Save current", fontFamily = SpaceGroteskFontFamily, fontSize = 11.sp, color = lumen.inkPrimary)
            }
        }

        val items = presets.map<LumenLookPreset, LumenLookPreset?> { it } + listOf(null)
        items.chunked(3).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                row.forEach { preset ->
                    if (preset != null) {
                        val selected = preset.id == activePresetId
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .testTag("look_card_${preset.id}")
                                .springClickable { onSelectPreset(preset) },
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(58.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .border(
                                        width = if (selected) 1.5.dp else 0.7.dp,
                                        color = if (selected) lumen.pillActiveBg else lumen.hairline,
                                        shape = RoundedCornerShape(10.dp)
                                    )
                            ) {
                                LumenSurfaceBackdrop(
                                    config = preset.coverConfig.copy(grain = 0),
                                    monochrome = settings.startMonochrome,
                                    batterySaver = true,
                                    motionLevel = "Off",
                                    motionSpeedPercent = 100
                                )
                            }
                            Text(
                                text = preset.name,
                                fontFamily = SpaceGroteskFontFamily,
                                fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                                fontSize = 11.sp,
                                color = lumen.inkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = preset.subtitleTag,
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 8.5.sp,
                                color = lumen.inkMuted,
                                maxLines = 1
                            )
                        }
                    } else {
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .springClickable(onClick = onSaveCurrentClick),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(58.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(lumen.card)
                                    .border(0.75.dp, lumen.hairline, RoundedCornerShape(10.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                GlyphIcon(FlipGlyph.PLUS, size = 16.dp, color = lumen.inkSecondary)
                            }
                            Text(
                                text = "New look",
                                fontFamily = SpaceGroteskFontFamily,
                                fontSize = 11.sp,
                                color = lumen.inkSecondary
                            )
                            Text(
                                text = "snapshot",
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 8.5.sp,
                                color = lumen.inkMuted
                            )
                        }
                    }
                }
            }
        }

        val lockStr = if (settings.lockComposition) "composition locked" else "composition unlocked"
        val rotStr = "auto-rotate ${settings.autoRotateLooks.lowercase()}"
        Text(
            text = "${settings.shuffleScope.lowercase()} shuffle · $lockStr · $rotStr",
            fontFamily = JetBrainsMonoFontFamily,
            fontSize = 9.sp,
            color = lumen.inkMuted
        )
    }
}

@Composable
private fun LumenLabeledSlider(
    label: String,
    valueText: String,
    value: Float,
    onValueChange: (Float) -> Unit
) {
    val lumen = FlipTheme.lumen
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text(
            text = label,
            fontFamily = SpaceGroteskFontFamily,
            fontSize = 11.5.sp,
            color = lumen.inkSecondary,
            modifier = Modifier.width(62.dp)
        )
        SloshSlider(
            value = value.coerceIn(0f, 1f),
            onValueChange = onValueChange,
            accentColor = lumen.sliderFill,
            trackColor = lumen.sliderTrack,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = valueText,
            fontFamily = JetBrainsMonoFontFamily,
            fontSize = 10.5.sp,
            color = lumen.inkSecondary,
            modifier = Modifier.width(42.dp)
        )
    }
}

@Composable
private fun PieceToggleRow(
    label: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    val lumen = FlipTheme.lumen
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, fontFamily = SpaceGroteskFontFamily, fontSize = 13.sp, color = lumen.inkPrimary)
        LiquidToggle(
            checked = checked,
            onCheckedChange = onCheckedChange,
            contentDesc = label,
            trackWidth = 48.dp,
            trackHeight = 26.dp,
            activeColor = lumen.pillActiveBg,
            trackColor = lumen.cardElevated,
            inactiveThumbColor = lumen.inkSecondary
        )
    }
}

@Composable
private fun StepperCircleButton(
    symbol: String,
    onClick: () -> Unit
) {
    val lumen = FlipTheme.lumen
    Box(
        modifier = Modifier
            .size(30.dp)
            .clip(CircleShape)
            .background(lumen.card)
            .border(0.75.dp, lumen.hairlineStrong, CircleShape)
            .springClickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = symbol,
            fontFamily = JetBrainsMonoFontFamily,
            fontSize = 14.sp,
            color = lumen.inkPrimary
        )
    }
}
