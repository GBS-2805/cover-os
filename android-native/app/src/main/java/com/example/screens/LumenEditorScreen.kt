package com.example.screens

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.editor.LumenCoverPreviewFrame
import com.example.editor.LumenDataInspector
import com.example.editor.LumenLooksInspector
import com.example.editor.LumenMainPreviewFrame
import com.example.editor.LumenPieceDetailInspector
import com.example.editor.LumenPiecesInspector
import com.example.editor.LumenStyleInspector
import com.example.effects.springClickable
import com.example.faces.CoverComposition
import com.example.faces.EditorPosture
import com.example.faces.EditorPrimaryTab
import com.example.faces.StyleFillMode
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.MotionTokens
import com.example.theme.SpaceGroteskFontFamily

/**
 * Unified 11-screen Lumen Editor (Screens 2–12):
 * - Top bar: `< Lumen` · `[ Cover | Main ]` · `▶ Play` + quick `Settings`
 * - Top half: Live hardware-framed preview (`Cover` with Z Flip 7 bottom-right L-notch or `Main` portrait frame)
 * - Flex Mode: Splits cleanly at the hinge (preview stage above hinge, inspector + footer below)
 * - Bottom half: `Style | Data | Pieces | Looks` inspector (or focused `<Name> piece` detail)
 * - Persistent footer bar: `Shuffle` · `Undo` · `Redo` · `Done`
 */
