package com.example.editor

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.res.ResourcesCompat
import com.example.R
import com.example.faces.PieceMotion
import com.example.faces.PieceTypeFinish
import com.example.faces.PieceTypeface
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import kotlin.math.PI
import kotlin.math.sin

/**
 * Renders oversized Lumen numerals (e.g. "04:17" or "04") across all typefaces
 * (System, Mono, Display, Serif, Cyber/Orbitron, Syne, Grunge/Rubik Distressed) and
 * all 8 finishes (Plain, Halftone, HaloRing, Chrome, Grunge, Acid Glow, Scanline, Outline).
 */
@Composable
fun LumenTypeDisplay(
    text: String,
    typeface: PieceTypeface,
    finish: PieceTypeFinish,
    dotPitch: Int = 3,
    sizeSp: Float = 54f,
    tintColor: Color = Color(0xFFF5F5F7),
    motion: PieceMotion = PieceMotion.STATIC,
    animateMotion: Boolean = true,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val resolvedTypeface = androidx.compose.runtime.remember(typeface) {
        when (typeface) {
            PieceTypeface.SYSTEM -> Typeface.create("sans-serif-light", Typeface.NORMAL)
            PieceTypeface.MONO -> ResourcesCompat.getFont(context, R.font.jetbrains_mono) ?: Typeface.MONOSPACE
            PieceTypeface.DISPLAY -> ResourcesCompat.getFont(context, R.font.space_grotesk) ?: Typeface.DEFAULT_BOLD
            PieceTypeface.CUSTOM -> ResourcesCompat.getFont(context, R.font.fraunces) ?: Typeface.SERIF
            PieceTypeface.Y2K -> ResourcesCompat.getFont(context, R.font.orbitron) ?: Typeface.DEFAULT_BOLD
            PieceTypeface.BRUTAL -> ResourcesCompat.getFont(context, R.font.syne) ?: Typeface.DEFAULT_BOLD
            PieceTypeface.DISTRESSED -> ResourcesCompat.getFont(context, R.font.rubik_distressed) ?: Typeface.DEFAULT_BOLD
        }
    }

    val motionModifier = if (animateMotion && motion != PieceMotion.STATIC) {
        val infinite = rememberInfiniteTransition(label = "pieceMotion")
        val phase by infinite.animateFloat(
            initialValue = 0f,
            targetValue = 1f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 2400),
                repeatMode = RepeatMode.Reverse
            ),
            label = "piecePhase"
        )
        when (motion) {
            PieceMotion.STATIC -> Modifier
            PieceMotion.PULSE -> Modifier.graphicsLayer {
                val s = 0.985f + phase * 0.03f
                scaleX = s
                scaleY = s
            }
            PieceMotion.DRIFT -> Modifier.graphicsLayer {
                translationX = (phase - 0.5f) * 6f
            }
            PieceMotion.FLICKER -> Modifier.alpha(if (phase > 0.88f) 0.72f else 1f)
            PieceMotion.WAVE -> Modifier.graphicsLayer {
                translationY = sin(phase * PI.toFloat() * 2f) * 3.5f
            }
            PieceMotion.BREATHE -> Modifier.alpha(0.78f + phase * 0.22f)
        }
    } else {
        Modifier
    }

    Canvas(modifier = modifier.then(motionModifier)) {
        if (size.width < 1f || size.height < 1f) return@Canvas
        val pxSize = sizeSp.sp.toPx()
        val pitch = (dotPitch.coerceIn(1, 8) * 2.1f).dp.toPx()
        val canvas = drawContext.canvas.nativeCanvas

        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.typeface = resolvedTypeface
            textSize = pxSize
            textAlign = Paint.Align.LEFT
        }
        val fm = paint.fontMetrics
        val baseline = (size.height - (fm.ascent + fm.descent)) / 2f

        when (finish) {
            PieceTypeFinish.PLAIN -> {
                paint.style = Paint.Style.FILL
                paint.color = tintColor.toArgb()
                canvas.drawText(text, 2f, baseline, paint)
            }

            PieceTypeFinish.OUTLINE -> {
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = (pxSize * 0.042f).coerceAtLeast(2.2f)
                paint.color = tintColor.toArgb()
                canvas.drawText(text, 2f, baseline, paint)
            }

            PieceTypeFinish.CHROME -> {
                val topY = baseline + fm.ascent
                val botY = baseline + fm.descent
                val shader = android.graphics.LinearGradient(
                    0f,
                    topY,
                    0f,
                    botY,
                    intArrayOf(
                        Color(0xFFFFFFFF).toArgb(),
                        Color(0xFFB8BDC7).toArgb(),
                        Color(0xFF393E47).toArgb(),
                        Color(0xFFF5F6F8).toArgb(),
                        Color(0xFF7B808A).toArgb()
                    ),
                    floatArrayOf(0f, 0.34f, 0.52f, 0.70f, 1f),
                    android.graphics.Shader.TileMode.CLAMP
                )
                paint.style = Paint.Style.FILL
                paint.shader = shader
                canvas.drawText(text, 2f, baseline, paint)
                paint.shader = null
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = 1.4f
                paint.color = Color.White.copy(alpha = 0.55f).toArgb()
                canvas.drawText(text, 2f, baseline, paint)
            }

            PieceTypeFinish.HALFTONE -> {
                drawMaskedHalftoneText(
                    canvas = canvas,
                    paint = paint,
                    text = text,
                    baseline = baseline,
                    tint = tintColor,
                    pitch = pitch,
                    width = size.width,
                    height = size.height,
                    scanlineOnly = false
                )
            }

            PieceTypeFinish.HALFTONE_OUTLINE -> {
                val haloPaint = Paint(paint).apply {
                    style = Paint.Style.STROKE
                    strokeWidth = (pxSize * 0.14f).coerceAtLeast(6f)
                    strokeJoin = Paint.Join.ROUND
                }
                val saveHalo = canvas.saveLayer(0f, 0f, size.width, size.height, null)
                haloPaint.color = tintColor.copy(alpha = 0.92f).toArgb()
                canvas.drawText(text, 2f, baseline, haloPaint)

                val maskW = size.width.toInt().coerceIn(1, 600)
                val maskH = size.height.toInt().coerceIn(1, 300)
                val maskBmp = getOrCreateHalftoneMask(maskW, maskH, (pitch * 0.85f).coerceAtLeast(5f), scanlineOnly = false, ringHalo = true)
                val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    xfermode = android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.DST_IN)
                }
                canvas.drawBitmap(maskBmp, null, android.graphics.RectF(0f, 0f, size.width, size.height), dotPaint)
                canvas.restoreToCount(saveHalo)

                paint.style = Paint.Style.FILL
                paint.color = Color(0xFF0A0B0D).toArgb()
                canvas.drawText(text, 2f, baseline, paint)

                paint.style = Paint.Style.STROKE
                paint.strokeWidth = (pxSize * 0.032f).coerceAtLeast(1.8f)
                paint.color = tintColor.toArgb()
                canvas.drawText(text, 2f, baseline, paint)
            }

            PieceTypeFinish.GRUNGE -> {
                paint.style = Paint.Style.FILL
                paint.color = Color(0x66060708).toArgb()
                canvas.drawText(text, 5f, baseline + 3f, paint)

                val saveLayer = canvas.saveLayer(0f, 0f, size.width, size.height, null)
                paint.style = Paint.Style.FILL
                paint.color = tintColor.toArgb()
                canvas.drawText(text, 2f, baseline, paint)

                val wInt = size.width.toInt().coerceIn(1, 560)
                val hInt = size.height.toInt().coerceIn(1, 260)
                val erodeBmp = getOrCreateGrungeErodeMask(wInt, hInt, text.hashCode())
                val dstOut = Paint().apply {
                    xfermode = android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.DST_OUT)
                }
                canvas.drawBitmap(erodeBmp, null, android.graphics.RectF(0f, 0f, size.width, size.height), dstOut)
                canvas.restoreToCount(saveLayer)

                val spatter = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = tintColor.copy(alpha = 0.68f).toArgb()
                }
                repeat(24) { idx ->
                    val h1 = (idx * 73856093 xor text.hashCode()) and 0xFFFF
                    val h2 = (idx * 19349663 xor 97) and 0xFFFF
                    val sx = (h1 / 65535f) * size.width
                    val sy = (h2 / 65535f) * size.height
                    canvas.drawCircle(sx, sy, 1.3f, spatter)
                }
            }

            PieceTypeFinish.Y2K_GLOW -> {
                val auraPaint = Paint(paint).apply {
                    style = Paint.Style.STROKE
                    strokeWidth = (pxSize * 0.14f).coerceAtLeast(5f)
                    strokeJoin = Paint.Join.ROUND
                    color = Color(0x8828C9EB).toArgb()
                }
                canvas.drawText(text, 0.5f, baseline + 1.5f, auraPaint)
                auraPaint.strokeWidth = (pxSize * 0.085f).coerceAtLeast(3.2f)
                auraPaint.color = Color(0xAAE25EB7).toArgb()
                canvas.drawText(text, 3.5f, baseline - 1.0f, auraPaint)

                val topY = baseline + fm.ascent
                val botY = baseline + fm.descent
                paint.shader = android.graphics.LinearGradient(
                    0f, topY, size.width * 0.35f, botY,
                    intArrayOf(
                        Color(0xFFFFFFFF).toArgb(),
                        Color(0xFF9DE9FF).toArgb(),
                        Color(0xFF282E3A).toArgb(),
                        Color(0xFFF6C2EB).toArgb(),
                        Color(0xFFFFFFFF).toArgb()
                    ),
                    floatArrayOf(0f, 0.32f, 0.50f, 0.72f, 1f),
                    android.graphics.Shader.TileMode.CLAMP
                )
                paint.style = Paint.Style.FILL
                canvas.drawText(text, 2f, baseline, paint)
                paint.shader = null

                paint.style = Paint.Style.STROKE
                paint.strokeWidth = 1.6f
                paint.color = Color.White.toArgb()
                canvas.drawText(text, 2f, baseline, paint)
            }

            PieceTypeFinish.SCANLINE -> {
                drawMaskedHalftoneText(
                    canvas = canvas,
                    paint = paint,
                    text = text,
                    baseline = baseline,
                    tint = tintColor,
                    pitch = pitch,
                    width = size.width,
                    height = size.height,
                    scanlineOnly = true
                )
            }
        }
    }
}

