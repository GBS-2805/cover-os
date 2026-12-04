package com.example.effects

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.theme.FlipTheme
import com.example.theme.MotionTokens

/**
 * Checklist tick that stroke-draws itself cleanly using PathMeasure and bouncy spring.
 */
@Composable
fun DrawInTick(
    checked: Boolean,
    modifier: Modifier = Modifier,
    size: Dp = 20.dp,
    color: Color = FlipTheme.look.inkOnAccent,
    strokeWidthDp: Dp = 2.4.dp
) {
    val progress by animateFloatAsState(
        targetValue = if (checked) 1f else 0f,
        animationSpec = MotionTokens.bouncy(),
        label = "drawInTickProgress"
    )
    val fullPath = remember { Path() }
    val segmentPath = remember { Path() }
    val pathMeasure = remember { PathMeasure() }

    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        if (progress <= 0.01f) return@Canvas

        fullPath.reset()
        fullPath.moveTo(w * 0.22f, h * 0.52f)
        fullPath.lineTo(w * 0.43f, h * 0.74f)
        fullPath.lineTo(w * 0.80f, h * 0.28f)

        pathMeasure.setPath(fullPath, false)
        segmentPath.reset()
        pathMeasure.getSegment(0f, pathMeasure.length * progress.coerceIn(0f, 1f), segmentPath, true)

        drawPath(
            path = segmentPath,
            color = color,
            style = Stroke(
                width = strokeWidthDp.toPx(),
                cap = StrokeCap.Round,
                join = StrokeJoin.Round
            )
        )
    }
}
