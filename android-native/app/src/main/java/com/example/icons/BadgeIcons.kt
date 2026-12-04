package com.example.icons

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.theme.FlipTheme
import kotlinx.serialization.Serializable
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

@Serializable
enum class BadgeShape(val label: String) {
    CIRCLE("Circle"),
    STARBURST("Starburst"),
    TICKET_STUB("Ticket"),
    DIAMOND("Diamond"),
    SCALLOP("Scallop"),
    OVAL("Oval")
}

@Serializable
enum class TraySymbol {
    PERSON,
    PIN,
    PULSE,
    BULB,
    MUSIC,
    CAMERA,
    MENU,
    SUN,
    FLOWER,
    GLOBE,
    EYE,
    HEART,
    PENCIL,
    MUSHROOM,
    PHONE,
    MAIL,
    TERMINAL,
    CLOCK
}

/**
 * BADGE icons: app icons as tactile two-tone stickers in varied shapes
 * (circle, starburst, ticket stub with perforated edge, diamond, scallop, oval).
 */
@Composable
fun BadgeIcon(
    shape: BadgeShape,
    symbol: TraySymbol,
    modifier: Modifier = Modifier,
    size: Dp = 54.dp,
    badgeColor: Color = FlipTheme.look.accent,
    glyphColor: Color = FlipTheme.look.inkOnAccent
) {
    Box(
        modifier = modifier.size(size),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = this.size.width
            val h = this.size.height
            val cx = w / 2f
            val cy = h / 2f
            val r = min(w, h) * 0.45f

            when (shape) {
                BadgeShape.CIRCLE -> {
                    drawCircle(color = badgeColor, radius = r, center = Offset(cx, cy))
                }

                BadgeShape.STARBURST -> {
                    val points = 16
                    val outerR = r * 1.04f
                    val innerR = r * 0.80f
                    val p = Path().apply {
                        for (i in 0 until points * 2) {
                            val angle = (i * PI / points).toFloat()
                            val rad = if (i % 2 == 0) outerR else innerR
                            val x = cx + cos(angle) * rad
                            val y = cy + sin(angle) * rad
                            if (i == 0) moveTo(x, y) else lineTo(x, y)
                        }
                        close()
                    }
                    drawPath(p, badgeColor)
                }

                BadgeShape.TICKET_STUB -> {
                    val left = w * 0.08f
                    val right = w * 0.92f
                    val top = h * 0.22f
                    val bottom = h * 0.78f
                    val notches = 5
                    val stepY = (bottom - top) / notches
                    val notchR = stepY * 0.26f
                    val p = Path().apply {
                        moveTo(left + 4f, top)
                        lineTo(right - 4f, top)
                        lineTo(right, top + 4f)
                        for (i in 0 until notches) {
                            val ny = top + (i + 0.5f) * stepY
                            lineTo(right, ny - notchR)
                            arcTo(
                                Rect(right - notchR, ny - notchR, right + notchR, ny + notchR),
                                startAngleDegrees = -90f,
                                sweepAngleDegrees = -180f,
                                forceMoveTo = false
                            )
                            lineTo(right, ny + notchR)
                        }
                        lineTo(right, bottom - 4f)
                        lineTo(right - 4f, bottom)
                        lineTo(left + 4f, bottom)
                        lineTo(left, bottom - 4f)
                        for (i in notches - 1 downTo 0) {
                            val ny = top + (i + 0.5f) * stepY
                            lineTo(left, ny + notchR)
                            arcTo(
                                Rect(left - notchR, ny - notchR, left + notchR, ny + notchR),
                                startAngleDegrees = 90f,
                                sweepAngleDegrees = -180f,
                                forceMoveTo = false
                            )
                            lineTo(left, ny - notchR)
                        }
                        lineTo(left, top + 4f)
                        close()
                    }
                    drawPath(p, badgeColor)
                }

                BadgeShape.DIAMOND -> {
                    rotate(degrees = 45f, pivot = Offset(cx, cy)) {
                        val side = r * 1.44f
                        drawRoundRect(
                            color = badgeColor,
                            topLeft = Offset(cx - side / 2f, cy - side / 2f),
                            size = Size(side, side),
                            cornerRadius = CornerRadius(side * 0.24f, side * 0.24f)
                        )
                    }
                }

                BadgeShape.SCALLOP -> {
                    val lobes = 12
                    val lobeOrbit = r * 0.77f
                    val lobeR = r * 0.28f
                    drawCircle(color = badgeColor, radius = r * 0.80f, center = Offset(cx, cy))
                    for (i in 0 until lobes) {
                        val a = (i / lobes.toFloat()) * 2f * PI.toFloat()
                        drawCircle(
                            color = badgeColor,
                            radius = lobeR,
                            center = Offset(cx + cos(a) * lobeOrbit, cy + sin(a) * lobeOrbit)
                        )
                    }
                }

                BadgeShape.OVAL -> {
                    val ovalW = w * 0.90f
                    val ovalH = h * 0.64f
                    drawOval(
                        color = badgeColor,
                        topLeft = Offset(cx - ovalW / 2f, cy - ovalH / 2f),
                        size = Size(ovalW, ovalH)
                    )
                }
            }

            // Centered symbol in glyphColor
            drawSymbol(
                symbol = symbol,
                color = glyphColor,
                center = Offset(cx, cy),
                boxSize = r * 1.05f,
                strokeWidth = (min(w, h) * 0.052f).coerceAtLeast(1.4f)
            )
        }
    }
}

