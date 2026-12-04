package com.example.effects

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.example.faces.BuiltinArtwork
import com.example.faces.DitherAlgorithm
import com.example.faces.DriftSpeed
import com.example.faces.GradientVariant
import com.example.faces.ImageFilterMode
import com.example.faces.ImageFraming
import com.example.faces.NoiseAlgorithm
import com.example.faces.StyleFillMode
import com.example.faces.SurfaceConfig
import com.example.faces.SurfaceTextureMode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * In-memory cache & native procedural generator for built-in painterly artworks
 * (The Ninth Wave, Harbor Mist, Amber Horizon, Signal Grid) plus Photo Picker URIs.
 */
object LumenArtworkCache {
    private val cache = java.util.concurrent.ConcurrentHashMap<String, Bitmap>()

    fun getOrCreateArtwork(
        context: Context,
        artwork: BuiltinArtwork,
        customUri: String?
    ): Bitmap {
        val key = if (!customUri.isNullOrBlank()) "uri:$customUri" else "builtin:${artwork.name}"
        cache[key]?.let { return it }

        synchronized(this) {
            cache[key]?.let { return it }

            if (!customUri.isNullOrBlank()) {
                val loaded = runCatching {
                    val uri = Uri.parse(customUri)
                    context.contentResolver.openInputStream(uri)?.use { stream ->
                        val opts = BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888 }
                        val raw = BitmapFactory.decodeStream(stream, null, opts)
                        raw?.let { scaleDownBitmap(it, 360) }
                    }
                }.getOrNull()
                if (loaded != null) {
                    cache[key] = loaded
                    return loaded
                }
            }

            val generated = generatePainterlyBitmap(artwork, width = 260, height = 288)
            cache[key] = generated
            return generated
        }
    }

    private fun scaleDownBitmap(src: Bitmap, maxDim: Int): Bitmap {
        val w = src.width
        val h = src.height
        if (w <= maxDim && h <= maxDim) return src
        val ratio = maxDim.toFloat() / max(w, h).toFloat()
        return Bitmap.createScaledBitmap(
            src,
            (w * ratio).roundToInt().coerceAtLeast(1),
            (h * ratio).roundToInt().coerceAtLeast(1),
            true
        )
    }

    private fun generatePainterlyBitmap(artwork: BuiltinArtwork, width: Int, height: Int): Bitmap {
        val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val pixels = IntArray(width * height)

        for (y in 0 until height) {
            val ny = y / height.toFloat()
            for (x in 0 until width) {
                val nx = x / width.toFloat()
                val argb = when (artwork) {
                    BuiltinArtwork.NINTH_WAVE -> sampleNinthWave(nx, ny)
                    BuiltinArtwork.RAIN_HARBOR -> sampleHarborMist(nx, ny)
                    BuiltinArtwork.SOLAR_WIND -> sampleAmberHorizon(nx, ny)
                    BuiltinArtwork.GRID_STUDIES -> sampleSignalGrid(nx, ny)
                }
                pixels[y * width + x] = argb
            }
        }
        bmp.setPixels(pixels, 0, width, 0, 0, width, height)
        return bmp
    }

    /**
     * Painterly approximation of Aivazovsky's "The Ninth Wave" (1850):
     * golden amber sky breakthrough at upper-center/right, misty pink-violet clouds,
     * translucent jade-emerald wave crest rising in the lower foreground, dark slate troughs.
     */
    private fun sampleNinthWave(nx: Float, ny: Float): Int {
        val brush = fbm2d(nx * 5.2f, ny * 5.2f, 3)
        val fine = fbm2d(nx * 14f + 3.1f, ny * 14f, 2)

        // Sun glow behind clouds around (0.56, 0.44)
        val sunDist = hypot((nx - 0.56f) * 1.15f, (ny - 0.43f) * 1.35f)
        val sunGlow = (1f - (sunDist / 0.52f).coerceIn(0f, 1f)).pow(1.9f)

        // Wave crest ridge around y = 0.68 - 0.14*sin(...)
        val crestY = 0.67f - 0.12f * sin(nx * 3.8f + 0.5f) + (brush - 0.5f) * 0.12f
        val isWater = ny > crestY

        var r: Float
        var g: Float
        var b: Float

        if (!isWater) {
            // Sky gradient: muted sepia top -> lavender-pink clouds -> warm golden horizon mist
            val skyT = (ny / crestY.coerceAtLeast(0.1f)).coerceIn(0f, 1f)
            r = lerp(0.19f, 0.52f, skyT) + (brush - 0.5f) * 0.14f
            g = lerp(0.18f, 0.41f, skyT) + (brush - 0.5f) * 0.11f
            b = lerp(0.20f, 0.34f, skyT) + (brush - 0.5f) * 0.09f

            // Add golden sunlight bloom
            r += sunGlow * 0.48f
            g += sunGlow * 0.39f
            b += sunGlow * 0.18f
        } else {
            val depth = ((ny - crestY) / (1f - crestY).coerceAtLeast(0.05f)).coerceIn(0f, 1f)
            // Crest translucency (warm emerald-gold near top of wave, deep Prussian teal in trough)
            val crestGlow = (1f - (depth * 2.8f).coerceIn(0f, 1f)).pow(1.4f)
            val ripple = sin((nx * 18f + ny * 9f + brush * 4.5f)) * 0.5f + 0.5f

            r = lerp(0.15f, 0.04f, depth) + crestGlow * 0.24f + sunGlow * 0.14f + (ripple - 0.5f) * 0.06f
            g = lerp(0.27f, 0.08f, depth) + crestGlow * 0.26f + sunGlow * 0.12f + (ripple - 0.5f) * 0.07f
            b = lerp(0.24f, 0.09f, depth) + crestGlow * 0.12f + (ripple - 0.5f) * 0.05f

            // Delicate white-gold sea foam along wave curl
            val foamBand = (1f - abs(depth - 0.11f) * 14f).coerceIn(0f, 1f) * (fine * 0.8f + 0.2f)
            r += foamBand * 0.45f
            g += foamBand * 0.43f
            b += foamBand * 0.36f
        }

        // Subtle oil canvas brushwork grain
        val oilTexture = (fine - 0.5f) * 0.05f
        return argbFloat(
            (r + oilTexture).coerceIn(0f, 1f),
            (g + oilTexture).coerceIn(0f, 1f),
            (b + oilTexture).coerceIn(0f, 1f)
        )
    }

    private fun sampleHarborMist(nx: Float, ny: Float): Int {
        val mist = fbm2d(nx * 4.5f, ny * 4.5f, 3)
        val glow = (1f - hypot((nx - 0.38f), (ny - 0.52f) * 1.4f)).coerceIn(0f, 1f).pow(2.2f)
        val r = (0.09f + ny * 0.12f + mist * 0.18f + glow * 0.42f).coerceIn(0f, 1f)
        val g = (0.14f + ny * 0.14f + mist * 0.20f + glow * 0.34f).coerceIn(0f, 1f)
        val b = (0.21f + ny * 0.11f + mist * 0.22f + glow * 0.20f).coerceIn(0f, 1f)
        return argbFloat(r, g, b)
    }

    private fun sampleAmberHorizon(nx: Float, ny: Float): Int {
        val cloud = fbm2d(nx * 3.8f + 2f, ny * 6f, 3)
        val band = sin(ny * PI.toFloat() * 1.1f).coerceIn(0f, 1f)
        val r = (0.16f + band * 0.62f + cloud * 0.16f).coerceIn(0f, 1f)
        val g = (0.10f + band * 0.34f + cloud * 0.14f).coerceIn(0f, 1f)
        val b = (0.18f + (1f - ny) * 0.22f + cloud * 0.08f).coerceIn(0f, 1f)
        return argbFloat(r, g, b)
    }

    private fun sampleSignalGrid(nx: Float, ny: Float): Int {
        val gx = abs((nx * 12f) % 1f - 0.5f)
        val gy = abs((ny * 12f) % 1f - 0.5f)
        val gridLine = if (gx < 0.04f || gy < 0.04f) 0.28f else 0.0f
        val radial = (1f - hypot(nx - 0.5f, ny - 0.5f) * 1.4f).coerceIn(0f, 1f)
        val v = (0.08f + radial * 0.34f + gridLine).coerceIn(0f, 1f)
        return argbFloat(v, v * 1.02f, v * 1.08f)
    }
}