@Composable
fun LumenEditorScreen(
    state: LumenUiState,
    viewModel: LauncherViewModel,
    isFlexMode: Boolean,
    hingeHeightDp: Float,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    val navBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    val activeConfig = state.activeSurfaceConfig
    val inspectedPiece = state.inspectedPiece
    val activePresetName = state.presets.find { it.id == state.activePresetId }?.name

    var showSavePresetDialog by remember { mutableStateOf(false) }

    // Zero-permission Android Photo Picker for Style > Image > Change
    val photoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            viewModel.setCustomImageUri(uri.toString())
        }
    }

    BackHandler(enabled = inspectedPiece != null) {
        viewModel.closePieceInspector()
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(lumen.canvas)
            .padding(bottom = navBottom),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 580.dp)
                .fillMaxSize()
        ) {
            // 1. Editor Top Navigation Bar (< Lumen · Cover | Main · ▶ Play)
            EditorTopChromeBar(
                posture = state.editorPosture,
                onBackHome = { viewModel.navigateTo(AppDestination.HOME) },
                onSelectPosture = viewModel::setEditorPosture,
                onPlay = { viewModel.navigateTo(AppDestination.COVER_PLAY) },
                onSettings = { viewModel.navigateTo(AppDestination.SETTINGS) }
            )

            // 2. Live Preview Stage (Cover Z Flip 7 Frame OR Main Portrait Frame)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(if (isFlexMode) 1f else 0.98f)
                    .padding(horizontal = 24.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center
            ) {
                AnimatedContent(
                    targetState = state.editorPosture,
                    transitionSpec = { fadeIn(MotionTokens.snappy()) togetherWith fadeOut(MotionTokens.snappy()) },
                    label = "editorPreviewPosture"
                ) { posture ->
                    if (posture == EditorPosture.COVER) {
                        LumenCoverPreviewFrame(
                            config = activeConfig,
                            settings = state.settings,
                            feeds = viewModel.feeds,
                            inspectedPieceId = state.inspectedPieceId,
                            activePresetName = activePresetName,
                            showEditorBezel = true,
                            showModeChipsOnMinimal = state.editorTab == EditorPrimaryTab.STYLE ||
                                state.editorTab == EditorPrimaryTab.LOOKS ||
                                inspectedPiece != null,
                            onSelectPiece = { id ->
                                viewModel.setEditorTab(EditorPrimaryTab.PIECES)
                                viewModel.openPieceInspector(id)
                            },
                            onSelectNoiseAlgo = { algo ->
                                viewModel.updateActiveSurface {
                                    it.copy(fillMode = StyleFillMode.NOISE, noiseAlgorithm = algo)
                                }
                            },
                            onSelectDitherAlgo = { algo ->
                                viewModel.updateActiveSurface {
                                    it.copy(fillMode = StyleFillMode.DITHER, ditherAlgorithm = algo)
                                }
                            },
                            onSelectImageFilter = { filter ->
                                viewModel.updateActiveSurface {
                                    it.copy(fillMode = StyleFillMode.IMAGE, imageFilter = filter)
                                }
                            },
                            onNoteClick = { viewModel.setShowNotesDialog(true) },
                            onQuickActionClick = { act -> viewModel.showFeedback("$act trigger ready") },
                            modifier = Modifier.widthIn(max = 286.dp)
                        )
                    } else {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            LumenMainPreviewFrame(
                                config = activeConfig,
                                settings = state.settings,
                                feeds = viewModel.feeds,
                                modifier = Modifier
                                    .weight(1f, fill = false)
                                    .height(212.dp)
                            )
                            Text(
                                text = if (state.settings.inheritToMain) {
                                    "editing the inner screen · inheriting Cover style"
                                } else {
                                    "editing the inner screen · values stay separate"
                                },
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 9.5.sp,
                                color = lumen.inkMuted
                            )
                        }
                    }
                }
            }

            if (isFlexMode) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(hingeHeightDp.coerceAtLeast(20f).dp),
                    contentAlignment = Alignment.Center
                ) {
                    HorizontalDivider(thickness = 0.75.dp, color = lumen.hairlineStrong)
                }
            } else {
                HorizontalDivider(thickness = 0.5.dp, color = lumen.hairline)
            }

            // 3. Bottom Inspector Deck (Style | Data | Pieces | Looks OR Piece Detail)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(if (isFlexMode) 1f else 1.05f)
                    .background(lumen.panel)
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (inspectedPiece == null) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        EditorPrimaryTab.entries.forEach { tab ->
                            val selected = state.editorTab == tab
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(34.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(if (selected) lumen.pillActiveBg else lumen.card)
                                    .testTag("editor_tab_${tab.name.lowercase()}")
                                    .springClickable {
                                        viewModel.setEditorTab(tab)
                                        if (state.editorPosture == EditorPosture.COVER && !state.settings.lockComposition) {
                                            when (tab) {
                                                EditorPrimaryTab.DATA,
                                                EditorPrimaryTab.PIECES -> {
                                                    if (activeConfig.composition == CoverComposition.MINIMAL_PILLS) {
                                                        viewModel.updateActiveSurface(recordUndo = false) {
                                                            it.copy(composition = CoverComposition.GALLERY)
                                                        }
                                                    }
                                                }
                                                else -> {}
                                            }
                                        }
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = tab.label,
                                    fontFamily = SpaceGroteskFontFamily,
                                    fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                                    fontSize = 12.sp,
                                    color = if (selected) lumen.pillActiveInk else lumen.inkSecondary
                                )
                            }
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                ) {
                    if (inspectedPiece != null) {
                        LumenPieceDetailInspector(
                            piece = inspectedPiece,
                            detailTab = state.pieceDetailTab,
                            onSelectDetailTab = viewModel::setPieceDetailTab,
                            onBack = viewModel::closePieceInspector,
                            onUpdatePiece = viewModel::updateInspectedPiece
                        )
                    } else {
                        when (state.editorTab) {
                            EditorPrimaryTab.STYLE -> {
                                LumenStyleInspector(
                                    config = activeConfig,
                                    posture = state.editorPosture,
                                    selectedGradientStopId = state.selectedGradientStopId,
                                    onSelectFillMode = { mode ->
                                        viewModel.updateActiveSurface { s ->
                                            val nextComp = if (state.editorPosture == EditorPosture.COVER && !state.settings.lockComposition) {
                                                when (mode) {
                                                    StyleFillMode.MESH -> CoverComposition.MESH_BENTO
                                                    StyleFillMode.GRADIENT,
                                                    StyleFillMode.NOISE,
                                                    StyleFillMode.DITHER,
                                                    StyleFillMode.IMAGE, StyleFillMode.THERMAL -> CoverComposition.MINIMAL_PILLS
                                                    StyleFillMode.SOLID -> s.composition
                                                }
                                            } else s.composition
                                            s.copy(fillMode = mode, composition = nextComp)
                                        }
                                    },
                                    onSelectGradientVariant = { v ->
                                        viewModel.updateActiveSurface { it.copy(gradientVariant = v) }
                                    },
                                    onSelectStop = viewModel::selectGradientStop,
                                    onMoveStop = { id, pos ->
                                        viewModel.updateActiveSurface(recordUndo = false) { s ->
                                            s.copy(
                                                gradientStops = s.gradientStops.map { st ->
                                                    if (st.id == id) st.copy(position = pos) else st
                                                }
                                            )
                                        }
                                    },
                                    onCycleStopColor = viewModel::cycleGradientStopColor,
                                    onUpdateAngle = { deg ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(gradientAngle = deg) }
                                    },
                                    onUpdateGrain = { g ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(grain = g) }
                                    },
                                    onCycleMeshColor = viewModel::cycleMeshColorAt,
                                    onAddMeshColor = viewModel::addMeshPaletteColor,
                                    onUpdateMeshSoftness = { soft ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(meshSoftness = soft) }
                                    },
                                    onUpdateMeshDrift = { drift ->
                                        viewModel.updateActiveSurface { it.copy(meshDrift = drift) }
                                    },
                                    onToggleMeshBento = {
                                        viewModel.updateActiveSurface { s ->
                                            val next = if (s.composition == CoverComposition.MESH_BENTO) {
                                                CoverComposition.MINIMAL_PILLS
                                            } else CoverComposition.MESH_BENTO
                                            s.copy(composition = next)
                                        }
                                    },
                                    onSelectNoiseAlgo = { algo ->
                                        viewModel.updateActiveSurface { it.copy(noiseAlgorithm = algo) }
                                    },
                                    onUpdateNoiseScale = { scale ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(noiseScale = scale) }
                                    },
                                    onSelectDitherAlgo = { algo ->
                                        viewModel.updateActiveSurface { it.copy(ditherAlgorithm = algo) }
                                    },
                                    onCycleDitherColor = viewModel::cycleDitherColorAt,
                                    onAddDitherColor = viewModel::addDitherPaletteColor,
                                    onUpdateDitherCellSize = { cell ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(ditherCellSize = cell) }
                                    },
                                    onUpdateDitherSpread = { sp ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(ditherSpread = sp) }
                                    },
                                    onToggleDitherInvert = { inv ->
                                        viewModel.updateActiveSurface { it.copy(ditherInvert = inv) }
                                    },
                                    onCycleArtwork = viewModel::cycleArtwork,
                                    onPickDeviceImage = {
                                        photoPicker.launch(
                                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                        )
                                    },
                                    onSelectImageFilter = { filter ->
                                        viewModel.updateActiveSurface { it.copy(imageFilter = filter) }
                                    },
                                    onUpdateImageFraming = { fr ->
                                        viewModel.updateActiveSurface { it.copy(imageFraming = fr) }
                                    },
                                    onUpdateImageZoom = { z ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(imageZoom = z) }
                                    },
                                    onUpdateImageDim = { d ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(imageDim = d) }
                                    },
                                    onUpdateImageBlur = { b ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(imageBlur = b) }
                                    },
                                    onSelectTexture = { tex ->
                                        viewModel.updateActiveSurface { it.copy(surfaceTexture = tex) }
                                    },
                                    onUpdateTextureStrength = { str ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(textureStrength = str) }
                                    },
                                    onUpdateSolidColor = { col ->
                                        viewModel.updateActiveSurface { it.copy(solidColorArgb = col) }
                                    },
                                    onUpdateTone = { t ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(tone = t) }
                                    },
                                    onUpdatePaper = { p ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(paper = p) }
                                    }
                                )
                            }

                            EditorPrimaryTab.DATA -> {
                                LumenDataInspector(
                                    config = activeConfig,
                                    feeds = viewModel.feeds,
                                    onSelectMetric = viewModel::selectDataMetric,
                                    onUpdateFullAt = { pct ->
                                        viewModel.updateActiveSurface(recordUndo = false) { it.copy(fullAtPercent = pct) }
                                    }
                                )
                            }

                            EditorPrimaryTab.PIECES -> {
                                LumenPiecesInspector(
                                    config = activeConfig,
                                    activeCategory = state.pieceCategory,
                                    onSelectCategory = viewModel::setPieceCategory,
                                    onSelectPiece = viewModel::togglePieceEnabledOrSelect,
                                    onAddPiece = viewModel::addCustomPiece,
                                    onSelectSticker = { sticker ->
                                        viewModel.updateActiveSurface { it.copy(stickerKind = sticker) }
                                    },
                                    onUpdateAllSize = { sz ->
                                        viewModel.updateActiveSurface(recordUndo = false) { s ->
                                            s.copy(pieces = s.pieces.mapIndexed { idx, p -> if (idx == 0) p.copy(sizePercent = sz) else p })
                                        }
                                    },
                                    onUpdateAllMotion = { m ->
                                        viewModel.updateActiveSurface { s ->
                                            s.copy(pieces = s.pieces.map { it.copy(motion = m) })
                                        }
                                    }
                                )
                            }

                            EditorPrimaryTab.LOOKS -> {
                                LumenLooksInspector(
                                    presets = state.presets,
                                    activePresetId = state.activePresetId,
                                    settings = state.settings,
                                    onSelectPreset = viewModel::applyLookPreset,
                                    onSaveCurrentClick = { showSavePresetDialog = true }
                                )
                            }
                        }
                    }
                }

                // 4. Persistent Bottom Action Bar (Shuffle · Undo · Redo · Done)
                HorizontalDivider(thickness = 0.5.dp, color = lumen.hairline)
                EditorBottomActionBar(
                    canUndo = state.canUndo,
                    canRedo = state.canRedo,
                    onShuffle = viewModel::shuffleActiveSurface,
                    onUndo = viewModel::undo,
                    onRedo = viewModel::redo,
                    onDone = {
                        viewModel.showFeedback("Saved live face")
                        viewModel.navigateTo(AppDestination.HOME)
                    }
                )
            }
        }
    }

    if (showSavePresetDialog) {
        var presetName by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showSavePresetDialog = false },
            containerColor = lumen.panel,
            titleContentColor = lumen.inkPrimary,
            textContentColor = lumen.inkSecondary,
            title = { Text("Save Look Preset", fontFamily = SpaceGroteskFontFamily) },
            text = {
                OutlinedTextField(
                    value = presetName,
                    onValueChange = { presetName = it },
                    placeholder = { Text("e.g. Dusk Drift") },
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    viewModel.saveCurrentAsLookPreset(presetName)
                    showSavePresetDialog = false
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showSavePresetDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun EditorTopChromeBar(
    posture: EditorPosture,
    onBackHome: () -> Unit,
    onSelectPosture: (EditorPosture) -> Unit,
    onPlay: () -> Unit,
    onSettings: () -> Unit
) {
    val lumen = FlipTheme.lumen
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            modifier = Modifier
                .height(48.dp)
                .clip(RoundedCornerShape(50))
                .testTag("editor_back_lumen")
                .springClickable(onClick = onBackHome)
                .padding(horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            GlyphIcon(FlipGlyph.BACK_ARROW, size = 13.dp, color = lumen.inkSecondary)
            Text(
                text = "Lumen",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 14.sp,
                color = lumen.inkPrimary
            )
        }

        // [ Cover | Main ] posture toggle
        Row(
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .background(lumen.card)
                .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                .padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            EditorPosture.entries.forEach { p ->
                val active = posture == p
                Box(
                    modifier = Modifier
                        .height(30.dp)
                        .clip(RoundedCornerShape(50))
                        .background(if (active) lumen.pillActiveBg else androidx.compose.ui.graphics.Color.Transparent)
                        .testTag("editor_posture_${p.name.lowercase()}")
                        .springClickable { onSelectPosture(p) }
                        .padding(horizontal = 12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = p.label,
                        fontFamily = SpaceGroteskFontFamily,
                        fontWeight = if (active) FontWeight.Medium else FontWeight.Normal,
                        fontSize = 11.5.sp,
                        color = if (active) lumen.pillActiveInk else lumen.inkSecondary
                    )
                }
            }
        }

        Row(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .background(lumen.card)
                    .border(0.6.dp, lumen.hairline, CircleShape)
                    .testTag("editor_settings_btn")
                    .springClickable(onClick = onSettings),
                contentAlignment = Alignment.Center
            ) {
                GlyphIcon(FlipGlyph.SETTINGS, size = 14.dp, color = lumen.inkSecondary)
            }

            Row(
                modifier = Modifier
                    .height(34.dp)
                    .clip(RoundedCornerShape(50))
                    .background(lumen.pillActiveBg)
                    .testTag("editor_play_btn")
                    .springClickable(onClick = onPlay)
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                GlyphIcon(FlipGlyph.PLAY, size = 10.dp, color = lumen.pillActiveInk)
                Text(
                    text = "Play",
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = 11.5.sp,
                    color = lumen.pillActiveInk
                )
            }
        }
    }
}

