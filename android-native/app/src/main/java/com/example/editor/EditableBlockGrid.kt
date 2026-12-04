package com.example.editor

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.boundsInParent
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.example.blocks.BlockConfig
import com.example.blocks.BlockView
import com.example.effects.buildMetaballBridge
import com.example.effects.springClickable
import com.example.feeds.FeedContainer
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.MotionTokens
import kotlin.math.hypot

/**
 * 2-column Bento Block Grid supporting:
 * - Long-press to enter Edit Mode
 * - Drag-to-reorder with live reflow and gooey neighbor bridge + drop-target glow
 * - 48dp+ corner resize handle to toggle span
 * - Tap in Edit Mode to open the Bencho Block Tuner Sheet
 */
@Composable
fun EditableBlockGrid(
    blocks: List<BlockConfig>,
    feeds: FeedContainer,
    isEditMode: Boolean,
    onEnterEditMode: () -> Unit,
    onReorder: (fromIndex: Int, toIndex: Int) -> Unit,
    onToggleSpan: (blockId: String) -> Unit,
    onEditBlock: (BlockConfig) -> Unit,
    modifier: Modifier = Modifier,
    itemSpacing: Dp = 10.dp,
    isMiniature: Boolean = false,
    onActionFeedback: (String) -> Unit = {}
) {
    val look = FlipTheme.look
    val blockBounds = remember { mutableStateMapOf<String, Rect>() }
    var draggingId by remember { mutableStateOf<String?>(null) }
    var dragDelta by remember { mutableStateOf(Offset.Zero) }
    var hoveredTargetId by remember { mutableStateOf<String?>(null) }
    var nearestNeighborDistance by remember { mutableFloatStateOf(Float.MAX_VALUE) }

    // Group blocks into rows of max 2 columns
    val rows = remember(blocks) {
        val result = mutableListOf<List<Pair<Int, BlockConfig>>>()
        var currentRow = mutableListOf<Pair<Int, BlockConfig>>()
        var currentSpan = 0
        blocks.forEachIndexed { idx, block ->
            val span = block.colSpan.coerceIn(1, 2)
            if (currentSpan + span > 2 && currentRow.isNotEmpty()) {
                result.add(currentRow)
                currentRow = mutableListOf()
                currentSpan = 0
            }
            currentRow.add(idx to block)
            currentSpan += span
            if (currentSpan >= 2) {
                result.add(currentRow)
                currentRow = mutableListOf()
                currentSpan = 0
            }
        }
        if (currentRow.isNotEmpty()) result.add(currentRow)
        result
    }

    Box(modifier = modifier.fillMaxWidth()) {
        // Gooey neighbor bridge & drop-target glow rendered behind dragged block
        if (isEditMode && draggingId != null) {
            val activeBounds = blockBounds[draggingId]
            val targetBounds = hoveredTargetId?.let { blockBounds[it] }
            if (activeBounds != null && targetBounds != null) {
                Canvas(
                    modifier = Modifier
                        .matchParentSize()
                        .zIndex(0.5f)
                ) {
                    val c1 = activeBounds.center + dragDelta
                    val c2 = targetBounds.center
                    val d = hypot(c2.x - c1.x, c2.y - c1.y)
                    val bridge = buildMetaballBridge(
                        c1 = c1,
                        r1 = minOf(activeBounds.width, activeBounds.height) * 0.32f,
                        c2 = c2,
                        r2 = minOf(targetBounds.width, targetBounds.height) * 0.32f,
                        v = 0.65f,
                        maxDistance = 680f
                    )
                    if (bridge != null && d < 640f) {
                        drawPath(
                            path = bridge,
                            color = look.accent.copy(alpha = 0.28f)
                        )
                    }
                }
            }
        }

        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(if (isMiniature) 4.dp else itemSpacing)
        ) {
            rows.forEach { rowItems ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(if (isMiniature) 4.dp else itemSpacing),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    rowItems.forEach { (indexInList, block) ->
                        val isDragging = draggingId == block.id
                        val isHovered = hoveredTargetId == block.id && !isDragging

                        val liftScale by animateFloatAsState(
                            targetValue = when {
                                isDragging -> 1.045f
                                isEditMode -> 0.985f
                                else -> 1f
                            },
                            animationSpec = MotionTokens.bouncy(),
                            label = "blockLiftScale"
                        )
                        val elevation by animateDpAsState(
                            targetValue = when {
                                isDragging -> 18.dp
                                isEditMode -> 6.dp
                                else -> 0.dp
                            },
                            animationSpec = MotionTokens.snappy(),
                            label = "blockElevation"
                        )
                        val glowColor by animateColorAsState(
                            targetValue = when {
                                isHovered -> look.accent
                                isDragging -> look.accent
                                isEditMode -> look.inkSubtle
                                else -> Color.Transparent
                            },
                            animationSpec = MotionTokens.snappy(),
                            label = "editBorderColor"
                        )

                        Box(
                            modifier = Modifier
                                .weight(block.colSpan.coerceIn(1, 2).toFloat())
                                .zIndex(if (isDragging) 10f else 1f)
                                .onGloballyPositioned { coords ->
                                    blockBounds[block.id] = coords.boundsInParent()
                                }
                                .graphicsLayer {
                                    if (isDragging) {
                                        translationX = dragDelta.x
                                        translationY = dragDelta.y
                                    }
                                    scaleX = liftScale
                                    scaleY = liftScale
                                }
                                .then(
                                    if (!isMiniature) {
                                        Modifier
                                            .shadow(
                                                elevation = elevation,
                                                shape = RoundedCornerShape(block.cornerRadiusDp.dp),
                                                clip = false
                                            )
                                            .border(
                                                width = if (isHovered) 2.2.dp else if (isEditMode) 1.2.dp else 0.dp,
                                                color = glowColor,
                                                shape = RoundedCornerShape(block.cornerRadiusDp.dp)
                                            )
                                            .pointerInput(block.id, isEditMode, blocks) {
                                                detectDragGesturesAfterLongPress(
                                                    onDragStart = {
                                                        if (!isEditMode) onEnterEditMode()
                                                        draggingId = block.id
                                                        dragDelta = Offset.Zero
                                                    },
                                                    onDragEnd = {
                                                        val targetId = hoveredTargetId
                                                        if (targetId != null && targetId != block.id) {
                                                            val fromIdx = blocks.indexOfFirst { it.id == block.id }
                                                            val toIdx = blocks.indexOfFirst { it.id == targetId }
                                                            if (fromIdx >= 0 && toIdx >= 0) {
                                                                onReorder(fromIdx, toIdx)
                                                            }
                                                        }
                                                        draggingId = null
                                                        dragDelta = Offset.Zero
                                                        hoveredTargetId = null
                                                        nearestNeighborDistance = Float.MAX_VALUE
                                                    },
                                                    onDragCancel = {
                                                        draggingId = null
                                                        dragDelta = Offset.Zero
                                                        hoveredTargetId = null
                                                    },
                                                    onDrag = { change, dragAmount ->
                                                        change.consume()
                                                        dragDelta += dragAmount
                                                        val myRect = blockBounds[block.id] ?: return@detectDragGesturesAfterLongPress
                                                        val myCenter = myRect.center + dragDelta
                                                        var bestId: String? = null
                                                        var bestDist = Float.MAX_VALUE
                                                        blockBounds.forEach { (otherId, rect) ->
                                                            if (otherId != block.id) {
                                                                val d = hypot(rect.center.x - myCenter.x, rect.center.y - myCenter.y)
                                                                if (d < bestDist) {
                                                                    bestDist = d
                                                                    bestId = otherId
                                                                }
                                                            }
                                                        }
                                                        nearestNeighborDistance = bestDist
                                                        hoveredTargetId = if (bestDist < 360f) bestId else null
                                                    }
                                                )
                                            }
                                    } else Modifier
                                )
                        ) {
                            BlockView(
                                config = block,
                                feeds = feeds,
                                isMiniature = isMiniature,
                                onActionFeedback = onActionFeedback,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .then(
                                        if (isEditMode && !isMiniature) {
                                            Modifier.pointerInput(block) {
                                                detectTapGestures { onEditBlock(block) }
                                            }
                                        } else Modifier
                                    )
                            )

                            // Edit Mode overlay controls: tap-to-tune badge + 48dp corner span handle
                            if (isEditMode && !isMiniature) {
                                // Top-left tune indicator pill
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopStart)
                                        .padding(6.dp)
                                        .clip(RoundedCornerShape(50))
                                        .background(look.surfaceDarkPill.copy(alpha = 0.88f))
                                        .springClickable { onEditBlock(block) }
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                                    ) {
                                        GlyphIcon(FlipGlyph.SLIDERS, size = 11.dp, color = look.accent)
                                        Text(
                                            text = "TUNE",
                                            fontFamily = JetBrainsMonoFontFamily,
                                            fontSize = 9.sp,
                                            color = look.inkOnDarkPill
                                        )
                                    }
                                }

                                // Bottom-right 48dp+ touch target span toggle handle
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .size(48.dp)
                                        .testTag("resize_handle_${block.id}")
                                        .springClickable { onToggleSpan(block.id) },
                                    contentAlignment = Alignment.BottomEnd
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .padding(6.dp)
                                            .size(28.dp)
                                            .clip(CircleShape)
                                            .background(look.accent),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = if (block.colSpan == 2) "2x" else "1x",
                                            fontFamily = JetBrainsMonoFontFamily,
                                            fontSize = 10.sp,
                                            color = look.inkOnAccent
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Keep single half-span items naturally left-aligned
                    if (rowItems.sumOf { it.second.colSpan.coerceIn(1, 2) } == 1) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}
