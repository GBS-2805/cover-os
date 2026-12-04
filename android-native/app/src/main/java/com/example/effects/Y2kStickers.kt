package com.example.effects

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.faces.Y2kStickerKind
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Pure Jetpack Compose Canvas vector Y2K emblems inspired by Futuristic Y2K Vector
 * & Y2K Stickers packs: wireframe globes, acid starbursts, cyber 4-point sparks,
 * orbital barbed rings, targeting reticles, and Y2K pill stamps.
 */
@Composable
fun Y2kStickerBadge(
    kind: Y2kStickerKind,
    tint: Color = Color(0xFFF5F5F7),
    accentTint: Color = Color(0xFF39D2E6),
    size: Dp = 36.dp,
    modifier: Modifier = Modifier
) {
    if (kind == Y2kStickerKind.NONE) return

    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val cx = w * 0.5f
        val cy = h * 0.5f
        val r = minOf(w, h) * 0.43f
        val sw = (minOf(w, h) * 0.065f).coerceAtLeast(1.4f)
        val stroke = Stroke(width = sw, cap = StrokeCap.Round, join = StrokeJoin.Round)

        when (kind) {
            Y2kStickerKind.NONE -> Unit

            Y2kStickerKind.CHROME_GLOBE -> {
                val fill = Brush.linearGradient(
                    colors = listOf(Color.White, accentTint, Color(0xFFE467C8), Color.White)
                )
                drawCircle(color = tint, radius = r, center = Offset(cx, cy), style = stroke)
                // Latitude rings
                drawOval(
                    color = tint,
                    topLeft = Offset(cx - r * 0.96f, cy - r * 0.42f),
                    size = Size(r * 1.92f, r * 0.84f),
                    style = stroke
                )
                // Longitude meridians
                drawOval(
                    color = tint,
                    topLeft = Offset(cx - r * 0.42f, cy - r * 0.96f),
                    size = Size(r * 0.84f, r * 1.92f),
                    style = stroke
                )
                // Diagonal orbital swoop ring
                rotate(-24f, Offset(cx, cy)) {
                    drawOval(
                        brush = fill,
                        topLeft = Offset(cx - r * 1.12f, cy - r * 0.24f),
                        size = Size(r * 2.24f, r * 0.48f),
                        style = Stroke(width = sw * 1.15f)
                    )
                }
            }

            Y2kStickerKind.ACID_STAR -> {
                val points = 12
                val path = Path()
                for (i in 0 until points * 2) {
                    val ang = (i * PI / points).toFloat()
                    val rad = if (i % 2 == 0) r * 1.04f else r * 0.42f
                    val px = cx + cos(ang) * rad
                    val py = cy + sin(ang) * rad
                    if (i == 0) path.moveTo(px, py) else path.lineTo(px, py)
                }
                path.close()
                drawPath(
                    path = path,
                    brush = Brush.radialGradient(
                        colors = listOf(Color.White, accentTint, Color(0xFFE467C8)),
                        center = Offset(cx, cy),
                        radius = r
                    )
                )
                drawCircle(color = Color(0xFF0A0B0D), radius = r * 0.22f, center = Offset(cx, cy))
            }

            Y2kStickerKind.CYBER_SPARK -> {
                val p = Path().apply {
                    moveTo(cx, cy - r)
                    quadraticTo(cx, cy, cx + r, cy)
                    quadraticTo(cx, cy, cx, cy + r)
                    quadraticTo(cx, cy, cx - r, cy)
                    quadraticTo(cx, cy, cx, cy - r)
                    close()
                }
                drawPath(p, tint)
                drawCircle(
                    color = accentTint,
                    radius = r * 0.20f,
                    center = Offset(cx + r * 0.56f, cy - r * 0.56f)
                )
                drawOval(
                    color = tint.copy(alpha = 0.72f),
                    topLeft = Offset(cx - r * 0.85f, cy - r * 0.34f),
                    size = Size(r * 1.7f, r * 0.68f),
                    style = Stroke(width = sw * 0.85f)
                )
            }

            Y2kStickerKind.BARBED_OVAL -> {
                rotate(-18f, Offset(cx, cy)) {
                    drawOval(
                        color = tint,
                        topLeft = Offset(cx - r, cy - r * 0.54f),
                        size = Size(r * 2f, r * 1.08f),
                        style = stroke
                    )
                    for (i in 0 until 8) {
                        val a = (i * PI * 2 / 8).toFloat()
                        val sx = cx + cos(a) * r * 0.92f
                        val sy = cy + sin(a) * r * 0.50f
                        val ex = cx + cos(a) * r * 1.18f
                        val ey = cy + sin(a) * r * 0.75f
                        drawLine(accentTint, Offset(sx, sy), Offset(ex, ey), strokeWidth = sw * 1.1f, cap = StrokeCap.Round)
                    }
                }
            }

            Y2kStickerKind.TARGET_RETICLE -> {
                drawCircle(tint, radius = r * 0.82f, center = Offset(cx, cy), style = stroke)
                drawCircle(accentTint, radius = r * 0.34f, center = Offset(cx, cy), style = stroke)
                drawLine(tint, Offset(cx - r * 1.05f, cy), Offset(cx - r * 0.48f, cy), sw, StrokeCap.Round)
                drawLine(tint, Offset(cx + r * 0.48f, cy), Offset(cx + r * 1.05f, cy), sw, StrokeCap.Round)
                drawLine(tint, Offset(cx, cy - r * 1.05f), Offset(cx, cy - r * 0.48f), sw, StrokeCap.Round)
                drawLine(tint, Offset(cx, cy + r * 0.48f), Offset(cx, cy + r * 1.05f), sw, StrokeCap.Round)
            }

            Y2kStickerKind.PILL_STAMP -> {
                drawRoundRect(
                    brush = Brush.linearGradient(listOf(accentTint, Color(0xFFE467C8))),
                    topLeft = Offset(w * 0.08f, h * 0.24f),
                    size = Size(w * 0.84f, h * 0.52f),
                    cornerRadius = CornerRadius(h * 0.26f, h * 0.26f)
                )
                drawRoundRect(
                    color = tint,
                    topLeft = Offset(w * 0.13f, h * 0.29f),
                    size = Size(w * 0.74f, h * 0.42f),
                    cornerRadius = CornerRadius(h * 0.21f, h * 0.21f),
                    style = Stroke(width = sw * 0.75f)
                )
                drawCircle(tint, radius = r * 0.16f, center = Offset(cx - r * 0.38f, cy))
                drawCircle(tint, radius = r * 0.16f, center = Offset(cx, cy))
                drawCircle(tint, radius = r * 0.16f, center = Offset(cx + r * 0.38f, cy))
            }
        }
    }
}