/**
 * Full-bleed procedural backdrop renderer supporting all 6 Lumen Style modes:
 * Solid, Gradient (Linear/Radial/Split), Mesh (5-color palette + drift),
 * Noise (FBM/Turbulence/Dents/Mod Noise/Ripple/Cells), Dither (Bayer 4/8/Clustered/Stochastic),
 * and Image (Fill/Fit/Tile + Zoom/Dim/Blur + None/Duotone/Halftone/Dither).
 */
@Composable
fun LumenSurfaceBackdrop(
    config: SurfaceConfig,
    monochrome: Boolean,
    batterySaver: Boolean,
    motionLevel: String,
    motionSpeedPercent: Int,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current

    // Live drift phase for Mesh or animated fills
    var driftPhase by remember { mutableFloatStateOf(0f) }
    val shouldAnimateDrift = config.fillMode == StyleFillMode.MESH &&
        config.meshDrift != DriftSpeed.OFF &&
        !batterySaver &&
        motionLevel != "Off"

    LaunchedEffect(shouldAnimateDrift, config.meshDrift, motionSpeedPercent) {
        if (!shouldAnimateDrift) return@LaunchedEffect
        var lastNanos = 0L
        val speedScale = when (config.meshDrift) {
            DriftSpeed.OFF -> 0f
            DriftSpeed.SLOW -> 0.28f
            DriftSpeed.MEDIUM -> 0.65f
            DriftSpeed.FAST -> 1.15f
        } * (motionSpeedPercent / 100f).coerceIn(0.25f, 2f) *
            if (motionLevel == "Reduced") 0.4f else 1f

        while (true) {
            withFrameNanos { nanos ->
                if (lastNanos != 0L) {
                    val dt = (nanos - lastNanos) / 1_000_000_000f
                    driftPhase = (driftPhase + dt * speedScale) % (2f * PI.toFloat())
                }
                lastNanos = nanos
            }
        }
    }

    // Offscreen bitmap synthesis for Noise, Dither, and filtered Images
    var generatedBitmap by remember { mutableStateOf<ImageBitmap?>(null) }
    var textureBitmap by remember { mutableStateOf<ImageBitmap?>(null) }

    LaunchedEffect(
        config.fillMode,
        config.noiseAlgorithm,
        config.noiseScale,
        config.gradientStops,
        config.ditherAlgorithm,
        config.ditherPaletteArgb,
        config.ditherCellSize,
        config.ditherSpread,
        config.ditherInvert,
        config.artwork,
        config.customImageUri,
        config.imageFilter,
        config.tone
    ) {
        val bmp = withContext(Dispatchers.Default) {
            runCatching {
                when (config.fillMode) {
                    StyleFillMode.NOISE -> renderNoiseBitmap(config)
                    StyleFillMode.DITHER -> renderDitherBitmap(config)
                    StyleFillMode.IMAGE -> renderProcessedImageBitmap(context, config)
                    else -> null
                }
            }.getOrNull()
        }
        generatedBitmap = bmp?.asImageBitmap()
    }

    LaunchedEffect(config.surfaceTexture, config.textureStrength, batterySaver) {
        if (batterySaver || config.surfaceTexture == SurfaceTextureMode.NONE) {
            textureBitmap = null
            return@LaunchedEffect
        }
        val bmp = withContext(Dispatchers.Default) {
            runCatching {
                renderTextureOverlayBitmap(config.surfaceTexture, config.textureStrength)
            }.getOrNull()
        }
        textureBitmap = bmp?.asImageBitmap()
    }

    val monochromeFilter = remember(monochrome) {
        if (monochrome) ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0f) })
        else null
    }

    val blurModifier = if (!batterySaver && config.fillMode == StyleFillMode.IMAGE && config.imageBlur > 0) {
        Modifier.blur((config.imageBlur * 0.45f).dp)
    } else {
        Modifier
    }

    Box(modifier = modifier.fillMaxSize()) {
        when (config.fillMode) {
            StyleFillMode.SOLID -> {
                val base = Color(config.solidColorArgb.toInt())
                val toneBoost = ((config.tone - 20) / 100f).coerceIn(-0.2f, 0.4f)
                val paperWarmth = (config.paper / 200f).coerceIn(0f, 0.35f)
                val finalColor = Color(
                    red = (base.red + toneBoost * 0.25f + paperWarmth * 0.08f).coerceIn(0f, 1f),
                    green = (base.green + toneBoost * 0.25f + paperWarmth * 0.06f).coerceIn(0f, 1f),
                    blue = (base.blue + toneBoost * 0.25f).coerceIn(0f, 1f),
                    alpha = 1f
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(finalColor)
                )
            }

            StyleFillMode.GRADIENT -> {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val stops = config.gradientStops.sortedBy { it.position }.ifEmpty {
                        listOf(
                            com.example.faces.GradientStop("a", 0f, 0xFF0E0E10),
                            com.example.faces.GradientStop("b", 1f, 0xFF2FA98C)
                        )
                    }
                    val colorStops = stops.map {
                        it.position.coerceIn(0f, 1f) to applySaturation(Color(it.colorArgb.toInt()), monochrome)
                    }.toTypedArray()

                    when (config.gradientVariant) {
                        GradientVariant.LINEAR -> {
                            val rad = Math.toRadians(config.gradientAngle.toDouble())
                            val dx = cos(rad).toFloat() * size.width * 0.6f
                            val dy = sin(rad).toFloat() * size.height * 0.6f
                            val center = Offset(size.width / 2f, size.height / 2f)
                            drawRect(
                                brush = Brush.linearGradient(
                                    colorStops = colorStops,
                                    start = Offset(center.x - dx, center.y - dy),
                                    end = Offset(center.x + dx, center.y + dy)
                                )
                            )
                        }

                        GradientVariant.RADIAL -> {
                            drawRect(color = colorStops.first().second)
                            drawRect(
                                brush = Brush.radialGradient(
                                    colorStops = colorStops.reversedArray(),
                                    center = Offset(size.width * 0.56f, size.height * 0.46f),
                                    radius = max(size.width, size.height) * 0.85f
                                )
                            )
                        }

                        GradientVariant.SPLIT -> {
                            val leftColor = colorStops.first().second
                            val rightColor = colorStops.last().second
                            drawRect(
                                brush = Brush.horizontalGradient(
                                    0.0f to leftColor,
                                    0.48f to leftColor,
                                    0.54f to rightColor,
                                    1.0f to rightColor
                                )
                            )
                        }

                        GradientVariant.HEATMAP -> {
                            // Prismatic Y2K HeatMap tiled holographic spectrum inspired by Y2K Pack Vol.02
                            val prismColors = listOf(
                                Color(0xFF1A103D),
                                Color(0xFF237BFF),
                                Color(0xFF28E6C8),
                                Color(0xFFDFF45B),
                                Color(0xFFFF6D2E),
                                Color(0xFFE449B8)
                            ).map { applySaturation(it, monochrome) }
                            drawRect(
                                brush = Brush.linearGradient(
                                    colors = prismColors,
                                    start = Offset(0f, 0f),
                                    end = Offset(size.width, size.height)
                                )
                            )
                            val cols = 6
                            val rows = 7
                            val cw = size.width / cols
                            val ch = size.height / rows
                            for (ry in 0 until rows) {
                                for (cx in 0 until cols) {
                                    val tx = cx * cw
                                    val ty = ry * ch
                                    val cellShift = ((cx + ry) % prismColors.size)
                                    val cA = prismColors[cellShift]
                                    val cB = prismColors[(cellShift + 2) % prismColors.size]
                                    drawRect(
                                        brush = Brush.linearGradient(
                                            colors = listOf(cA.copy(alpha = 0.72f), cB.copy(alpha = 0.65f)),
                                            start = Offset(tx, ty),
                                            end = Offset(tx + cw, ty + ch)
                                        ),
                                        topLeft = Offset(tx + 1f, ty + 1f),
                                        size = Size((cw - 2f).coerceAtLeast(1f), (ch - 2f).coerceAtLeast(1f))
                                    )
                                }
                            }
                        }
                    }
                }
            }

            StyleFillMode.MESH -> {
                val meshColors = config.meshPaletteArgb.map {
                    applySaturation(Color(it.toInt()), monochrome)
                }.ifEmpty { listOf(Color(0xFFC9A2E8), Color(0xFF3FD3E6), Color(0xFF3B76F6)) }
                val softness = (config.meshSoftness / 100f).coerceIn(0.15f, 1f)
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawRect(Color(0xFF0A0B0F))
                    val anchors = listOf(
                        Offset(0.18f, 0.22f),
                        Offset(0.82f, 0.28f),
                        Offset(0.24f, 0.78f),
                        Offset(0.76f, 0.74f),
                        Offset(0.50f, 0.48f)
                    )
                    meshColors.forEachIndexed { idx, col ->
                        val base = anchors[idx % anchors.size]
                        val orbit = 0.08f
                        val cx = size.width * (base.x + cos(driftPhase + idx * 1.4f) * orbit)
                        val cy = size.height * (base.y + sin(driftPhase + idx * 1.7f) * orbit)
                        val rad = max(size.width, size.height) * (0.42f + softness * 0.48f)
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(col.copy(alpha = 0.78f), col.copy(alpha = 0f)),
                                center = Offset(cx, cy),
                                radius = rad
                            ),
                            center = Offset(cx, cy),
                            radius = rad
                        )
                    }
                }
            }

            StyleFillMode.THERMAL -> {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawRect(
                        brush = Brush.verticalGradient(
                            listOf(
                                Color(0xFF0B2777),
                                Color(0xFF2C4898),
                                Color(0xFF3854A4),
                                Color(0xFF40BA9D)
                            )
                        ),
                        topLeft = Offset.Zero,
                        size = size
                    )
                }
            }

            StyleFillMode.NOISE,
            StyleFillMode.DITHER -> {
                val bmp = generatedBitmap
                if (bmp != null) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        drawImage(
                            image = bmp,
                            srcOffset = IntOffset.Zero,
                            srcSize = IntSize(bmp.width, bmp.height),
                            dstOffset = IntOffset.Zero,
                            dstSize = IntSize(
                                size.width.roundToInt().coerceAtLeast(1),
                                size.height.roundToInt().coerceAtLeast(1)
                            ),
                            filterQuality = if (config.fillMode == StyleFillMode.DITHER) FilterQuality.None else FilterQuality.Medium,
                            colorFilter = monochromeFilter
                        )
                    }
                } else {
                    Box(Modifier.fillMaxSize().background(Color(0xFF0D0E12)))
                }
            }

            StyleFillMode.IMAGE -> {
                val bmp = generatedBitmap
                Box(modifier = Modifier.fillMaxSize().then(blurModifier)) {
                    if (bmp != null) {
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            drawRect(Color(0xFF090A0C))
                            val zoomScale = (config.imageZoom / 100f).coerceIn(0.6f, 2.2f)
                            val imgAspect = bmp.width.toFloat() / bmp.height.toFloat().coerceAtLeast(1f)
                            val canvasAspect = size.width / size.height.coerceAtLeast(1f)

                            withTransform({
                                scale(zoomScale, zoomScale, pivot = Offset(size.width / 2f, size.height / 2f))
                            }) {
                                when (config.imageFraming) {
                                    ImageFraming.FILL -> {
                                        val dstW: Float
                                        val dstH: Float
                                        if (canvasAspect > imgAspect) {
                                            dstW = size.width
                                            dstH = size.width / imgAspect
                                        } else {
                                            dstH = size.height
                                            dstW = size.height * imgAspect
                                        }
                                        val left = ((size.width - dstW) / 2f).roundToInt()
                                        val top = ((size.height - dstH) / 2f).roundToInt()
                                        drawImage(
                                            image = bmp,
                                            dstOffset = IntOffset(left, top),
                                            dstSize = IntSize(
                                                dstW.roundToInt().coerceAtLeast(1),
                                                dstH.roundToInt().coerceAtLeast(1)
                                            ),
                                            filterQuality = if (config.imageFilter == ImageFilterMode.DITHER) FilterQuality.None else FilterQuality.Low,
                                            colorFilter = monochromeFilter
                                        )
                                    }

                                    ImageFraming.FIT -> {
                                        val dstW: Float
                                        val dstH: Float
                                        if (canvasAspect < imgAspect) {
                                            dstW = size.width
                                            dstH = size.width / imgAspect
                                        } else {
                                            dstH = size.height
                                            dstW = size.height * imgAspect
                                        }
                                        val left = ((size.width - dstW) / 2f).roundToInt()
                                        val top = ((size.height - dstH) / 2f).roundToInt()
                                        drawImage(
                                            image = bmp,
                                            dstOffset = IntOffset(left, top),
                                            dstSize = IntSize(
                                                dstW.roundToInt().coerceAtLeast(1),
                                                dstH.roundToInt().coerceAtLeast(1)
                                            ),
                                            colorFilter = monochromeFilter
                                        )
                                    }

                                    ImageFraming.TILE -> {
                                        val tileW = (size.width / 2f).roundToInt().coerceAtLeast(1)
                                        val tileH = (size.height / 2f).roundToInt().coerceAtLeast(1)
                                        for (ty in 0..1) {
                                            for (tx in 0..1) {
                                                drawImage(
                                                    image = bmp,
                                                    dstOffset = IntOffset(tx * tileW, ty * tileH),
                                                    dstSize = IntSize(tileW, tileH),
                                                    colorFilter = monochromeFilter
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            // Dim pass
                            val dimAlpha = (config.imageDim / 100f).coerceIn(0f, 0.85f)
                            if (dimAlpha > 0f) {
                                drawRect(Color.Black.copy(alpha = dimAlpha))
                            }
                        }
                    }
                }
            }
        }

        // Surface Texture Pack Overlay (Halftone, Grunge Raw, CRT / VHS, Plastisol)
        val texBmp = textureBitmap
        if (!batterySaver && texBmp != null && config.surfaceTexture != SurfaceTextureMode.NONE) {
            val alpha = (config.textureStrength / 100f).coerceIn(0.1f, 0.95f)
            Canvas(modifier = Modifier.matchParentSize()) {
                drawImage(
                    image = texBmp,
                    srcOffset = IntOffset.Zero,
                    srcSize = IntSize(texBmp.width, texBmp.height),
                    dstOffset = IntOffset.Zero,
                    dstSize = IntSize(
                        size.width.roundToInt().coerceAtLeast(1),
                        size.height.roundToInt().coerceAtLeast(1)
                    ),
                    alpha = alpha,
                    filterQuality = if (config.surfaceTexture == SurfaceTextureMode.CRT_SCANLINES) FilterQuality.None else FilterQuality.Low
                )
            }
        }

        // Tactile Grain pass (dropped automatically when Battery Saver is active per Settings Screen 13)
        if (!batterySaver && config.grain > 0) {
            GrainOverlay(
                modifier = Modifier.matchParentSize(),
                alpha = (config.grain / 100f) * 0.22f,
                isDarkSurface = true
            )
        }
    }
}

private fun applySaturation(color: Color, monochrome: Boolean): Color {
    if (!monochrome) return color
    val luma = 0.299f * color.red + 0.587f * color.green + 0.114f * color.blue
    return Color(luma, luma, luma, color.alpha)
}

private fun renderNoiseBitmap(config: SurfaceConfig): Bitmap {
    val w = 136
    val h = 150
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val pixels = IntArray(w * h)
    val freq = (config.noiseScale / 18f).coerceIn(1.5f, 8.5f)
    val stops = config.gradientStops.sortedBy { it.position }
    val cDark = stops.firstOrNull()?.let { Color(it.colorArgb.toInt()) } ?: Color(0xFF120B08)
    val cMid = stops.getOrNull(stops.size / 2)?.let { Color(it.colorArgb.toInt()) } ?: Color(0xFFAD4E19)
    val cBright = stops.lastOrNull()?.let { Color(it.colorArgb.toInt()) } ?: Color(0xFF2FA98C)

    for (y in 0 until h) {
        val ny = y / h.toFloat()
        for (x in 0 until w) {
            val nx = x / w.toFloat()
            val v = when (config.noiseAlgorithm) {
                NoiseAlgorithm.FBM -> fbm2d(nx * freq, ny * freq, 4)
                NoiseAlgorithm.TURBULENCE -> {
                    val t1 = abs(valueNoise(nx * freq, ny * freq) - 0.5f) * 2f
                    val t2 = abs(valueNoise(nx * freq * 2.1f, ny * freq * 2.1f) - 0.5f) * 2f
                    (1f - (t1 * 0.65f + t2 * 0.35f)).coerceIn(0f, 1f)
                }
                NoiseAlgorithm.DENTS -> {
                    val f = fbm2d(nx * freq * 1.2f, ny * freq * 1.2f, 3)
                    sin(f * PI.toFloat() * 2.2f).let { (it + 1f) * 0.5f }.pow(1.6f)
                }
                NoiseAlgorithm.MOD_NOISE -> {
                    val f = fbm2d(nx * freq, ny * freq, 3)
                    (floor(f * 6f) / 5f).coerceIn(0f, 1f)
                }
                NoiseAlgorithm.RIPPLE -> {
                    val d = hypot(nx - 0.5f, ny - 0.5f)
                    val w1 = sin(d * freq * 7.5f + fbm2d(nx * 3f, ny * 3f, 2) * 3f)
                    ((w1 + 1f) * 0.5f).coerceIn(0f, 1f)
                }
                NoiseAlgorithm.CELLS -> worleyDistance(nx * freq * 1.5f, ny * freq * 1.5f)
                NoiseAlgorithm.CHROME_LIQUID -> {
                    val warp = fbm2d(nx * freq * 0.9f, ny * freq * 0.9f, 3)
                    val wave = sin((nx * 3.2f + ny * 2.1f + warp * 4.2f) * PI.toFloat())
                    val specular = abs(wave).pow(0.45f)
                    (0.08f + specular * 0.88f).coerceIn(0f, 1f)
                }
            }

            val color = if (v < 0.5f) {
                lerpColor(cDark, cMid, v * 2f)
            } else {
                lerpColor(cMid, cBright, (v - 0.5f) * 2f)
            }
            pixels[y * w + x] = argbFloat(color.red, color.green, color.blue)
        }
    }
    bmp.setPixels(pixels, 0, w, 0, 0, w, h)
    return bmp
}

private val BAYER_4X4 = arrayOf(
    intArrayOf(0, 8, 2, 10),
    intArrayOf(12, 4, 14, 6),
    intArrayOf(3, 11, 1, 9),
    intArrayOf(15, 7, 13, 5)
)

private val BAYER_8X8 = Array(8) { y ->
    IntArray(8) { x ->
        val qx = x % 4
        val qy = y % 4
        val sub = ((x / 4) * 2 + (y / 4))
        val order = when (sub) {
            0 -> 0
            3 -> 1
            1 -> 2
            else -> 3
        }
        BAYER_4X4[qy][qx] * 4 + order
    }
}

private val CLUSTERED_4X4 = arrayOf(
    intArrayOf(12, 5, 6, 13),
    intArrayOf(4, 0, 1, 7),
    intArrayOf(11, 3, 2, 8),
    intArrayOf(15, 10, 9, 14)
)

private fun renderDitherBitmap(config: SurfaceConfig): Bitmap {
    val cell = config.ditherCellSize.coerceIn(1, 8)
    val w = (180 / cell).coerceIn(28, 180)
    val h = (200 / cell).coerceIn(32, 200)
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val pixels = IntArray(w * h)

    val pal = config.ditherPaletteArgb.map { Color(it.toInt()) }.ifEmpty {
        listOf(Color(0xFF3FD3E6), Color(0xFFC9A2E8), Color(0xFF090E16))
    }
    val c0 = if (config.ditherInvert) pal.last() else pal.first()
    val c1 = pal.getOrElse(1) { Color(0xFFC9A2E8) }
    val c2 = if (config.ditherInvert) pal.first() else pal.last()
    val spread = (config.ditherSpread / 100f).coerceIn(0.1f, 1.2f)

    for (y in 0 until h) {
        val ny = y / h.toFloat()
        for (x in 0 until w) {
            val nx = x / w.toFloat()
            val field = fbm2d(nx * 3.6f + 1.4f, ny * 3.6f + 0.9f, 3)
            val threshold = when (config.ditherAlgorithm) {
                DitherAlgorithm.BAYER_4 -> (BAYER_4X4[y % 4][x % 4] + 0.5f) / 16f
                DitherAlgorithm.BAYER_8 -> (BAYER_8X8[y % 8][x % 8] + 0.5f) / 64f
                DitherAlgorithm.CLUSTERED -> (CLUSTERED_4X4[y % 4][x % 4] + 0.5f) / 16f
                DitherAlgorithm.STOCHASTIC -> hash2d(x, y)
                DitherAlgorithm.SCANLINE -> abs(((y % 4) - 1.5f) / 2f)
            }
            val shifted = field + (threshold - 0.5f) * spread * 0.72f
            val chosen = when {
                shifted < 0.34f -> c2
                shifted < 0.64f -> c1
                else -> c0
            }
            pixels[y * w + x] = argbFloat(chosen.red, chosen.green, chosen.blue)
        }
    }
    bmp.setPixels(pixels, 0, w, 0, 0, w, h)
    return bmp
}

private fun renderProcessedImageBitmap(context: Context, config: SurfaceConfig): Bitmap {
    val base = LumenArtworkCache.getOrCreateArtwork(context, config.artwork, config.customImageUri)
    if (config.imageFilter == ImageFilterMode.NONE) return base

    val w = base.width
    val h = base.height
    val srcPixels = IntArray(w * h)
    base.getPixels(srcPixels, 0, w, 0, 0, w, h)
    val dstPixels = IntArray(w * h)

    for (y in 0 until h) {
        val ny = y / h.toFloat()
        for (x in 0 until w) {
            val nx = x / w.toFloat()
            val px = srcPixels[y * w + x]
            val r = android.graphics.Color.red(px) / 255f
            val g = android.graphics.Color.green(px) / 255f
            val b = android.graphics.Color.blue(px) / 255f
            val luma = (0.299f * r + 0.587f * g + 0.114f * b).coerceIn(0f, 1f)

            dstPixels[y * w + x] = when (config.imageFilter) {
                ImageFilterMode.NONE -> px
                ImageFilterMode.DUOTONE -> {
                    val low = Color(0xFF121826)
                    val high = Color(0xFFF09B4B)
                    val col = lerpColor(low, high, luma)
                    argbFloat(col.red, col.green, col.blue)
                }
                ImageFilterMode.HALFTONE -> {
                    // Stippled Y2K variable dot halftone screen
                    val cell = 5
                    val cx = (x % cell) - (cell / 2f)
                    val cy = (y % cell) - (cell / 2f)
                    val d = hypot(cx, cy) / (cell * 0.72f)
                    val quantized = floor(luma * 4.5f) / 4.5f
                    val dotEdge = if (luma > d * 0.85f) (0.22f + quantized * 0.72f) else quantized * 0.55f
                    val v = dotEdge.coerceIn(0.08f, 0.94f)
                    argbFloat(v, v, v)
                }
                ImageFilterMode.DITHER -> {
                    val threshold = (BAYER_4X4[y % 4][x % 4] + 0.5f) / 16f
                    val v = if (luma > threshold) 0.92f else 0.08f
                    argbFloat(v, v * 0.98f, v * 0.95f)
                }
                ImageFilterMode.LINE_ENGRAVE -> {
                    // Horizontal variable-width line screen engraving matching TUNA Halftone portrait
                    val pitch = 5
                    val distCenter = abs((y % pitch) - (pitch - 1) / 2f) / (pitch * 0.55f)
                    val onLine = luma > distCenter * 0.92f
                    val paper = if (onLine) 0.90f else 0.06f
                    argbFloat(paper, paper * 0.98f, paper * 0.94f)
                }
                ImageFilterMode.CHROME_LIQUID -> {
                    // Y2K solarized specular chrome mercury curve
                    val curve = abs(sin(luma * PI.toFloat() * 2.15f)).pow(0.65f)
                    val rim = if (luma > 0.72f) 0.16f else 0f
                    val cr = (0.08f + curve * 0.76f + rim).coerceIn(0f, 1f)
                    val cg = (0.10f + curve * 0.82f + rim).coerceIn(0f, 1f)
                    val cb = (0.16f + curve * 0.90f + rim).coerceIn(0f, 1f)
                    argbFloat(cr, cg, cb)
                }
                ImageFilterMode.CRT_PHOSPHOR -> {
                    // Subpixel RGB phosphor triad + horizontal scanline dimming + slight horizontal shift
                    val shiftPx = srcPixels[y * w + (x + 2).coerceAtMost(w - 1)]
                    val sr = android.graphics.Color.red(shiftPx) / 255f
                    val scan = if (y % 3 == 0) 0.42f else 1.08f
                    val colMask = x % 3
                    val outR = (sr * (if (colMask == 0) 1.25f else 0.62f) * scan).coerceIn(0f, 1f)
                    val outG = (g * (if (colMask == 1) 1.25f else 0.62f) * scan).coerceIn(0f, 1f)
                    val outB = (b * (if (colMask == 2) 1.25f else 0.62f) * scan).coerceIn(0f, 1f)
                    argbFloat(outR, outG, outB)
                }
                ImageFilterMode.XEROX_GRUNGE -> {
                    // Raw photocopier xerox threshold eroded with fbm grime & crackle scratches
                    val grime = fbm2d(nx * 14f, ny * 14f, 3)
                    val speck = hash2d(x * 3, y * 5)
                    val crack = abs(valueNoise(nx * 24f, ny * 24f) - 0.5f)
                    val cut = 0.42f + (grime - 0.5f) * 0.28f
                    val highContrast = if (luma > cut) 0.91f else 0.05f
                    val worn = if (crack < 0.018f || speck > 0.978f) 0.88f else if (speck < 0.03f) 0.04f else highContrast
                    argbFloat(worn, worn * 0.97f, worn * 0.92f)
                }
            }
        }
    }
    val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    out.setPixels(dstPixels, 0, w, 0, 0, w, h)
    return out
}

private fun renderTextureOverlayBitmap(mode: SurfaceTextureMode, strength: Int): Bitmap {
    val w = 180
    val h = 198
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val pixels = IntArray(w * h)
    val mix = (strength / 100f).coerceIn(0.15f, 1f)

    for (y in 0 until h) {
        val ny = y / h.toFloat()
        for (x in 0 until w) {
            val nx = x / w.toFloat()
            val argb = when (mode) {
                SurfaceTextureMode.NONE -> 0x00000000
                SurfaceTextureMode.HALFTONE_DOTS -> {
                    val cell = 6
                    val cx = (x % cell) - cell / 2f
                    val cy = (y % cell) - cell / 2f
                    val r = hypot(cx, cy) / (cell * 0.52f)
                    val targetR = 0.35f + (1f - ny) * 0.42f
                    if (r < targetR) {
                        val a = (0x72 * mix).roundToInt().coerceIn(0, 220)
                        (a shl 24) or 0xF5F5F7
                    } else 0x00000000
                }
                SurfaceTextureMode.GRUNGE_RAW -> {
                    val grit = fbm2d(nx * 16f + 2f, ny * 16f + 5f, 3)
                    val speck = hash2d(x, y)
                    val scratch = abs(valueNoise(nx * 28f + 1.2f, ny * 6f) - 0.5f)
                    when {
                        scratch < 0.012f || speck > 0.972f -> {
                            val a = (0xB8 * mix).roundToInt().coerceIn(0, 240)
                            (a shl 24) or 0xEAE6DE
                        }
                        grit < 0.34f || speck < 0.045f -> {
                            val a = (0x9E * mix).roundToInt().coerceIn(0, 220)
                            (a shl 24) or 0x060708
                        }
                        else -> 0x00000000
                    }
                }
                SurfaceTextureMode.CRT_SCANLINES -> {
                    val vig = hypot(nx - 0.5f, ny - 0.5f) * 1.45f
                    val scanDark = if (y % 3 == 0) 0.56f else 0.0f
                    val rgbTint = when (x % 3) {
                        0 -> 0xFF3A4E
                        1 -> 0x45FF9E
                        else -> 0x42A5FF
                    }
                    if (scanDark > 0f) {
                        val a = ((0x68 + vig * 0x48) * mix).roundToInt().coerceIn(0, 220)
                        (a shl 24) or 0x030406
                    } else {
                        val a = (0x24 * mix).roundToInt().coerceIn(0, 90)
                        (a shl 24) or rgbTint
                    }
                }
                SurfaceTextureMode.PLASTISOL -> {
                    val n = fbm2d(nx * 26f, ny * 26f, 2)
                    val edgeCrack = abs(n - 0.5f)
                    val stipple = hash2d(x * 7, y * 11)
                    if (edgeCrack < 0.032f || stipple > 0.92f) {
                        val a = (0x62 * mix).roundToInt().coerceIn(0, 180)
                        (a shl 24) or 0x101114
                    } else if (stipple < 0.06f) {
                        val a = (0x44 * mix).roundToInt().coerceIn(0, 140)
                        (a shl 24) or 0xEFECE6
                    } else 0x00000000
                }
            }
            pixels[y * w + x] = argb
        }
    }
    bmp.setPixels(pixels, 0, w, 0, 0, w, h)
    return bmp
}

private fun fbm2d(x: Float, y: Float, octaves: Int): Float {
    var total = 0f
    var amp = 0.55f
    var freq = 1f
    var norm = 0f
    repeat(octaves) {
        total += valueNoise(x * freq, y * freq) * amp
        norm += amp
        amp *= 0.5f
        freq *= 2.05f
    }
    return (total / norm.coerceAtLeast(0.001f)).coerceIn(0f, 1f)
}

private fun valueNoise(x: Float, y: Float): Float {
    val xi = floor(x).toInt()
    val yi = floor(y).toInt()
    val xf = x - xi
    val yf = y - yi
    val u = xf * xf * (3f - 2f * xf)
    val v = yf * yf * (3f - 2f * yf)
    val a = hash2d(xi, yi)
    val b = hash2d(xi + 1, yi)
    val c = hash2d(xi, yi + 1)
    val d = hash2d(xi + 1, yi + 1)
    return lerp(lerp(a, b, u), lerp(c, d, u), v)
}

private fun worleyDistance(x: Float, y: Float): Float {
    val xi = floor(x).toInt()
    val yi = floor(y).toInt()
    var minDist = 2f
    for (dy in -1..1) {
        for (dx in -1..1) {
            val cx = xi + dx + hash2d(xi + dx, yi + dy)
            val cy = yi + dy + hash2d(xi + dx + 37, yi + dy + 91)
            val d = hypot(x - cx, y - cy)
            minDist = min(minDist, d)
        }
    }
    return (1f - minDist.coerceIn(0f, 1f))
}

private fun hash2d(x: Int, y: Int): Float {
    var n = x * 374761393 + y * 668265263
    n = (n xor (n ushr 13)) * 1274126177
    return ((n xor (n ushr 16)) ushr 1).toFloat() / Int.MAX_VALUE.toFloat()
}

private fun lerp(a: Float, b: Float, t: Float): Float = a + (b - a) * t.coerceIn(0f, 1f)

private fun lerpColor(a: Color, b: Color, t: Float): Color {
    val f = t.coerceIn(0f, 1f)
    return Color(
        red = lerp(a.red, b.red, f),
        green = lerp(a.green, b.green, f),
        blue = lerp(a.blue, b.blue, f),
        alpha = 1f
    )
}

private fun argbFloat(r: Float, g: Float, b: Float): Int {
    val ri = (r.coerceIn(0f, 1f) * 255f).roundToInt()
    val gi = (g.coerceIn(0f, 1f) * 255f).roundToInt()
    val bi = (b.coerceIn(0f, 1f) * 255f).roundToInt()
    return (0xFF shl 24) or (ri shl 16) or (gi shl 8) or bi
}
