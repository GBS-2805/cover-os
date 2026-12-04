package com.example.faces

import com.example.blocks.BlockConfig
import com.example.icons.BadgeShape
import com.example.theme.LookId
import kotlinx.serialization.Serializable

@Serializable
enum class EditorPosture(val label: String) {
    COVER("Cover"),
    MAIN("Main")
}

@Serializable
enum class EditorPrimaryTab(val label: String) {
    STYLE("Style"),
    DATA("Data"),
    PIECES("Pieces"),
    LOOKS("Looks")
}

@Serializable
enum class StyleFillMode(val label: String) {
    SOLID("Solid"),
    GRADIENT("Gradient"),
    MESH("Mesh"),
    NOISE("Noise"),
    THERMAL("Thermal"),
    DITHER("Dither"),
    IMAGE("Image")
}

@Serializable
enum class GradientVariant(val label: String) {
    LINEAR("Linear"),
    RADIAL("Radial"),
    SPLIT("Split"),
    HEATMAP("HeatMap")
}

@Serializable
data class GradientStop(
    val id: String,
    val position: Float,
    val colorArgb: Long
)

@Serializable
enum class NoiseAlgorithm(val label: String) {
    FBM("FBM"),
    TURBULENCE("Turbulence"),
    DENTS("Dents"),
    MOD_NOISE("Mod Noise"),
    RIPPLE("Ripple"),
    CELLS("Cells"),
    CHROME_LIQUID("Chrome")
}

@Serializable
enum class DitherAlgorithm(val label: String) {
    BAYER_4("Bayer 4"),
    BAYER_8("Bayer 8"),
    CLUSTERED("Clustered"),
    STOCHASTIC("Stochastic"),
    SCANLINE("Scanline")
}

@Serializable
enum class ImageFilterMode(val label: String) {
    NONE("None"),
    DUOTONE("Duotone"),
    HALFTONE("Halftone"),
    DITHER("Dither"),
    LINE_ENGRAVE("Engrave"),
    CHROME_LIQUID("Chrome"),
    CRT_PHOSPHOR("CRT"),
    XEROX_GRUNGE("Grunge")
}

@Serializable
enum class SurfaceTextureMode(val label: String) {
    NONE("Clean"),
    HALFTONE_DOTS("Halftone"),
    GRUNGE_RAW("Grunge"),
    CRT_SCANLINES("CRT / VHS"),
    PLASTISOL("Plastisol")
}

@Serializable
enum class Y2kStickerKind(val label: String) {
    NONE("None"),
    CHROME_GLOBE("Globe"),
    ACID_STAR("Star"),
    CYBER_SPARK("Spark"),
    BARBED_OVAL("Orbital"),
    TARGET_RETICLE("Reticle"),
    PILL_STAMP("Y2K")
}

@Serializable
enum class ImageFraming(val label: String) {
    FILL("Fill"),
    FIT("Fit"),
    TILE("Tile")
}

@Serializable
enum class BuiltinArtwork(
    val title: String,
    val subtitle: String
) {
    NINTH_WAVE("The Ninth Wave", "Aivazovsky, 1850"),
    RAIN_HARBOR("Harbor Mist", "Nocturne, 1874"),
    SOLAR_WIND("Amber Horizon", "Coastal Study"),
    GRID_STUDIES("Signal Grid", "Procedural 04")
}

@Serializable
enum class DriftSpeed(val label: String) {
    OFF("off"),
    SLOW("slow"),
    MEDIUM("med"),
    FAST("fast")
}

@Serializable
enum class CoverComposition(val label: String) {
    MINIMAL_PILLS("Shader Pills"),
    GALLERY("A · Gallery"),
    MESH_BENTO("Mesh Bento")
}

@Serializable
enum class DataMetricKind(
    val label: String,
    val defaultFeedLabel: String
) {
    BATTERY("Battery", "System — battery · bound · live"),
    STEPS("Steps", "Health — daily steps · bound · live"),
    FOLD("Fold", "Hinge — hall sensor · bound · live"),
    TIMER("Timer", "Chrono — countdown · bound · live"),
    DAY("Day", "Clock — circadian · bound · live"),
    SOUND("Sound", "Mic — ambient dB · bound · live")
}

@Serializable
enum class PieceCategory(val label: String) {
    TEXT("Text"),
    RINGS("Rings"),
    MEDIA("Media"),
    DOCK("Dock"),
    SHAPE("Shape")
}

@Serializable
enum class PieceMotion(val label: String) {
    STATIC("Static"),
    PULSE("Pulse"),
    DRIFT("Drift"),
    FLICKER("Flicker"),
    WAVE("Wave"),
    BREATHE("Breathe")
}