private val typeMaskCache = android.util.LruCache<String, android.graphics.Bitmap>(18)

private fun getOrCreateHalftoneMask(
    maskW: Int,
    maskH: Int,
    pitch: Float,
    scanlineOnly: Boolean,
    ringHalo: Boolean = false
): android.graphics.Bitmap {
    val pitchKey = (pitch * 10f).toInt()
    val key = "h_${maskW}_${maskH}_${pitchKey}_${scanlineOnly}_$ringHalo"
    typeMaskCache.get(key)?.let { return it }

    val maskBmp = android.graphics.Bitmap.createBitmap(maskW, maskH, android.graphics.Bitmap.Config.ALPHA_8)
    val c = android.graphics.Canvas(maskBmp)
    val pMask = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.WHITE }

    if (scanlineOnly) {
        val lineStep = (pitch * 0.72f).coerceAtLeast(4f)
        var y = 0f
        while (y < maskH) {
            c.drawRect(0f, y, maskW.toFloat(), y + lineStep * 0.62f, pMask)
            y += lineStep
        }
    } else if (ringHalo) {
        val r = pitch * 0.38f
        var y = pitch / 2f
        while (y < maskH) {
            var x = pitch / 2f
            while (x < maskW) {
                c.drawCircle(x, y, r, pMask)
                x += pitch
            }
            y += pitch
        }
    } else {
        val r = (pitch * 0.36f).coerceAtLeast(1.4f)
        var y = pitch / 2f
        while (y < maskH) {
            var x = pitch / 2f
            while (x < maskW) {
                val rowFrac = (y / maskH).coerceIn(0f, 1f)
                val dotRadius = r * (0.72f + 0.35f * (1f - rowFrac))
                c.drawCircle(x, y, dotRadius, pMask)
                x += pitch
            }
            y += pitch
        }
    }
    typeMaskCache.put(key, maskBmp)
    return maskBmp
}

