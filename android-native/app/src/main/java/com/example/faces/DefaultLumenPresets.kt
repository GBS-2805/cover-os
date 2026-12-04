package com.example.faces

/**
 * Curated Lumen preset gallery matching Screen 12 ("looks") and Screens 2-7:
 * Ninth Wave, Static bloom, Gridrain, Paper fold, Heat map.
 */
object DefaultLumenPresets {

    fun defaultCoverConfig(): SurfaceConfig = SurfaceConfig(
        fillMode = StyleFillMode.IMAGE,
        artwork = BuiltinArtwork.NINTH_WAVE,
        imageFraming = ImageFraming.FILL,
        imageZoom = 100,
        imageDim = 25,
        imageBlur = 0,
        imageFilter = ImageFilterMode.NONE,
        grain = 20,
        composition = CoverComposition.GALLERY,
        selectedMetric = DataMetricKind.BATTERY,
        fullAtPercent = 100,
        showDock = true,
        noteText = "Remember the sea.",
        pieces = defaultLumenPieces()
    )

    fun defaultMainConfig(): SurfaceConfig = SurfaceConfig(
        fillMode = StyleFillMode.GRADIENT,
        gradientVariant = GradientVariant.RADIAL,
        gradientStops = listOf(
            GradientStop("m0", 0.0f, 0xFF0A0D12),
            GradientStop("m1", 0.58f, 0xFF161D28),
            GradientStop("m2", 1.0f, 0xFF282019)
        ),
        gradientAngle = 140f,
        grain = 16,
        tone = 22,
        paper = 35,
        composition = CoverComposition.MINIMAL_PILLS,
        noteText = "Remember the sea."
    )

