package com.example.effects

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import com.example.theme.FlipTheme
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

/**
 * 5x7 dot-matrix glyph table (5 bits wide per row, 7 rows tall).
 */
private object DotFont5x7 {
    val glyphs: Map<Char, IntArray> = mapOf(
        '0' to intArrayOf(0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110),
        '1' to intArrayOf(0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110),
        '2' to intArrayOf(0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111),
        '3' to intArrayOf(0b11110, 0b00001, 0b00001, 0b01110, 0b00001, 0b00001, 0b11110),
        '4' to intArrayOf(0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010),
        '5' to intArrayOf(0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110),
        '6' to intArrayOf(0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110),
        '7' to intArrayOf(0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000),
        '8' to intArrayOf(0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110),
        '9' to intArrayOf(0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100),
        ':' to intArrayOf(0b00000, 0b00100, 0b00100, 0b00000, 0b00100, 0b00100, 0b00000),
        '.' to intArrayOf(0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00100, 0b00100),
        '-' to intArrayOf(0b00000, 0b00000, 0b00000, 0b01110, 0b00000, 0b00000, 0b00000),
        '+' to intArrayOf(0b00000, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0b00000),
        '%' to intArrayOf(0b11001, 0b11010, 0b00010, 0b00100, 0b01000, 0b01011, 0b10011),
        '/' to intArrayOf(0b00001, 0b00010, 0b00010, 0b00100, 0b01000, 0b01000, 0b10000),
        '!' to intArrayOf(0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00000, 0b00100),
        '?' to intArrayOf(0b01110, 0b10001, 0b00010, 0b00100, 0b00100, 0b00000, 0b00100),
        '°' to intArrayOf(0b01100, 0b10010, 0b10010, 0b01100, 0b00000, 0b00000, 0b00000),
        'A' to intArrayOf(0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001),
        'B' to intArrayOf(0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110),
        'C' to intArrayOf(0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110),
        'D' to intArrayOf(0b11100, 0b10010, 0b10001, 0b10001, 0b10001, 0b10010, 0b11100),
        'E' to intArrayOf(0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111),
        'F' to intArrayOf(0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000),
        'G' to intArrayOf(0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01111),
        'H' to intArrayOf(0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001),
        'I' to intArrayOf(0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110),
        'J' to intArrayOf(0b00111, 0b00010, 0b00010, 0b00010, 0b10010, 0b10010, 0b01100),
        'K' to intArrayOf(0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001),
        'L' to intArrayOf(0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111),
        'M' to intArrayOf(0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001),
        'N' to intArrayOf(0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001),
        'O' to intArrayOf(0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110),
        'P' to intArrayOf(0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000),
        'Q' to intArrayOf(0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b10010, 0b01101),
        'R' to intArrayOf(0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001),
        'S' to intArrayOf(0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110),
        'T' to intArrayOf(0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100),
        'U' to intArrayOf(0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110),
        'V' to intArrayOf(0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100),
        'W' to intArrayOf(0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b11011, 0b10001),
        'X' to intArrayOf(0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001),
        'Y' to intArrayOf(0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100),
        'Z' to intArrayOf(0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111),
        ' ' to intArrayOf(0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00000, 0b00000)
    )

    fun glyph(c: Char): IntArray = glyphs[c.uppercaseChar()] ?: glyphs[' ']!!
}

/**
 * Form 1: Dot-matrix DIGITS for the clock (e.g. "22:05", "4:17"), drawn purely as filled circles.
 * Optionally renders the full inactive dot-matrix grid behind active digits like the cover mockup.
 */