private fun getOrCreateGrungeErodeMask(wInt: Int, hInt: Int, textHash: Int): android.graphics.Bitmap {
    val key = "g_${wInt}_${hInt}_$textHash"
    typeMaskCache.get(key)?.let { return it }

    val erodeBmp = android.graphics.Bitmap.createBitmap(wInt, hInt, android.graphics.Bitmap.Config.ALPHA_8)
    val ec = android.graphics.Canvas(erodeBmp)
    val ep = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.WHITE }
    var seed = textHash * 31 + 17
    repeat((wInt * 1.4f).toInt().coerceIn(40, 260)) {
        seed = seed * 1103515245 + 12345
        val ex = ((seed ushr 16) and 0x7FFF) % wInt
        seed = seed * 1103515245 + 12345
        val ey = ((seed ushr 16) and 0x7FFF) % hInt
        val er = 0.9f + ((seed ushr 8) and 3) * 0.85f
        ec.drawCircle(ex.toFloat(), ey.toFloat(), er, ep)
    }
    typeMaskCache.put(key, erodeBmp)
    return erodeBmp
}

private fun drawMaskedHalftoneText(
    canvas: android.graphics.Canvas,
    paint: Paint,
    text: String,
    baseline: Float,
    tint: Color,
    pitch: Float,
    width: Float,
    height: Float,
    scanlineOnly: Boolean
) {
    val saveLayer = canvas.saveLayer(0f, 0f, width, height, null)
    paint.style = Paint.Style.FILL
    paint.color = tint.toArgb()
    canvas.drawText(text, 2f, baseline, paint)

    val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        xfermode = android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.DST_IN)
        color = android.graphics.Color.BLACK
    }
    val maskW = width.toInt().coerceIn(1, 600)
    val maskH = height.toInt().coerceIn(1, 300)
    val maskBmp = getOrCreateHalftoneMask(maskW, maskH, pitch, scanlineOnly = scanlineOnly)
    val dstRect = android.graphics.RectF(0f, 0f, width, height)
    canvas.drawBitmap(maskBmp, null, dstRect, dotPaint)
    canvas.restoreToCount(saveLayer)
}

