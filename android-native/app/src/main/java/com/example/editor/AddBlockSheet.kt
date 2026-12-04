package com.example.editor

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.blocks.BlockConfig
import com.example.blocks.BlockKind
import com.example.blocks.BlockRegistry
import com.example.blocks.BlockView
import com.example.effects.springClickable
import com.example.feeds.FeedContainer
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.SpaceGroteskFontFamily

/**
 * Add-Block Sheet: every registry block rendered as a live interactive miniature
 * you can press and feel, never a static text list.
 */
@Composable
fun AddBlockSheet(
    feeds: FeedContainer,
    onAddBlock: (BlockConfig) -> Unit,
    onDismiss: () -> Unit
) {
    val look = FlipTheme.look
    val miniatures = remember {
        BlockRegistry.definitions.map { def ->
            def to BlockRegistry.createDefaultConfig(def.kind)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(look.backdrop.copy(alpha = 0.96f))
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Add Block",
                    fontFamily = SpaceGroteskFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 26.sp,
                    color = look.ink
                )
                Text(
                    text = "TAP A LIVE MINIATURE TO DROP IT INTO LAYOUT",
                    style = MaterialTheme.typography.labelSmall,
                    color = look.inkMuted
                )
            }
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(look.surfaceMuted)
                    .testTag("add_block_close")
                    .springClickable(onClick = onDismiss),
                contentAlignment = Alignment.Center
            ) {
                GlyphIcon(FlipGlyph.CLOSE_X, size = 18.dp, color = look.ink)
            }
        }

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(bottom = 28.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(miniatures, key = { it.first.kind.name }) { (def, sampleConfig) ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(26.dp))
                        .background(look.surface)
                        .border(1.dp, look.hairline, RoundedCornerShape(26.dp))
                        .testTag("add_block_${def.kind.name.lowercase()}")
                        .springClickable {
                            onAddBlock(BlockRegistry.createDefaultConfig(def.kind))
                        }
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(106.dp)
                            .clip(RoundedCornerShape(20.dp))
                            .background(look.backdrop.copy(alpha = 0.65f))
                            .padding(8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        BlockView(
                            config = sampleConfig,
                            feeds = feeds,
                            isMiniature = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = def.title,
                            fontFamily = SpaceGroteskFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = 14.sp,
                            color = look.ink
                        )
                        Text(
                            text = def.effectsUsed.firstOrNull()?.uppercase() ?: def.feedName.uppercase(),
                            fontFamily = JetBrainsMonoFontFamily,
                            fontSize = 9.sp,
                            color = look.accent
                        )
                    }
                }
            }
        }
    }
}