@Composable
fun DotMatrixClock(
    timeText: String,
    modifier: Modifier = Modifier,
    activeColor: Color = FlipTheme.look.ink,
    inactiveColor: Color = FlipTheme.look.inkSubtle,
    showMatrixGrid: Boolean = true,
    dotFillRatio: Float = 0.78f
) {
    val clean = timeText.ifBlank { "00:00" }
    Canvas(modifier = modifier.clipToBounds()) {
        val w = size.width
        val h = size.height
        if (w <= 0f || h <= 0f) return@Canvas

        val safeW = w * 0.96f
        val safeH = h * 0.92f

        // Each char: 5 cols wide (colon is 3 cols wide) + 1 col spacing
        val charWidths = clean.map { if (it == ':') 3 else 5 }
        val totalGlyphCols = charWidths.sum() + (clean.length - 1).coerceAtLeast(0)
        val totalCols = if (showMatrixGrid) totalGlyphCols + 2 else totalGlyphCols
        val totalRows = if (showMatrixGrid) 9 else 7

        val cellW = safeW / totalCols.toFloat()
        val cellH = safeH / totalRows.toFloat()
        val cell = min(cellW, cellH)
        val radius = (cell * dotFillRatio) / 2f

        val gridW = totalCols * cell
        val gridH = totalRows * cell
        val originX = (w - gridW) / 2f + cell / 2f
        val originY = (h - gridH) / 2f + cell / 2f

        val rowOffset = if (showMatrixGrid) 1 else 0
        val colOffset = if (showMatrixGrid) 1 else 0

        val activeMask = Array(totalRows) { BooleanArray(totalCols) }
        var cursorCol = colOffset
        clean.forEachIndexed { idx, ch ->
            val rows = DotFont5x7.glyph(ch)
            if (ch == ':') {
                for (r in 0 until 7) {
                    val isDot = ((rows[r] shr 2) and 1) == 1
                    if (isDot) activeMask[r + rowOffset][cursorCol + 1] = true
                }
                cursorCol += 3
            } else {
                for (r in 0 until 7) {
                    val bits = rows[r]
                    for (c in 0 until 5) {
                        val isOn = ((bits shr (4 - c)) and 1) == 1
                        if (isOn) activeMask[r + rowOffset][cursorCol + c] = true
                    }
                }
                cursorCol += 5
            }
            if (idx < clean.lastIndex) cursorCol += 1
        }

        for (r in 0 until totalRows) {
            for (c in 0 until totalCols) {
                val isActive = activeMask[r][c]
                if (!isActive && !showMatrixGrid) continue
                drawCircle(
                    color = if (isActive) activeColor else inactiveColor.copy(alpha = 0.28f),
                    radius = radius,
                    center = Offset(originX + c * cell, originY + r * cell)
                )
            }
        }
    }
}

/**
 * Form 2: 5x7 Dot-matrix FONT for multi-line messages ("GOOD MORNING", "TIME TO AIR OUT THE ROOM").
 */
@Composable
fun DotMatrixText(
    text: String,
    modifier: Modifier = Modifier,
    activeColor: Color = FlipTheme.look.ink,
    inactiveColor: Color = FlipTheme.look.inkSubtle,
    showInactiveDots: Boolean = false,
    dotFillRatio: Float = 0.72f
) {
    val lines = text.uppercase().split("\n").filter { it.isNotEmpty() }.ifEmpty { listOf(" ") }
    Canvas(modifier = modifier.clipToBounds()) {
        val w = size.width
        val h = size.height
        if (w <= 0f || h <= 0f) return@Canvas

        val maxCols = lines.maxOf { line ->
            line.length * 5 + (line.length - 1).coerceAtLeast(0)
        }.coerceAtLeast(1)
        val totalRows = lines.size * 7 + (lines.size - 1) * 2

        val cell = min((w * 0.96f) / maxCols.toFloat(), (h * 0.92f) / totalRows.toFloat())
        val radius = (cell * dotFillRatio) / 2f

        val totalH = totalRows * cell
        val startY = (h - totalH) / 2f + cell / 2f

        lines.forEachIndexed { lineIdx, line ->
            val lineCols = line.length * 5 + (line.length - 1).coerceAtLeast(0)
            val lineW = lineCols * cell
            val startX = (w - lineW) / 2f + cell / 2f
            val rowBase = lineIdx * 9

            line.forEachIndexed { charIdx, ch ->
                val glyph = DotFont5x7.glyph(ch)
                val colBase = charIdx * 6
                for (r in 0 until 7) {
                    val bits = glyph[r]
                    for (c in 0 until 5) {
                        val on = ((bits shr (4 - c)) and 1) == 1
                        if (!on && !showInactiveDots) continue
                        drawCircle(
                            color = if (on) activeColor else inactiveColor.copy(alpha = 0.2f),
                            radius = radius,
                            center = Offset(
                                startX + (colBase + c) * cell,
                                startY + (rowBase + r) * cell
                            )
                        )
                    }
                }
            }
        }
    }
}