/**
 * Dashed selection bounding box with 4 corner square handles and top-left piece badge
 * matching Screens 8, 9, and 10 ("pieces", "piece · type", "piece · edit").
 */
@Composable
fun PieceSelectionBoundingBox(
    label: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    paddingDp: Dp = 4.dp,
    content: @Composable BoxScope.() -> Unit
) {
    val lumen = FlipTheme.lumen
    Box(
        modifier = modifier
            .then(
                if (selected) {
                    Modifier.drawBehind {
                        val stroke = Stroke(
                            width = 1.25.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(7f, 5f), 0f)
                        )
                        drawRoundRect(
                            color = lumen.selectionBorder.copy(alpha = 0.92f),
                            topLeft = Offset.Zero,
                            size = size,
                            cornerRadius = CornerRadius(4.dp.toPx(), 4.dp.toPx()),
                            style = stroke
                        )
                        val hs = 5.dp.toPx()
                        val corners = listOf(
                            Offset(-hs / 2f, -hs / 2f),
                            Offset(size.width - hs / 2f, -hs / 2f),
                            Offset(-hs / 2f, size.height - hs / 2f),
                            Offset(size.width - hs / 2f, size.height - hs / 2f)
                        )
                        corners.forEach { topLeft ->
                            drawRect(
                                color = lumen.pillActiveBg,
                                topLeft = topLeft,
                                size = Size(hs, hs)
                            )
                        }
                    }
                } else {
                    Modifier
                }
            )
            .padding(paddingDp)
    ) {
        content()
        if (selected) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .offset(x = 2.dp, y = (-12).dp)
                    .background(lumen.pillActiveBg, RoundedCornerShape(4.dp))
                    .border(0.5.dp, lumen.canvas, RoundedCornerShape(4.dp))
                    .padding(horizontal = 6.dp, vertical = 2.dp)
            ) {
                Text(
                    text = label,
                    fontFamily = JetBrainsMonoFontFamily,
                    fontWeight = FontWeight.Medium,
                    fontSize = 8.5.sp,
                    color = lumen.pillActiveInk
                )
            }
        }
    }
}