    fun initialPresets(): List<LumenLookPreset> {
        val ninthWaveCover = defaultCoverConfig()
        val ninthWaveMain = defaultMainConfig()

        val staticBloomCover = SurfaceConfig(
            fillMode = StyleFillMode.NOISE,
            noiseAlgorithm = NoiseAlgorithm.FBM,
            gradientStops = listOf(
                GradientStop("sb0", 0f, 0xFF110D0A),
                GradientStop("sb1", 0.55f, 0xFFB8541A),
                GradientStop("sb2", 1f, 0xFFEA9C4E)
            ),
            grain = 30,
            composition = CoverComposition.MINIMAL_PILLS,
            noteText = "Remember the sea.",
            pieces = defaultLumenPieces()
        )

        val gridrainCover = SurfaceConfig(
            fillMode = StyleFillMode.DITHER,
            ditherAlgorithm = DitherAlgorithm.BAYER_4,
            ditherPaletteArgb = listOf(0xFF28C9EB, 0xFFE25EB7, 0xFF090E16),
            ditherCellSize = 3,
            ditherSpread = 70,
            ditherInvert = false,
            grain = 20,
            composition = CoverComposition.MINIMAL_PILLS,
            noteText = "Remember the sea.",
            pieces = defaultLumenPieces().map {
                if (it.id == "piece_clock") it.copy(typeFinish = PieceTypeFinish.HALFTONE) else it
            }
        )

        val paperFoldCover = SurfaceConfig(
            fillMode = StyleFillMode.MESH,
            meshPaletteArgb = listOf(
                0xFFE467C8,
                0xFF39D2E6,
                0xFFE29356,
                0xFF3B76F6,
                0xFFD964B8
            ),
            meshSoftness = 60,
            meshDrift = DriftSpeed.SLOW,
            grain = 25,
            composition = CoverComposition.MESH_BENTO,
            noteText = "Remember the sea.",
            pieces = defaultLumenPieces()
        )

        val heatMapCover = SurfaceConfig(
            fillMode = StyleFillMode.GRADIENT,
            gradientVariant = GradientVariant.RADIAL,
            gradientStops = listOf(
                GradientStop("hm0", 0.0f, 0xFF150A06),
                GradientStop("hm1", 0.48f, 0xFFB54A14),
                GradientStop("hm2", 1.0f, 0xFFF29A3E)
            ),
            gradientAngle = 135f,
            grain = 30,
            composition = CoverComposition.MINIMAL_PILLS,
            noteText = "Remember the sea.",
            pieces = defaultLumenPieces().map {
                if (it.id == "piece_clock") it.copy(typeFinish = PieceTypeFinish.CHROME) else it
            }
        )

        val futureGrungeCover = SurfaceConfig(
            fillMode = StyleFillMode.IMAGE,
            artwork = BuiltinArtwork.RAIN_HARBOR,
            imageFraming = ImageFraming.FILL,
            imageZoom = 108,
            imageDim = 22,
            imageBlur = 0,
            imageFilter = ImageFilterMode.XEROX_GRUNGE,
            surfaceTexture = SurfaceTextureMode.GRUNGE_RAW,
            textureStrength = 70,
            grain = 35,
            composition = CoverComposition.GALLERY,
            selectedMetric = DataMetricKind.SOUND,
            noteText = "Xerox grit & rain.",
            pieces = defaultLumenPieces().map {
                when (it.id) {
                    "piece_clock" -> it.copy(
                        typeface = PieceTypeface.DISTRESSED,
                        typeFinish = PieceTypeFinish.GRUNGE
                    )
                    else -> it
                }
            }
        )

        val tunaHalftoneCover = SurfaceConfig(
            fillMode = StyleFillMode.IMAGE,
            artwork = BuiltinArtwork.NINTH_WAVE,
            imageFraming = ImageFraming.FILL,
            imageZoom = 105,
            imageDim = 24,
            imageBlur = 0,
            imageFilter = ImageFilterMode.LINE_ENGRAVE,
            surfaceTexture = SurfaceTextureMode.HALFTONE_DOTS,
            textureStrength = 48,
            stickerKind = Y2kStickerKind.TARGET_RETICLE,
            grain = 18,
            composition = CoverComposition.GALLERY,
            selectedMetric = DataMetricKind.STEPS,
            noteText = "Variable-width scan.",
            pieces = defaultLumenPieces().map {
                when (it.id) {
                    "piece_clock" -> it.copy(
                        typeface = PieceTypeface.BRUTAL,
                        typeFinish = PieceTypeFinish.HALFTONE_OUTLINE,
                        dotPitch = 3
                    )
                    else -> it
                }
            }
        )

        val y2kChromeCover = SurfaceConfig(
            fillMode = StyleFillMode.GRADIENT,
            gradientVariant = GradientVariant.HEATMAP,
            gradientStops = listOf(
                GradientStop("yk0", 0.0f, 0xFF0B1C3D),
                GradientStop("yk1", 0.5f, 0xFF00E5FF),
                GradientStop("yk2", 1.0f, 0xFFFF2F92)
            ),
            gradientAngle = 125f,
            surfaceTexture = SurfaceTextureMode.CRT_SCANLINES,
            textureStrength = 42,
            stickerKind = Y2kStickerKind.ACID_STAR,
            grain = 24,
            composition = CoverComposition.MINIMAL_PILLS,
            selectedMetric = DataMetricKind.FOLD,
            noteText = "Zero-latency chrome.",
            pieces = defaultLumenPieces().map {
                when (it.id) {
                    "piece_clock" -> it.copy(
                        typeface = PieceTypeface.Y2K,
                        typeFinish = PieceTypeFinish.Y2K_GLOW
                    )
                    else -> it
                }
            }
        )

        return listOf(
            LumenLookPreset(
                id = "look_ninth_wave",
                name = "Ninth Wave",
                subtitleTag = "Image fill · today",
                coverConfig = ninthWaveCover,
                mainConfig = ninthWaveMain,
                accentPreviewArgb = 0xFFD9A66C
            ),
            LumenLookPreset(
                id = "look_static_bloom",
                name = "Static bloom",
                subtitleTag = "Noise fill · Tue",
                coverConfig = staticBloomCover,
                mainConfig = ninthWaveMain.copy(fillMode = StyleFillMode.NOISE, grain = 18),
                accentPreviewArgb = 0xFFB5B9C2
            ),
            LumenLookPreset(
                id = "look_gridrain",
                name = "Gridrain",
                subtitleTag = "Dither fill · Tue",
                coverConfig = gridrainCover,
                mainConfig = ninthWaveMain.copy(fillMode = StyleFillMode.DITHER, grain = 16),
                accentPreviewArgb = 0xFF39D2E6
            ),
            LumenLookPreset(
                id = "look_paper_fold",
                name = "Paper fold",
                subtitleTag = "Mesh fill · Mon",
                coverConfig = paperFoldCover,
                mainConfig = ninthWaveMain.copy(fillMode = StyleFillMode.MESH, grain = 14),
                accentPreviewArgb = 0xFFE467C8
            ),
            LumenLookPreset(
                id = "look_heat_map",
                name = "Heat map",
                subtitleTag = "Thermal fill · Mon",
                coverConfig = heatMapCover,
                mainConfig = ninthWaveMain.copy(fillMode = StyleFillMode.GRADIENT, grain = 18),
                accentPreviewArgb = 0xFFF2853F
            ),
            LumenLookPreset(
                id = "look_future_grunge",
                name = "Future Grunge",
                subtitleTag = "Xerox & ink · raw",
                coverConfig = futureGrungeCover,
                mainConfig = ninthWaveMain.copy(
                    fillMode = StyleFillMode.IMAGE,
                    artwork = BuiltinArtwork.RAIN_HARBOR,
                    imageFilter = ImageFilterMode.XEROX_GRUNGE,
                    surfaceTexture = SurfaceTextureMode.GRUNGE_RAW,
                    textureStrength = 48,
                    grain = 22
                ),
                accentPreviewArgb = 0xFFD6DDE6
            ),
            LumenLookPreset(
                id = "look_tuna_halftone",
                name = "Tuna Halftone",
                subtitleTag = "Engrave & ring · grid",
                coverConfig = tunaHalftoneCover,
                mainConfig = ninthWaveMain.copy(
                    fillMode = StyleFillMode.IMAGE,
                    artwork = BuiltinArtwork.NINTH_WAVE,
                    imageFilter = ImageFilterMode.LINE_ENGRAVE,
                    surfaceTexture = SurfaceTextureMode.HALFTONE_DOTS,
                    textureStrength = 35,
                    grain = 14
                ),
                accentPreviewArgb = 0xFF8BE2FF
            ),
            LumenLookPreset(
                id = "look_y2k_chrome",
                name = "Y2K Chrome",
                subtitleTag = "HeatMap & CRT · 2000",
                coverConfig = y2kChromeCover,
                mainConfig = ninthWaveMain.copy(
                    fillMode = StyleFillMode.GRADIENT,
                    gradientVariant = GradientVariant.HEATMAP,
                    surfaceTexture = SurfaceTextureMode.CRT_SCANLINES,
                    textureStrength = 30,
                    grain = 16
                ),
                accentPreviewArgb = 0xFF39E8FF
            )
        )
    }
}
