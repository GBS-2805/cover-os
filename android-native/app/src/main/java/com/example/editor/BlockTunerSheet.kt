package com.example.editor

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.blocks.BackdropStyle
import com.example.blocks.BlockConfig
import com.example.blocks.BlockKind
import com.example.blocks.BlockRegistry
import com.example.blocks.BlockView
import com.example.effects.GlassSurface
import com.example.effects.LiquidToggle
import com.example.effects.MagneticButton
import com.example.effects.SloshSlider
import com.example.effects.springClickable
import com.example.feeds.FeedContainer
import com.example.icons.BadgeIcon
import com.example.icons.BadgeShape
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.icons.TraySymbol
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.SpaceGroteskFontFamily
import com.example.theme.SpringKind
import kotlin.math.roundToInt

/**
 * Bencho's signature Block Tuner:
 * Live interactive block pinned at the top, tactile tunable sliders & spring/badge pills below.
 * Supports Flex Mode split across the horizontal hinge!
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun BlockTunerSheet(
    initialConfig: BlockConfig,
    feeds: FeedContainer,
    isFlexMode: Boolean,
    hingeHeightDp: Float = 0f,
    onApply: (BlockConfig) -> Unit,
    onDuplicate: (BlockConfig) -> Unit,
    onDelete: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val look = FlipTheme.look
    var edited by remember(initialConfig.id) { mutableStateOf(initialConfig) }
    val def = remember(edited.kind) { BlockRegistry.definitionFor(edited.kind) }

    val previewSection: @Composable () -> Unit = {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = def.title,
                        fontFamily = SpaceGroteskFontFamily,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 20.sp,
                        color = look.ink
                    )
                    Text(
                        text = "${def.feedName.uppercase()} · ${def.effectsUsed.joinToString(" · ").uppercase()}",
                        style = MaterialTheme.typography.labelSmall,
                        color = look.inkMuted
                    )
                }
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(look.surfaceMuted)
                        .testTag("tuner_close_button")
                        .springClickable(onClick = onDismiss),
                    contentAlignment = Alignment.Center
                ) {
                    GlyphIcon(FlipGlyph.CLOSE_X, size = 18.dp, color = look.ink)
                }
            }

            // Live block card
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(28.dp))
                    .background(look.backdrop.copy(alpha = 0.72f))
                    .border(1.dp, look.hairline, RoundedCornerShape(28.dp))
                    .padding(14.dp),
                contentAlignment = Alignment.Center
            ) {
                BlockView(
                    config = edited,
                    feeds = feeds,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }

    val controlsSection: @Composable () -> Unit = {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            if (def.supportsCustomText) {
                TunerLabel("CUSTOM COPY")
                OutlinedTextField(
                    value = edited.customText,
                    onValueChange = { edited = edited.copy(customText = it) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = edited.kind == BlockKind.REMINDER,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = look.accent,
                        unfocusedBorderColor = look.hairline,
                        focusedTextColor = look.ink,
                        unfocusedTextColor = look.ink
                    )
                )
            }

            // Grid Span
            TunerLabel("GRID SPAN · ${if (edited.colSpan == 2) "FULL WIDTH" else "HALF WIDTH"}")
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                TunerPill(
                    label = "1X HALF",
                    selected = edited.colSpan == 1,
                    onClick = { edited = edited.copy(colSpan = 1) },
                    modifier = Modifier.weight(1f)
                )
                TunerPill(
                    label = "2X FULL",
                    selected = edited.colSpan == 2,
                    onClick = { edited = edited.copy(colSpan = 2) },
                    modifier = Modifier.weight(1f)
                )
            }

            // Corner Radius Slosh Slider
            TunerLabel("CORNER RADIUS · ${edited.cornerRadiusDp.roundToInt()} DP")
            SloshSlider(
                value = edited.cornerRadiusDp,
                onValueChange = { edited = edited.copy(cornerRadiusDp = it) },
                valueRange = 10f..40f,
                accentColor = look.accent,
                trackColor = look.surfaceMuted
            )

            // Goo Amount Slosh Slider
            if (def.supportsGoo) {
                TunerLabel("GOO VISCOSITY · ${(edited.gooAmount * 100).roundToInt()}%")
                SloshSlider(
                    value = edited.gooAmount,
                    onValueChange = { edited = edited.copy(gooAmount = it) },
                    valueRange = 0f..1.25f,
                    accentColor = look.accent,
                    trackColor = look.surfaceMuted
                )
            }

            // Spring Choice
            TunerLabel("SPRING PHYSICS")
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SpringKind.entries.forEach { kind ->
                    TunerPill(
                        label = kind.label,
                        selected = edited.springKind == kind,
                        onClick = { edited = edited.copy(springKind = kind) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            // Accent Token
            TunerLabel("ACCENT TOKEN")
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                val swatches = listOf(
                    0 to Pair("ACCENT", look.accent),
                    1 to Pair("WARM", look.accentSecondary),
                    2 to Pair("DARK", look.surfaceDarkPill),
                    3 to Pair("BENTO", look.bentoPalette.first())
                )
                swatches.forEach { (idx, pair) ->
                    val (lbl, col) = pair
                    val isSelected = edited.accentIndex == idx
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .clip(RoundedCornerShape(18.dp))
                            .background(col)
                            .border(
                                width = if (isSelected) 2.5.dp else 1.dp,
                                color = if (isSelected) look.ink else look.hairline,
                                shape = RoundedCornerShape(18.dp)
                            )
                            .springClickable { edited = edited.copy(accentIndex = idx) },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = lbl,
                            fontFamily = JetBrainsMonoFontFamily,
                            fontSize = 9.sp,
                            color = if (idx == 0 || idx == 1) look.inkOnAccent else look.inkOnDarkPill
                        )
                    }
                }
            }

            // Backdrop Style
            if (def.supportsBackdropStyle) {
                TunerLabel("BACKDROP STYLE")
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    BackdropStyle.entries.forEach { style ->
                        TunerPill(
                            label = style.label.uppercase(),
                            selected = edited.backdropStyle == style,
                            onClick = { edited = edited.copy(backdropStyle = style) }
                        )
                    }
                }
            }

            // Badge Shape Picker (for Icon Tray or Badge customization)
            if (def.supportsBadgeShape) {
                TunerLabel("BADGE STICKER SHAPE")
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    BadgeShape.entries.forEach { shape ->
                        val selected = edited.badgeShape == shape
                        Row(
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .background(if (selected) look.accent else look.surfaceMuted)
                                .springClickable {
                                    edited = edited.copy(
                                        badgeShape = shape,
                                        backdropStyle = BackdropStyle.AURORA
                                    )
                                }
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            BadgeIcon(
                                shape = shape,
                                symbol = TraySymbol.FLOWER,
                                size = 24.dp,
                                badgeColor = if (selected) look.inkOnAccent else look.accent,
                                glyphColor = if (selected) look.accent else look.inkOnAccent
                            )
                            Text(
                                text = shape.label.uppercase(),
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 10.sp,
                                color = if (selected) look.inkOnAccent else look.ink
                            )
                        }
                    }
                }
            }

            // Toggles for data fields
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "SHOW METADATA & SUBLABELS",
                    style = MaterialTheme.typography.labelMedium,
                    color = look.ink
                )
                LiquidToggle(
                    checked = edited.showSecondaryMeta,
                    onCheckedChange = { edited = edited.copy(showSecondaryMeta = it) }
                )
            }

            if (def.supportsMatrixGrid) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "DOT-MATRIX BACKING GRID",
                        style = MaterialTheme.typography.labelMedium,
                        color = look.ink
                    )
                    LiquidToggle(
                        checked = edited.showMatrixGrid,
                        onCheckedChange = { edited = edited.copy(showMatrixGrid = it) }
                    )
                }
            }

            if (edited.kind == BlockKind.DOT_MATRIX_CLOCK) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "24-HOUR FORMAT",
                        style = MaterialTheme.typography.labelMedium,
                        color = look.ink
                    )
                    LiquidToggle(
                        checked = edited.use24HourClock,
                        onCheckedChange = { edited = edited.copy(use24HourClock = it) }
                    )
                }
            }

            HorizontalDivider(color = look.hairline)

            // Action row: Duplicate, Delete, Apply
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(look.surfaceMuted)
                            .springClickable { onDuplicate(edited) },
                        contentAlignment = Alignment.Center
                    ) {
                        GlyphIcon(FlipGlyph.DUPLICATE, size = 18.dp, color = look.ink)
                    }
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(look.statusCritical.copy(alpha = 0.16f))
                            .springClickable { onDelete(edited.id) },
                        contentAlignment = Alignment.Center
                    ) {
                        GlyphIcon(FlipGlyph.TRASH, size = 18.dp, color = look.statusCritical)
                    }
                }

                MagneticButton(
                    onClick = { onApply(edited) },
                    contentDesc = "Apply block tuning",
                    testTagName = "tuner_apply_button",
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(look.accent)
                ) {
                    GlyphIcon(FlipGlyph.CHECK, size = 22.dp, color = look.inkOnAccent)
                }
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(look.backdrop.copy(alpha = 0.94f))
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        if (isFlexMode) {
            // Flex Mode split: Live Block top half above hinge, Tunable Sliders bottom half!
            Column(modifier = Modifier.fillMaxSize()) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(top = 12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    previewSection()
                }
                Spacer(modifier = Modifier.height(hingeHeightDp.coerceAtLeast(16f).dp))
                GlassSurface(
                    modifier = Modifier
                        .weight(1.1f)
                        .fillMaxWidth(),
                    shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp)
                ) {
                    controlsSection()
                }
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(top = 12.dp)
            ) {
                previewSection()
                Spacer(Modifier.height(10.dp))
                GlassSurface(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    shape = RoundedCornerShape(topStart = 34.dp, topEnd = 34.dp)
                ) {
                    controlsSection()
                }
            }
        }
    }
}

@Composable
private fun TunerLabel(text: String) {
    Text(
        text = text,
        fontFamily = JetBrainsMonoFontFamily,
        fontSize = 10.5.sp,
        letterSpacing = 1.3.sp,
        color = FlipTheme.look.inkMuted
    )
}

@Composable
private fun TunerPill(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val look = FlipTheme.look
    Box(
        modifier = modifier
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(if (selected) look.accent else look.surfaceMuted)
            .springClickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            fontFamily = JetBrainsMonoFontFamily,
            fontSize = 10.5.sp,
            color = if (selected) look.inkOnAccent else look.ink
        )
    }
}