/**
 * Thin line icon strictly for inside the Cover Face Icon Tray block (per design mockup).
 */
@Composable
fun ThinTrayIcon(
    symbol: TraySymbol,
    modifier: Modifier = Modifier,
    size: Dp = 18.dp,
    color: Color = FlipTheme.look.ink
) {
    Canvas(modifier = modifier.size(size)) {
        val dim = min(this.size.width, this.size.height)
        drawSymbol(
            symbol = symbol,
            color = color,
            center = Offset(this.size.width / 2f, this.size.height / 2f),
            boxSize = dim * 0.82f,
            strokeWidth = 1.45.dp.toPx()
        )
    }
}

private fun DrawScope.drawSymbol(
    symbol: TraySymbol,
    color: Color,
    center: Offset,
    boxSize: Float,
    strokeWidth: Float
) {
    val s = boxSize
    val l = center.x - s / 2f
    val t = center.y - s / 2f
    val stroke = Stroke(width = strokeWidth, cap = StrokeCap.Round, join = StrokeJoin.Round)

    when (symbol) {
        TraySymbol.PERSON -> {
            drawCircle(color, radius = s * 0.18f, center = Offset(center.x, t + s * 0.28f), style = stroke)
            val arc = Path().apply {
                moveTo(l + s * 0.16f, t + s * 0.86f)
                quadraticTo(center.x, t + s * 0.54f, l + s * 0.84f, t + s * 0.86f)
            }
            drawPath(arc, color, style = stroke)
        }

        TraySymbol.PIN -> {
            val pin = Path().apply {
                moveTo(center.x, t + s * 0.90f)
                quadraticTo(l + s * 0.16f, t + s * 0.54f, l + s * 0.20f, t + s * 0.34f)
                arcTo(
                    Rect(l + s * 0.20f, t + s * 0.08f, l + s * 0.80f, t + s * 0.62f),
                    180f,
                    180f,
                    false
                )
                quadraticTo(l + s * 0.84f, t + s * 0.54f, center.x, t + s * 0.90f)
            }
            drawPath(pin, color, style = stroke)
            drawCircle(color, radius = s * 0.08f, center = Offset(center.x, t + s * 0.34f), style = stroke)
        }

        TraySymbol.PULSE -> {
            val p = Path().apply {
                moveTo(l + s * 0.06f, center.y)
                lineTo(l + s * 0.28f, center.y)
                lineTo(l + s * 0.40f, t + s * 0.18f)
                lineTo(l + s * 0.58f, t + s * 0.82f)
                lineTo(l + s * 0.72f, center.y)
                lineTo(l + s * 0.94f, center.y)
            }
            drawPath(p, color, style = stroke)
        }

        TraySymbol.BULB -> {
            drawCircle(color, radius = s * 0.24f, center = Offset(center.x, t + s * 0.38f), style = stroke)
            drawLine(color, Offset(center.x - s * 0.12f, t + s * 0.74f), Offset(center.x + s * 0.12f, t + s * 0.74f), strokeWidth, StrokeCap.Round)
            drawLine(color, Offset(center.x - s * 0.08f, t + s * 0.86f), Offset(center.x + s * 0.08f, t + s * 0.86f), strokeWidth, StrokeCap.Round)
        }

        TraySymbol.MUSIC -> {
            drawCircle(color, radius = s * 0.13f, center = Offset(l + s * 0.34f, t + s * 0.74f), style = stroke)
            val p = Path().apply {
                moveTo(l + s * 0.47f, t + s * 0.74f)
                lineTo(l + s * 0.47f, t + s * 0.18f)
                lineTo(l + s * 0.78f, t + s * 0.28f)
            }
            drawPath(p, color, style = stroke)
        }

        TraySymbol.CAMERA -> {
            drawRoundRect(
                color = color,
                topLeft = Offset(l + s * 0.10f, t + s * 0.26f),
                size = Size(s * 0.80f, s * 0.54f),
                cornerRadius = CornerRadius(s * 0.12f, s * 0.12f),
                style = stroke
            )
            drawCircle(color, radius = s * 0.15f, center = Offset(center.x, t + s * 0.53f), style = stroke)
        }

        TraySymbol.MENU -> {
            drawLine(color, Offset(l + s * 0.14f, t + s * 0.28f), Offset(l + s * 0.86f, t + s * 0.28f), strokeWidth, StrokeCap.Round)
            drawLine(color, Offset(l + s * 0.14f, t + s * 0.50f), Offset(l + s * 0.86f, t + s * 0.50f), strokeWidth, StrokeCap.Round)
            drawLine(color, Offset(l + s * 0.14f, t + s * 0.72f), Offset(l + s * 0.86f, t + s * 0.72f), strokeWidth, StrokeCap.Round)
        }

        TraySymbol.SUN -> {
            drawCircle(color, radius = s * 0.20f, center = center, style = stroke)
            for (i in 0 until 8) {
                val a = (i * PI / 4.0).toFloat()
                val r1 = s * 0.32f
                val r2 = s * 0.44f
                drawLine(
                    color,
                    Offset(center.x + cos(a) * r1, center.y + sin(a) * r1),
                    Offset(center.x + cos(a) * r2, center.y + sin(a) * r2),
                    strokeWidth,
                    StrokeCap.Round
                )
            }
        }

        TraySymbol.FLOWER -> {
            drawCircle(color, radius = s * 0.22f, center = Offset(center.x, t + s * 0.30f), style = stroke)
            drawLine(color, Offset(center.x, t + s * 0.52f), Offset(center.x, t + s * 0.88f), strokeWidth, StrokeCap.Round)
            val leaves = Path().apply {
                moveTo(l + s * 0.22f, t + s * 0.68f)
                quadraticTo(center.x, t + s * 0.84f, l + s * 0.78f, t + s * 0.68f)
            }
            drawPath(leaves, color, style = stroke)
        }

        TraySymbol.GLOBE -> {
            drawCircle(color, radius = s * 0.38f, center = center, style = stroke)
            drawOval(color, topLeft = Offset(center.x - s * 0.18f, center.y - s * 0.38f), size = Size(s * 0.36f, s * 0.76f), style = stroke)
            drawLine(color, Offset(center.x - s * 0.38f, center.y), Offset(center.x + s * 0.38f, center.y), strokeWidth, StrokeCap.Round)
        }

        TraySymbol.EYE -> {
            val eye = Path().apply {
                moveTo(l + s * 0.08f, center.y)
                quadraticTo(center.x, t + s * 0.14f, l + s * 0.92f, center.y)
                quadraticTo(center.x, t + s * 0.86f, l + s * 0.08f, center.y)
            }
            drawPath(eye, color, style = stroke)
            drawCircle(color, radius = s * 0.13f, center = center, style = stroke)
        }

        TraySymbol.HEART -> {
            val heart = Path().apply {
                moveTo(center.x, t + s * 0.82f)
                cubicTo(l + s * 0.08f, t + s * 0.56f, l + s * 0.12f, t + s * 0.18f, center.x, t + s * 0.34f)
                cubicTo(l + s * 0.88f, t + s * 0.18f, l + s * 0.92f, t + s * 0.56f, center.x, t + s * 0.82f)
            }
            drawPath(heart, color, style = stroke)
        }

        TraySymbol.PENCIL -> {
            val p = Path().apply {
                moveTo(l + s * 0.22f, t + s * 0.78f)
                lineTo(l + s * 0.28f, t + s * 0.56f)
                lineTo(l + s * 0.70f, t + s * 0.16f)
                lineTo(l + s * 0.84f, t + s * 0.30f)
                lineTo(l + s * 0.42f, t + s * 0.70f)
                close()
            }
            drawPath(p, color, style = stroke)
        }

        TraySymbol.MUSHROOM -> {
            val cap = Path().apply {
                moveTo(l + s * 0.16f, t + s * 0.50f)
                quadraticTo(center.x, t + s * 0.12f, l + s * 0.84f, t + s * 0.50f)
                close()
            }
            drawPath(cap, color, style = stroke)
            drawRoundRect(
                color = color,
                topLeft = Offset(center.x - s * 0.12f, t + s * 0.50f),
                size = Size(s * 0.24f, s * 0.34f),
                cornerRadius = CornerRadius(s * 0.06f, s * 0.06f),
                style = stroke
            )
        }

        TraySymbol.PHONE -> {
            val p = Path().apply {
                moveTo(l + s * 0.24f, t + s * 0.20f)
                quadraticTo(l + s * 0.24f, t + s * 0.76f, l + s * 0.80f, t + s * 0.76f)
            }
            drawPath(p, color, style = stroke)
            drawCircle(color, radius = s * 0.10f, center = Offset(l + s * 0.28f, t + s * 0.26f), style = stroke)
            drawCircle(color, radius = s * 0.10f, center = Offset(l + s * 0.74f, t + s * 0.72f), style = stroke)
        }

        TraySymbol.MAIL -> {
            drawRoundRect(
                color = color,
                topLeft = Offset(l + s * 0.12f, t + s * 0.24f),
                size = Size(s * 0.76f, s * 0.52f),
                cornerRadius = CornerRadius(s * 0.10f, s * 0.10f),
                style = stroke
            )
            val flap = Path().apply {
                moveTo(l + s * 0.14f, t + s * 0.28f)
                lineTo(center.x, t + s * 0.54f)
                lineTo(l + s * 0.86f, t + s * 0.28f)
            }
            drawPath(flap, color, style = stroke)
        }

        TraySymbol.TERMINAL -> {
            val chevron = Path().apply {
                moveTo(l + s * 0.20f, t + s * 0.30f)
                lineTo(l + s * 0.46f, center.y)
                lineTo(l + s * 0.20f, t + s * 0.70f)
            }
            drawPath(chevron, color, style = stroke)
            drawLine(color, Offset(l + s * 0.54f, t + s * 0.70f), Offset(l + s * 0.84f, t + s * 0.70f), strokeWidth, StrokeCap.Round)
        }

        TraySymbol.CLOCK -> {
            drawCircle(color, radius = s * 0.38f, center = center, style = stroke)
            drawLine(color, center, Offset(center.x, center.y - s * 0.22f), strokeWidth, StrokeCap.Round)
            drawLine(color, center, Offset(center.x + s * 0.18f, center.y + s * 0.08f), strokeWidth, StrokeCap.Round)
        }
    }
}