@Composable
private fun EditorBottomActionBar(
    canUndo: Boolean,
    canRedo: Boolean,
    onShuffle: () -> Unit,
    onUndo: () -> Unit,
    onRedo: () -> Unit,
    onDone: () -> Unit
) {
    val lumen = FlipTheme.lumen
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            modifier = Modifier
                .height(48.dp)
                .clip(RoundedCornerShape(50))
                .background(lumen.card)
                .border(0.6.dp, lumen.hairline, RoundedCornerShape(50))
                .testTag("editor_shuffle_btn")
                .springClickable(onClick = onShuffle)
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            GlyphIcon(FlipGlyph.DICE_SHUFFLE, size = 15.dp, color = lumen.inkPrimary)
            Text(
                text = "Shuffle",
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 12.sp,
                color = lumen.inkPrimary
            )
        }

        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                modifier = Modifier
                    .height(48.dp)
                    .alpha(if (canUndo) 1f else 0.35f)
                    .testTag("editor_undo_btn")
                    .springClickable(enabled = canUndo, onClick = onUndo)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                GlyphIcon(FlipGlyph.UNDO, size = 13.dp, color = lumen.inkSecondary)
                Text("Undo", fontFamily = SpaceGroteskFontFamily, fontSize = 12.sp, color = lumen.inkSecondary)
            }
            Row(
                modifier = Modifier
                    .height(48.dp)
                    .alpha(if (canRedo) 1f else 0.35f)
                    .testTag("editor_redo_btn")
                    .springClickable(enabled = canRedo, onClick = onRedo)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                GlyphIcon(FlipGlyph.REDO, size = 13.dp, color = lumen.inkSecondary)
                Text("Redo", fontFamily = SpaceGroteskFontFamily, fontSize = 12.sp, color = lumen.inkSecondary)
            }
        }

        Box(
            modifier = Modifier
                .height(42.dp)
                .clip(RoundedCornerShape(50))
                .background(lumen.pillActiveBg)
                .testTag("editor_done_btn")
                .springClickable(onClick = onDone)
                .padding(horizontal = 20.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = "Done",
                fontFamily = SpaceGroteskFontFamily,
                fontWeight = FontWeight.Medium,
                fontSize = 12.5.sp,
                color = lumen.pillActiveInk
            )
        }
    }
}
