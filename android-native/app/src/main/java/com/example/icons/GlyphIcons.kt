package com.example.icons

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.theme.FlipTheme

enum class FlipGlyph {
    BACK_ARROW,
    FORWARD_ARROW,
    DOWNLOAD,
    SHARE,
    CLOSE_X,
    PLUS,
    CHECK,
    SEARCH,
    EDIT,
    SLIDERS,
    DUPLICATE,
    TRASH,
    COVER,
    HOME,
    APPS,
    STUDIO,
    PATTERNS,
    PLAY,
    PAUSE,
    SKIP_PREV,
    SKIP_NEXT,
    CAMERA,
    TORCH,
    FOLD,
    DICE_SHUFFLE,
    UNDO,
    REDO,
    SETTINGS,
    CLOCK,
    NOTE
}

/**
 * Bespoke chunky display-typeface action glyphs modelled on the Future Observatory / Spin reference:
 * heavy geometric vector paths, bold mitered arrowheads, detached download/share trays,
 * and the signature flared-bar X. Never uses stock Material or Lucide icons.
 */
@Composable
fun GlyphIcon(
    glyph: FlipGlyph,
    modifier: Modifier = Modifier,
    size: Dp = 22.dp,
    color: Color = FlipTheme.look.ink,
    strokeScale: Float = 1f
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val sw = (minOf(w, h) * 0.135f * strokeScale).coerceAtLeast(2.0f)
        val strokeButt = Stroke(width = sw, cap = StrokeCap.Butt, join = StrokeJoin.Miter)
        val strokeSquare = Stroke(width = sw, cap = StrokeCap.Square, join = StrokeJoin.Miter)

        when (glyph) {
            FlipGlyph.BACK_ARROW -> {
                // Chunky horizontal bar + bold 45-deg chevron head (reference glyph #1)
                val barHalf = sw * 0.52f
                val shaft = Path().apply {
                    moveTo(w * 0.24f, h * 0.50f - barHalf)
                    lineTo(w * 0.88f, h * 0.50f - barHalf)
                    lineTo(w * 0.88f, h * 0.50f + barHalf)
                    lineTo(w * 0.24f, h * 0.50f + barHalf)
                    close()
                }
                drawPath(shaft, color)
                val head = Path().apply {
                    moveTo(w * 0.50f, h * 0.17f)
                    lineTo(w * 0.16f, h * 0.50f)
                    lineTo(w * 0.50f, h * 0.83f)
                }
                drawPath(head, color, style = strokeSquare)
            }

            FlipGlyph.FORWARD_ARROW -> {
                // Mirror chunky right arrow (reference glyph #5)
                val barHalf = sw * 0.52f
                val shaft = Path().apply {
                    moveTo(w * 0.12f, h * 0.50f - barHalf)
                    lineTo(w * 0.76f, h * 0.50f - barHalf)
                    lineTo(w * 0.76f, h * 0.50f + barHalf)
                    lineTo(w * 0.12f, h * 0.50f + barHalf)
                    close()
                }
                drawPath(shaft, color)
                val head = Path().apply {
                    moveTo(w * 0.50f, h * 0.17f)
                    lineTo(w * 0.84f, h * 0.50f)
                    lineTo(w * 0.50f, h * 0.83f)
                }
                drawPath(head, color, style = strokeSquare)
            }

            FlipGlyph.DOWNLOAD -> {
                // Chunky downward arrow over crisp detached baseline bar (reference glyph #2)
                val barHalf = sw * 0.50f
                val stem = Path().apply {
                    moveTo(w * 0.50f - barHalf, h * 0.12f)
                    lineTo(w * 0.50f + barHalf, h * 0.12f)
                    lineTo(w * 0.50f + barHalf, h * 0.60f)
                    lineTo(w * 0.50f - barHalf, h * 0.60f)
                    close()
                }
                drawPath(stem, color)
                val chevron = Path().apply {
                    moveTo(w * 0.22f, h * 0.40f)
                    lineTo(w * 0.50f, h * 0.66f)
                    lineTo(w * 0.78f, h * 0.40f)
                }
                drawPath(chevron, color, style = strokeSquare)
                // Detached horizontal base bar
                drawRect(
                    color = color,
                    topLeft = Offset(w * 0.14f, h * 0.81f),
                    size = Size(w * 0.72f, sw * 0.96f)
                )
            }

            FlipGlyph.SHARE -> {
                // Chunky upward arrow emerging out of open-top U tray (reference glyph #3)
                val barHalf = sw * 0.48f
                val stem = Path().apply {
                    moveTo(w * 0.50f - barHalf, h * 0.20f)
                    lineTo(w * 0.50f + barHalf, h * 0.20f)
                    lineTo(w * 0.50f + barHalf, h * 0.64f)
                    lineTo(w * 0.50f - barHalf, h * 0.64f)
                    close()
                }
                drawPath(stem, color)
                val chevron = Path().apply {
                    moveTo(w * 0.26f, h * 0.38f)
                    lineTo(w * 0.50f, h * 0.14f)
                    lineTo(w * 0.74f, h * 0.38f)
                }
                drawPath(chevron, color, style = strokeSquare)
                val tray = Path().apply {
                    moveTo(w * 0.16f, h * 0.54f)
                    lineTo(w * 0.16f, h * 0.84f)
                    lineTo(w * 0.84f, h * 0.84f)
                    lineTo(w * 0.84f, h * 0.54f)
                }
                drawPath(tray, color, style = strokeSquare)
            }

            FlipGlyph.CLOSE_X -> {
                // Signature Future Observatory flared-bar X (reference glyph #4):
                // pinched waist through the center cross, noticeably flared flat-cut outer tips
                val bar1 = Path().apply {
                    moveTo(w * 0.14f, h * 0.15f)
                    lineTo(w * 0.31f, h * 0.15f)
                    lineTo(w * 0.55f, h * 0.47f)
                    lineTo(w * 0.86f, h * 0.85f)
                    lineTo(w * 0.69f, h * 0.85f)
                    lineTo(w * 0.45f, h * 0.53f)
                    close()
                }
                val bar2 = Path().apply {
                    moveTo(w * 0.69f, h * 0.15f)
                    lineTo(w * 0.86f, h * 0.15f)
                    lineTo(w * 0.55f, h * 0.53f)
                    lineTo(w * 0.31f, h * 0.85f)
                    lineTo(w * 0.14f, h * 0.85f)
                    lineTo(w * 0.45f, h * 0.47f)
                    close()
                }
                drawPath(bar1, color)
                drawPath(bar2, color)
            }

            FlipGlyph.PLUS -> {
                val barHalf = sw * 0.52f
                drawRect(color, Offset(w * 0.50f - barHalf, h * 0.14f), Size(barHalf * 2f, h * 0.72f))
                drawRect(color, Offset(w * 0.14f, h * 0.50f - barHalf), Size(w * 0.72f, barHalf * 2f))
            }

            FlipGlyph.CHECK -> {
                val p = Path().apply {
                    moveTo(w * 0.15f, h * 0.54f)
                    lineTo(w * 0.40f, h * 0.78f)
                    lineTo(w * 0.85f, h * 0.22f)
                }
                drawPath(p, color, style = strokeSquare)
            }

            FlipGlyph.SEARCH -> {
                drawCircle(
                    color = color,
                    radius = w * 0.25f,
                    center = Offset(w * 0.42f, h * 0.42f),
                    style = strokeButt
                )
                drawLine(
                    color = color,
                    start = Offset(w * 0.60f, h * 0.60f),
                    end = Offset(w * 0.86f, h * 0.86f),
                    strokeWidth = sw * 1.05f,
                    cap = StrokeCap.Square
                )
            }

            FlipGlyph.EDIT -> {
                val p = Path().apply {
                    moveTo(w * 0.16f, h * 0.84f)
                    lineTo(w * 0.20f, h * 0.58f)
                    lineTo(w * 0.66f, h * 0.14f)
                    lineTo(w * 0.86f, h * 0.34f)
                    lineTo(w * 0.40f, h * 0.78f)
                    close()
                }
                drawPath(p, color, style = strokeSquare)
                drawLine(color, Offset(w * 0.56f, h * 0.24f), Offset(w * 0.76f, h * 0.44f), sw * 0.8f)
            }

            FlipGlyph.SLIDERS -> {
                drawRect(color, Offset(w * 0.12f, h * 0.26f), Size(w * 0.76f, sw * 0.85f))
                drawRect(color, Offset(w * 0.12f, h * 0.66f), Size(w * 0.76f, sw * 0.85f))
                drawRect(color, Offset(w * 0.26f, h * 0.14f), Size(sw * 1.45f, h * 0.32f))
                drawRect(color, Offset(w * 0.58f, h * 0.54f), Size(sw * 1.45f, h * 0.32f))
            }

            FlipGlyph.DUPLICATE -> {
                drawRect(
                    color = color,
                    topLeft = Offset(w * 0.16f, h * 0.16f),
                    size = Size(w * 0.46f, h * 0.46f),
                    style = strokeSquare
                )
                val p = Path().apply {
                    moveTo(w * 0.38f, h * 0.84f)
                    lineTo(w * 0.84f, h * 0.84f)
                    lineTo(w * 0.84f, h * 0.38f)
                }
                drawPath(p, color, style = strokeSquare)
            }

            FlipGlyph.TRASH -> {
                drawRect(color, Offset(w * 0.16f, h * 0.22f), Size(w * 0.68f, sw * 0.85f))
                drawRect(color, Offset(w * 0.36f, h * 0.12f), Size(w * 0.28f, sw * 0.85f))
                val p = Path().apply {
                    moveTo(w * 0.25f, h * 0.26f)
                    lineTo(w * 0.30f, h * 0.84f)
                    lineTo(w * 0.70f, h * 0.84f)
                    lineTo(w * 0.75f, h * 0.26f)
                }
                drawPath(p, color, style = strokeSquare)
            }

            FlipGlyph.COVER -> {
                drawRoundRect(
                    color = color,
                    topLeft = Offset(w * 0.16f, h * 0.16f),
                    size = Size(w * 0.68f, h * 0.68f),
                    cornerRadius = CornerRadius(w * 0.14f, w * 0.14f),
                    style = strokeSquare
                )
                drawCircle(color, radius = sw * 0.58f, center = Offset(w * 0.38f, h * 0.34f))
                drawCircle(color, radius = sw * 0.58f, center = Offset(w * 0.58f, h * 0.34f))
            }

            FlipGlyph.HOME -> {
                val gap = w * 0.10f
                val cell = (w * 0.68f - gap) / 2f
                val x0 = w * 0.16f
                val y0 = h * 0.16f
                drawRect(color, Offset(x0, y0), Size(cell, cell))
                drawRect(color, Offset(x0 + cell + gap, y0), Size(cell, cell))
                drawRect(color, Offset(x0, y0 + cell + gap), Size(cell, cell))
                drawRect(color, Offset(x0 + cell + gap, y0 + cell + gap), Size(cell, cell))
            }

            FlipGlyph.APPS -> {
                val step = w * 0.26f
                val r = sw * 0.68f
                for (ry in -1..1) {
                    for (cx in -1..1) {
                        drawCircle(
                            color = color,
                            radius = r,
                            center = Offset(w * 0.5f + cx * step, h * 0.5f + ry * step)
                        )
                    }
                }
            }

            FlipGlyph.STUDIO -> {
                drawRect(color, Offset(w * 0.15f, h * 0.30f), Size(w * 0.52f, h * 0.52f), style = strokeSquare)
                val p = Path().apply {
                    moveTo(w * 0.34f, h * 0.24f)
                    lineTo(w * 0.34f, h * 0.15f)
                    lineTo(w * 0.85f, h * 0.15f)
                    lineTo(w * 0.85f, h * 0.66f)
                    lineTo(w * 0.74f, h * 0.66f)
                }
                drawPath(p, color, style = strokeSquare)
            }

            FlipGlyph.PATTERNS -> {
                val cx = w * 0.5f
                val cy = h * 0.5f
                val d = w * 0.36f
                val diag = d * 0.72f
                drawLine(color, Offset(cx - d, cy), Offset(cx + d, cy), sw, StrokeCap.Butt)
                drawLine(color, Offset(cx, cy - d), Offset(cx, cy + d), sw, StrokeCap.Butt)
                drawLine(color, Offset(cx - diag, cy - diag), Offset(cx + diag, cy + diag), sw, StrokeCap.Butt)
                drawLine(color, Offset(cx + diag, cy - diag), Offset(cx - diag, cy + diag), sw, StrokeCap.Butt)
            }

            FlipGlyph.PLAY -> {
                val p = Path().apply {
                    moveTo(w * 0.28f, h * 0.18f)
                    lineTo(w * 0.82f, h * 0.50f)
                    lineTo(w * 0.28f, h * 0.82f)
                    close()
                }
                drawPath(p, color)
            }

            FlipGlyph.PAUSE -> {
                val barW = w * 0.20f
                drawRect(color, Offset(w * 0.23f, h * 0.20f), Size(barW, h * 0.60f))
                drawRect(color, Offset(w * 0.57f, h * 0.20f), Size(barW, h * 0.60f))
            }

            FlipGlyph.SKIP_PREV -> {
                drawRect(color, Offset(w * 0.18f, h * 0.22f), Size(w * 0.12f, h * 0.56f))
                val p = Path().apply {
                    moveTo(w * 0.80f, h * 0.22f)
                    lineTo(w * 0.36f, h * 0.50f)
                    lineTo(w * 0.80f, h * 0.78f)
                    close()
                }
                drawPath(p, color)
            }

            FlipGlyph.SKIP_NEXT -> {
                val p = Path().apply {
                    moveTo(w * 0.20f, h * 0.22f)
                    lineTo(w * 0.64f, h * 0.50f)
                    lineTo(w * 0.20f, h * 0.78f)
                    close()
                }
                drawPath(p, color)
                drawRect(color, Offset(w * 0.70f, h * 0.22f), Size(w * 0.12f, h * 0.56f))
            }

            FlipGlyph.CAMERA -> {
                drawRoundRect(
                    color = color,
                    topLeft = Offset(w * 0.12f, h * 0.28f),
                    size = Size(w * 0.76f, h * 0.54f),
                    cornerRadius = CornerRadius(w * 0.10f, w * 0.10f),
                    style = strokeSquare
                )
                drawCircle(color, radius = w * 0.14f, center = Offset(w * 0.50f, h * 0.55f), style = strokeSquare)
                drawRect(color, Offset(w * 0.34f, h * 0.15f), Size(w * 0.32f, h * 0.13f))
            }

            FlipGlyph.TORCH -> {
                val p = Path().apply {
                    moveTo(w * 0.56f, h * 0.10f)
                    lineTo(w * 0.22f, h * 0.54f)
                    lineTo(w * 0.48f, h * 0.54f)
                    lineTo(w * 0.40f, h * 0.90f)
                    lineTo(w * 0.78f, h * 0.46f)
                    lineTo(w * 0.52f, h * 0.46f)
                    close()
                }
                drawPath(p, color)
            }

            FlipGlyph.FOLD -> {
                val p = Path().apply {
                    moveTo(w * 0.18f, h * 0.18f)
                    lineTo(w * 0.82f, h * 0.18f)
                    lineTo(w * 0.82f, h * 0.45f)
                    lineTo(w * 0.18f, h * 0.45f)
                    close()
                    moveTo(w * 0.18f, h * 0.55f)
                    lineTo(w * 0.82f, h * 0.55f)
                    lineTo(w * 0.82f, h * 0.82f)
                    lineTo(w * 0.18f, h * 0.82f)
                    close()
                }
                drawPath(p, color, style = strokeSquare)
            }

            FlipGlyph.DICE_SHUFFLE -> {
                drawRoundRect(
                    color = color,
                    topLeft = Offset(w * 0.14f, h * 0.14f),
                    size = Size(w * 0.72f, h * 0.72f),
                    cornerRadius = CornerRadius(w * 0.16f, w * 0.16f),
                    style = strokeSquare
                )
                val pipR = sw * 0.58f
                drawCircle(color, pipR, Offset(w * 0.34f, h * 0.34f))
                drawCircle(color, pipR, Offset(w * 0.66f, h * 0.34f))
                drawCircle(color, pipR, Offset(w * 0.50f, h * 0.50f))
                drawCircle(color, pipR, Offset(w * 0.34f, h * 0.66f))
                drawCircle(color, pipR, Offset(w * 0.66f, h * 0.66f))
            }

            FlipGlyph.UNDO -> {
                val p = Path().apply {
                    moveTo(w * 0.42f, h * 0.22f)
                    lineTo(w * 0.18f, h * 0.42f)
                    lineTo(w * 0.42f, h * 0.62f)
                }
                drawPath(p, color, style = strokeSquare)
                val arc = Path().apply {
                    moveTo(w * 0.22f, h * 0.42f)
                    lineTo(w * 0.64f, h * 0.42f)
                    quadraticTo(w * 0.84f, h * 0.42f, w * 0.84f, h * 0.62f)
                    quadraticTo(w * 0.84f, h * 0.80f, w * 0.62f, h * 0.80f)
                    lineTo(w * 0.32f, h * 0.80f)
                }
                drawPath(arc, color, style = strokeSquare)
            }

            FlipGlyph.REDO -> {
                val p = Path().apply {
                    moveTo(w * 0.58f, h * 0.22f)
                    lineTo(w * 0.82f, h * 0.42f)
                    lineTo(w * 0.58f, h * 0.62f)
                }
                drawPath(p, color, style = strokeSquare)
                val arc = Path().apply {
                    moveTo(w * 0.78f, h * 0.42f)
                    lineTo(w * 0.36f, h * 0.42f)
                    quadraticTo(w * 0.16f, h * 0.42f, w * 0.16f, h * 0.62f)
                    quadraticTo(w * 0.16f, h * 0.80f, w * 0.38f, h * 0.80f)
                    lineTo(w * 0.68f, h * 0.80f)
                }
                drawPath(arc, color, style = strokeSquare)
            }

            FlipGlyph.SETTINGS -> {
                drawCircle(color, radius = w * 0.19f, center = Offset(w * 0.5f, h * 0.5f), style = strokeSquare)
                for (i in 0 until 6) {
                    val ang = (i * kotlin.math.PI / 3.0).toFloat()
                    val r1 = w * 0.29f
                    val r2 = w * 0.42f
                    drawLine(
                        color = color,
                        start = Offset(w * 0.5f + kotlin.math.cos(ang) * r1, h * 0.5f + kotlin.math.sin(ang) * r1),
                        end = Offset(w * 0.5f + kotlin.math.cos(ang) * r2, h * 0.5f + kotlin.math.sin(ang) * r2),
                        strokeWidth = sw * 1.1f,
                        cap = StrokeCap.Butt
                    )
                }
            }

            FlipGlyph.CLOCK -> {
                drawCircle(color, radius = w * 0.36f, center = Offset(w * 0.5f, h * 0.5f), style = strokeSquare)
                drawLine(color, Offset(w * 0.5f, h * 0.5f), Offset(w * 0.5f, h * 0.28f), sw, StrokeCap.Square)
                drawLine(color, Offset(w * 0.5f, h * 0.5f), Offset(w * 0.68f, h * 0.58f), sw, StrokeCap.Square)
            }

            FlipGlyph.NOTE -> {
                drawLine(color, Offset(w * 0.16f, h * 0.30f), Offset(w * 0.84f, h * 0.30f), sw, StrokeCap.Square)
                drawLine(color, Offset(w * 0.16f, h * 0.50f), Offset(w * 0.84f, h * 0.50f), sw, StrokeCap.Square)
                drawLine(color, Offset(w * 0.16f, h * 0.70f), Offset(w * 0.58f, h * 0.70f), sw, StrokeCap.Square)
            }
        }
    }
}