@Serializable
enum class PieceTypeface(val label: String) {
    SYSTEM("System"),
    MONO("Mono"),
    DISPLAY("Display"),
    CUSTOM("Serif"),
    Y2K("Cyber"),
    BRUTAL("Syne"),
    DISTRESSED("Grunge")
}

@Serializable
enum class PieceTypeFinish(val label: String) {
    PLAIN("Plain"),
    HALFTONE("Halftone"),
    HALFTONE_OUTLINE("HaloRing"),
    CHROME("Chrome"),
    GRUNGE("Grunge"),
    Y2K_GLOW("Acid"),
    SCANLINE("Scanline"),
    OUTLINE("Outline")
}

@Serializable
data class LumenPiece(
    val id: String,
    val name: String,
    val category: PieceCategory,
    val metricKind: DataMetricKind? = null,
    val enabled: Boolean = true,
    val sizePercent: Int = 100,
    val motion: PieceMotion = PieceMotion.PULSE,
    val typeface: PieceTypeface = PieceTypeface.DISPLAY,
    val typeFinish: PieceTypeFinish = PieceTypeFinish.PLAIN,
    val dotPitch: Int = 3,
    val fillColorArgb: Long = 0xFFF5F5F7,
    val fillOpacity: Float = 1f,
    val live: Boolean = true,
    val showValue: Boolean = true,
    val showLabel: Boolean = true,
    val ringWidth: Int = 14,
    val fullAtPercent: Int = 100,
    val boundFeedLabel: String = "Health — daily steps · bound · live"
)

@Serializable
data class SurfaceConfig(
    val fillMode: StyleFillMode = StyleFillMode.IMAGE,
    val solidColorArgb: Long = 0xFF14161A,
    val gradientVariant: GradientVariant = GradientVariant.RADIAL,
    val gradientStops: List<GradientStop> = listOf(
        GradientStop("s0", 0.0f, 0xFF0E0E10),
        GradientStop("s1", 0.52f, 0xFF2FA98C),
        GradientStop("s2", 1.0f, 0xFFE4E2DC)
    ),
    val gradientAngle: Float = 135f,
    val meshPaletteArgb: List<Long> = listOf(
        0xFF3FD3E6,
        0xFF2FA98C,
        0xFFC9A2E8,
        0xFF3B76F6,
        0xFFE4E2DC
    ),
    val meshSoftness: Int = 60,
    val meshDrift: DriftSpeed = DriftSpeed.SLOW,
    val noiseAlgorithm: NoiseAlgorithm = NoiseAlgorithm.FBM,
    val noiseScale: Int = 48,
    val ditherAlgorithm: DitherAlgorithm = DitherAlgorithm.BAYER_4,
    val ditherPaletteArgb: List<Long> = listOf(
        0xFF3FD3E6,
        0xFFC9A2E8,
        0xFF0E0E10
    ),
    val ditherCellSize: Int = 3,
    val ditherSpread: Int = 70,
    val ditherInvert: Boolean = false,
    val artwork: BuiltinArtwork = BuiltinArtwork.NINTH_WAVE,
    val customImageUri: String? = null,
    val imageFraming: ImageFraming = ImageFraming.FILL,
    val imageZoom: Int = 100,
    val imageDim: Int = 25,
    val imageBlur: Int = 0,
    val imageFilter: ImageFilterMode = ImageFilterMode.NONE,
    val surfaceTexture: SurfaceTextureMode = SurfaceTextureMode.NONE,
    val textureStrength: Int = 55,
    val stickerKind: Y2kStickerKind = Y2kStickerKind.NONE,
    val grain: Int = 20,
    val tone: Int = 20,
    val paper: Int = 35,
    val composition: CoverComposition = CoverComposition.GALLERY,
    val selectedMetric: DataMetricKind = DataMetricKind.BATTERY,
    val fullAtPercent: Int = 100,
    val showDock: Boolean = true,
    val noteText: String = "Remember the sea.",
    val pieces: List<LumenPiece> = defaultLumenPieces()
)

