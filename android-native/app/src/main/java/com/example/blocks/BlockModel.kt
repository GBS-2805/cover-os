package com.example.blocks

import com.example.icons.BadgeShape
import com.example.theme.SpringKind
import kotlinx.serialization.Serializable

@Serializable
enum class BlockKind {
    DATE_PLACE_HEADER,
    DOT_MATRIX_CLOCK,
    DOT_MATRIX_MESSAGE,
    REMINDER,
    STEPS,
    WEATHER,
    NOW_PLAYING,
    CALENDAR_NEXT,
    BATTERY,
    ICON_TRAY,
    MAGNETIC_ACTIONS,
    QUICK_TOGGLES,
    INSIGHT,
    CHECKLIST,
    PHOTO_BACKDROP
}

@Serializable
enum class BackdropStyle(val label: String) {
    SURFACE("Surface"),
    AURORA("Aurora"),
    SOFT_BLOB("Color Blob"),
    HALFTONE_SUN("Halftone Sun"),
    HALFTONE_WAVE("Halftone Wave"),
    PAINTING("Painting")
}

@Serializable
data class BlockConfig(
    val id: String,
    val kind: BlockKind,
    val colSpan: Int = 2, // 1 = half width, 2 = full width
    val rowSpan: Int = 1, // 1 = compact, 2 = tall
    val gooAmount: Float = 0.7f,
    val springKind: SpringKind = SpringKind.BOUNCY,
    val cornerRadiusDp: Float = 28f,
    val accentIndex: Int = 0, // 0 = Look accent, 1 = secondary, 2 = dark pill, 3 = muted bento
    val showSecondaryMeta: Boolean = true,
    val showMatrixGrid: Boolean = true,
    val showStatusPill: Boolean = true,
    val badgeShape: BadgeShape = BadgeShape.CIRCLE,
    val backdropStyle: BackdropStyle = BackdropStyle.SURFACE,
    val customText: String = "",
    val use24HourClock: Boolean = true
)

data class BlockDefinition(
    val kind: BlockKind,
    val title: String,
    val feedName: String,
    val defaultColSpan: Int,
    val defaultRowSpan: Int,
    val effectsUsed: List<String>,
    val supportsGoo: Boolean = false,
    val supportsCustomText: Boolean = false,
    val supportsBadgeShape: Boolean = false,
    val supportsBackdropStyle: Boolean = true,
    val supportsMatrixGrid: Boolean = false
)
