package com.example.effects

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import com.example.theme.FlipTheme
import com.example.theme.MotionTokens

/**
 * Numbers that roll digit-by-digit vertically with spring physics when they change.
 */
@Composable
fun RollingDigits(
    value: String,
    modifier: Modifier = Modifier,
    style: TextStyle,
    color: Color = FlipTheme.look.ink
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically
    ) {
        value.forEachIndexed { index, ch ->
            AnimatedContent(
                targetState = ch,
                transitionSpec = {
                    val enter = slideInVertically(
                        animationSpec = MotionTokens.snappy(),
                        initialOffsetY = { height -> height }
                    ) + fadeIn(animationSpec = MotionTokens.snappy())
                    val exit = slideOutVertically(
                        animationSpec = MotionTokens.snappy(),
                        targetOffsetY = { height -> -height }
                    ) + fadeOut(animationSpec = MotionTokens.snappy())
                    (enter togetherWith exit).using(SizeTransform(clip = false))
                },
                label = "rollingDigit_$index"
            ) { targetChar ->
                Text(
                    text = targetChar.toString(),
                    style = style.copy(color = color),
                    maxLines = 1
                )
            }
        }
    }
}