enum class HalftoneSymbol {
    SUN,
    CLOUD_WAVE,
    RADIAL_ORB,
    CIRCLE_RING
}

/**
 * Form 3: HALFTONE fields where dot size varies by brightness to draw weather & ambient symbols.
 */
@Composable
fun DotMatrixHalftone(
    symbol: HalftoneSymbol,
    modifier: Modifier = Modifier,
    dotColor: Color = FlipTheme.look.ink,
    secondaryColor: Color = FlipTheme.look.accent,
    cols: Int = 15,
    rows: Int = 15
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        if (w <= 0f || h <= 0f) return@Canvas

        val cellX = w / cols.toFloat()
        val cellY = h / rows.toFloat()
        val maxR = min(cellX, cellY) * 0.42f

        when (symbol) {
            HalftoneSymbol.SUN -> {
                val cx = (cols - 1) / 2f
                val cy = (rows - 1) / 2f
                val coreRadius = min(cols, rows) * 0.28f
                for (r in 0 until rows) {
                    for (c in 0 until cols) {
                        val d = hypot(c - cx, r - cy)
                        val brightness = when {
                            d <= coreRadius -> 1f - (d / coreRadius) * 0.25f
                            d in (coreRadius + 1.2f)..(coreRadius + 2.4f) -> {
                                // Ray burst dots at 8 compass angles
                                val angle = kotlin.math.atan2(r - cy, c - cx)
                                val ray = cos(angle * 8f)
                                if (ray > 0.72f) 0.72f else 0f
                            }
                            else -> 0f
                        }
                        if (brightness > 0.08f) {
                            drawCircle(
                                color = dotColor,
                                radius = maxR * brightness,
                                center = Offset((c + 0.5f) * cellX, (r + 0.5f) * cellY)
                            )
                        }
                    }
                }
            }

            HalftoneSymbol.RADIAL_ORB -> {
                val cx = (cols - 1) / 2f
                val cy = (rows - 1) / 2f
                val maxD = min(cols, rows) * 0.48f
                for (r in 0 until rows) {
                    for (c in 0 until cols) {
                        val d = hypot(c - cx, r - cy)
                        if (d <= maxD) {
                            val b = (1f - (d / maxD)).coerceIn(0.15f, 1f)
                            drawCircle(
                                color = secondaryColor,
                                radius = maxR * (0.28f + b * 0.7f),
                                center = Offset((c + 0.5f) * cellX, (r + 0.5f) * cellY)
                            )
                        }
                    }
                }
            }

            HalftoneSymbol.CLOUD_WAVE -> {
                for (r in 0 until rows) {
                    for (c in 0 until cols) {
                        val nx = c / (cols - 1f)
                        val ny = r / (rows - 1f)
                        val wave = sin(nx * PI.toFloat() * 1.4f + 0.4f) * 0.14f + 0.52f
                        val distFromBottom = (ny - (1f - wave)).coerceIn(0f, 1f)
                        val b = (distFromBottom * 1.35f).coerceIn(0f, 1f)
                        if (b > 0.12f) {
                            drawCircle(
                                color = dotColor,
                                radius = maxR * b * 0.85f,
                                center = Offset((c + 0.5f) * cellX, (r + 0.5f) * cellY)
                            )
                        }
                    }
                }
            }

            HalftoneSymbol.CIRCLE_RING -> {
                val cx = w / 2f
                val cy = h / 2f
                val ringR = min(w, h) * 0.34f
                val count = 10
                for (i in 0 until count) {
                    val a = (i / count.toFloat()) * (2f * PI.toFloat()) - PI.toFloat() / 2f
                    drawCircle(
                        color = dotColor,
                        radius = min(w, h) * 0.045f,
                        center = Offset(cx + cos(a) * ringR, cy + sin(a) * ringR)
                    )
                }
                drawCircle(
                    color = dotColor,
                    radius = min(w, h) * 0.045f,
                    center = Offset(cx, cy)
                )
            }
        }
    }
}
