package com.example.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.editor.LumenCoverPreviewFrame
import com.example.effects.springClickable
import com.example.faces.CoverComposition
import com.example.faces.LumenSettings
import com.example.faces.SurfaceConfig
import com.example.feeds.FeedContainer
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.system.DisplayLayoutSpec
import com.example.theme.FlipTheme
import com.example.theme.SpaceGroteskFontFamily

/**
 * Full-screen Cover OS surface optimized for the Galaxy Z Flip 7 Cover Display (948x1048).
 * Replaces captured/mockup preview framing with direct full-bleed live display rendering,
 * swipe-up Apps Drawer, and reachable frosted-glass navigation controls (Home, Apps, Edit, Set).
 */
@Composable
fun CoverScreen(
    config: SurfaceConfig,
    settings: LumenSettings,
    activePresetName: String?,
    feeds: FeedContainer,
    displaySpec: DisplayLayoutSpec? = null,
    onBackToHome: () -> Unit,
    onOpenEditor: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenAppsDrawer: () -> Unit,
    onNoteClick: () -> Unit,
    onQuickAction: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(lumen.canvas)
            .pointerInput(onOpenAppsDrawer) {
                var dragAccum = 0f
                detectVerticalDragGestures(
                    onDragStart = { dragAccum = 0f },
                    onVerticalDrag = { _, dragAmount ->
                        dragAccum += dragAmount
                        if (dragAccum < -72f) {
                            dragAccum = 0f
                            onOpenAppsDrawer()
                        }
                    }
                )
            }
    ) {
        LumenCoverPreviewFrame(
            config = config,
            settings = settings,
            feeds = feeds,
            inspectedPieceId = null,
            activePresetName = activePresetName,
            showEditorBezel = false,
            showModeChipsOnMinimal = false,
            isInteractivePlayMode = true,
            isLiveHardwareDisplay = true,
            onNoteClick = onNoteClick,
            onQuickActionClick = onQuickAction,
            modifier = Modifier.fillMaxSize()
        )

        // Always-reachable frosted OS controls so the user can smoothly jump to Main 21:9 Home, Apps, Editor, or Settings
        if (config.composition == CoverComposition.MESH_BENTO) {
            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .windowInsetsPadding(WindowInsets.safeDrawing)
                    .padding(horizontal = 10.dp, vertical = 6.dp)
                    .fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                CoverLiveNavChip(
                    label = "Home",
                    glyph = FlipGlyph.HOME,
                    testTag = "cover_live_home_btn",
                    onClick = onBackToHome,
                    modifier = Modifier.weight(1f)
                )
                CoverLiveNavChip(
                    label = "Apps",
                    glyph = FlipGlyph.APPS,
                    testTag = "cover_live_apps_btn",
                    onClick = onOpenAppsDrawer,
                    modifier = Modifier.weight(1f)
                )
                CoverLiveNavChip(
                    label = "Edit",
                    glyph = FlipGlyph.EDIT,
                    testTag = "cover_live_edit_btn",
                    onClick = onOpenEditor,
                    modifier = Modifier.weight(1f)
                )
                CoverLiveNavChip(
                    label = "Set",
                    glyph = FlipGlyph.SETTINGS,
                    testTag = "cover_live_settings_btn",
                    onClick = onOpenSettings,
                    modifier = Modifier.weight(1f)
                )
            }
        } else {
            val bottomOffset = if (displaySpec?.isMainLayout == true) 24.dp else 58.dp
            Column(
                modifier = Modifier
                    .align(Alignment.CenterEnd)
                    .windowInsetsPadding(WindowInsets.safeDrawing)
                    .padding(end = 12.dp, bottom = bottomOffset),
                verticalArrangement = Arrangement.spacedBy(6.dp),
                horizontalAlignment = Alignment.End
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    CoverLiveNavChip(
                        label = "Home",
                        glyph = FlipGlyph.HOME,
                        testTag = "cover_live_home_btn",
                        onClick = onBackToHome,
                        modifier = Modifier.width(64.dp)
                    )
                    CoverLiveNavChip(
                        label = "Apps",
                        glyph = FlipGlyph.APPS,
                        testTag = "cover_live_apps_btn",
                        onClick = onOpenAppsDrawer,
                        modifier = Modifier.width(64.dp)
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    CoverLiveNavChip(
                        label = "Edit",
                        glyph = FlipGlyph.EDIT,
                        testTag = "cover_live_edit_btn",
                        onClick = onOpenEditor,
                        modifier = Modifier.width(64.dp)
                    )
                    CoverLiveNavChip(
                        label = "Set",
                        glyph = FlipGlyph.SETTINGS,
                        testTag = "cover_live_settings_btn",
                        onClick = onOpenSettings,
                        modifier = Modifier.width(64.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun CoverLiveNavChip(
    label: String,
    glyph: FlipGlyph,
    testTag: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .height(48.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0x6E101216))
            .border(0.7.dp, Color.White.copy(alpha = 0.28f), RoundedCornerShape(14.dp))
            .testTag(testTag)
            .springClickable(onClick = onClick)
            .padding(horizontal = 6.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        GlyphIcon(glyph = glyph, size = 11.dp, color = Color.White)
        Text(
            text = label,
            fontFamily = SpaceGroteskFontFamily,
            fontWeight = FontWeight.Medium,
            fontSize = 10.sp,
            color = Color.White,
            modifier = Modifier.padding(start = 4.dp)
        )
    }
}