fun defaultLumenPieces(): List<LumenPiece> = listOf(
    LumenPiece(
        id = "piece_clock",
        name = "Clock",
        category = PieceCategory.TEXT,
        enabled = true,
        sizePercent = 120,
        motion = PieceMotion.PULSE,
        typeface = PieceTypeface.DISPLAY,
        typeFinish = PieceTypeFinish.PLAIN,
        dotPitch = 3,
        boundFeedLabel = "Clock — local time · bound · live"
    ),
    LumenPiece(
        id = "piece_date",
        name = "Date",
        category = PieceCategory.TEXT,
        enabled = true,
        sizePercent = 62,
        motion = PieceMotion.STATIC,
        typeface = PieceTypeface.SYSTEM,
        boundFeedLabel = "Calendar — date & weather · bound · live"
    ),
    LumenPiece(
        id = "piece_greeting",
        name = "Greeting",
        category = PieceCategory.TEXT,
        enabled = true,
        sizePercent = 62,
        motion = PieceMotion.BREATHE,
        typeface = PieceTypeface.SYSTEM,
        boundFeedLabel = "Notes — cover greeting · bound · live"
    ),
    LumenPiece(
        id = "piece_battery",
        name = "Battery",
        category = PieceCategory.RINGS,
        metricKind = DataMetricKind.BATTERY,
        enabled = true,
        sizePercent = 92,
        motion = PieceMotion.WAVE,
        ringWidth = 14,
        boundFeedLabel = "System — battery · bound · live"
    ),
    LumenPiece(
        id = "piece_steps",
        name = "Steps",
        category = PieceCategory.RINGS,
        metricKind = DataMetricKind.STEPS,
        enabled = true,
        sizePercent = 88,
        motion = PieceMotion.DRIFT,
        ringWidth = 14,
        boundFeedLabel = "Health — daily steps · bound · live"
    ),
    LumenPiece(
        id = "piece_dock",
        name = "Dock",
        category = PieceCategory.DOCK,
        enabled = true,
        sizePercent = 100,
        motion = PieceMotion.STATIC,
        boundFeedLabel = "Apps — quick launch dock · bound"
    ),
    LumenPiece(
        id = "piece_media",
        name = "Media",
        category = PieceCategory.MEDIA,
        enabled = false,
        sizePercent = 95,
        motion = PieceMotion.PULSE,
        boundFeedLabel = "MediaSession — active audio · bound"
    ),
    LumenPiece(
        id = "piece_frame",
        name = "Cutout Rim",
        category = PieceCategory.SHAPE,
        enabled = true,
        sizePercent = 100,
        motion = PieceMotion.STATIC,
        boundFeedLabel = "Hardware — Z Flip 7 superellipse"
    )
)

@Serializable
data class LumenLookPreset(
    val id: String,
    val name: String,
    val subtitleTag: String,
    val coverConfig: SurfaceConfig,
    val mainConfig: SurfaceConfig,
    val accentPreviewArgb: Long
)

@Serializable
data class LumenSettings(
    val coverDefaultFill: StyleFillMode = StyleFillMode.NOISE,
    val mainDefaultFill: StyleFillMode = StyleFillMode.SOLID,
    val wakeOnCoverScreen: Boolean = true,
    val startMonochrome: Boolean = false,
    val inheritToMain: Boolean = false,
    val freshness: String = "On wake",
    val areasOnCount: Int = 12,
    val batterySaver: Boolean = false,
    val motionLevel: String = "Full",
    val motionOnAod: Boolean = false,
    val motionSpeedPercent: Int = 100,
    val shuffleScope: String = "Whole look",
    val lockComposition: Boolean = true,
    val autoRotateLooks: String = "Off"
)

@Serializable
data class CoverFace(
    val id: String,
    val name: String,
    val keyMetricLabel: String,
    val keyMetricValue: String,
    val blocks: List<BlockConfig>,
    val preferredLook: LookId? = null,
    val backdropSeed: Int = 0
)

@Serializable
data class PersistedLauncherState(
    val schemaVersion: Int = 3,
    val activeLookId: LookId = LookId.NOCTURNE,
    val activeFaceId: String = "look_ninth_wave",
    val coverLayoutsByLook: Map<String, List<BlockConfig>> = emptyMap(),
    val homeLayoutsByLook: Map<String, List<BlockConfig>> = emptyMap(),
    val faces: List<CoverFace> = emptyList(),
    val badgeOverrides: Map<String, BadgeShape> = emptyMap(),
    val activePresetId: String = "look_ninth_wave",
    val coverConfig: SurfaceConfig = SurfaceConfig(),
    val mainConfig: SurfaceConfig = SurfaceConfig(
        fillMode = StyleFillMode.SOLID,
        solidColorArgb = 0xFF0A0B0D,
        grain = 12,
        tone = 20,
        paper = 35
    ),
    val presets: List<LumenLookPreset> = emptyList(),
    val pinnedAppPackages: List<String> = emptyList(),
    val settings: LumenSettings = LumenSettings()
)
