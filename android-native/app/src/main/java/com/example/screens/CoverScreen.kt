package com.example.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import com.example.editor.LumenCoverPreviewFrame
import com.example.faces.LumenSettings
import com.example.faces.SurfaceConfig
import com.example.feeds.FeedContainer
import com.example.system.DisplayLayoutSpec
import com.example.theme.FlipTheme

/** The cover surface the swipe-up gesture is attached to; the Robolectric suite drives this tag. */
const val COVER_SWIPE_SURFACE_TAG = "cover_swipe_surface"

/**
 * Full-screen Cover OS surface optimized for the Galaxy Z Flip 7 Cover Display (948x1048).
 * Replaces captured/mockup preview framing with direct full-bleed live display rendering.
 *
 * The face's own controls carry the exits from here: the dock's Tips circle opens the editor, its
 * Set circle opens settings, and a swipe up anywhere on the surface opens the Apps Drawer.
 */
@Composable
fun CoverScreen(
    config: SurfaceConfig,
    settings: LumenSettings,
    activePresetName: String?,
    feeds: FeedContainer,
    displaySpec: DisplayLayoutSpec? = null,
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
            .testTag(COVER_SWIPE_SURFACE_TAG)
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
    }
}
