package com.example.blocks

import com.example.icons.BadgeShape
import com.example.theme.SpringKind
import java.util.UUID

object BlockRegistry {
    val definitions: List<BlockDefinition> = listOf(
        BlockDefinition(
            kind = BlockKind.DATE_PLACE_HEADER,
            title = "Date & Place",
            feedName = "ClockFeed",
            defaultColSpan = 2,
            defaultRowSpan = 1,
            effectsUsed = listOf("Hairline", "Mono Type"),
            supportsBackdropStyle = false
        ),
        BlockDefinition(
            kind = BlockKind.DOT_MATRIX_CLOCK,
            title = "Dot-Matrix Clock",
            feedName = "ClockFeed",
            defaultColSpan = 2,
            defaultRowSpan = 1,
            effectsUsed = listOf("DotMatrixDigits", "AuroraField"),
            supportsMatrixGrid = true
        ),
        BlockDefinition(
            kind = BlockKind.DOT_MATRIX_MESSAGE,
            title = "Dot Message",
            feedName = "User Copy",
            defaultColSpan = 2,
            defaultRowSpan = 2,
            effectsUsed = listOf("DotMatrix5x7", "AuroraField", "StatusPill"),
            supportsCustomText = true,
            supportsMatrixGrid = true
        ),
        BlockDefinition(
            kind = BlockKind.REMINDER,
            title = "Reminder",
            feedName = "RemindersFeed",
            defaultColSpan = 2,
            defaultRowSpan = 1,
            effectsUsed = listOf("LiquidToggle", "SloshRuler"),
            supportsCustomText = true
        ),
        BlockDefinition(
            kind = BlockKind.STEPS,
            title = "Steps",
            feedName = "StepsFeed",
            defaultColSpan = 1,
            defaultRowSpan = 1,
            effectsUsed = listOf("Slosh", "RollingDigits")
        ),
        BlockDefinition(
            kind = BlockKind.WEATHER,
            title = "Weather",
            feedName = "WeatherFeed",
            defaultColSpan = 1,
            defaultRowSpan = 1,
            effectsUsed = listOf("Halftone", "AuroraBlob", "RollingDigits")
        ),
        BlockDefinition(
            kind = BlockKind.NOW_PLAYING,
            title = "Now Playing",
            feedName = "MediaSessionFeed",
            defaultColSpan = 2,
            defaultRowSpan = 1,
            effectsUsed = listOf("FoldExpand", "SloshSlider", "MagneticButton")
        ),
        BlockDefinition(
            kind = BlockKind.CALENDAR_NEXT,
            title = "Calendar Next",
            feedName = "CalendarFeed",
            defaultColSpan = 2,
            defaultRowSpan = 1,
            effectsUsed = listOf("RollingDigits", "StatusPill")
        ),
        BlockDefinition(
            kind = BlockKind.BATTERY,
            title = "Battery",
            feedName = "BatteryFeed",
            defaultColSpan = 2,
            defaultRowSpan = 2,
            effectsUsed = listOf("ArcGauge", "RollingDigits", "StatusPill")
        ),
        BlockDefinition(
            kind = BlockKind.ICON_TRAY,
            title = "Icon Tray",
            feedName = "InstalledAppsFeed",
            defaultColSpan = 1,
            defaultRowSpan = 1,
            effectsUsed = listOf("ThinLineIcons", "BadgeStickers"),
            supportsBadgeShape = true
        ),
        BlockDefinition(
            kind = BlockKind.MAGNETIC_ACTIONS,
            title = "Camera & Torch",
            feedName = "DeviceQuick",
            defaultColSpan = 1,
            defaultRowSpan = 1,
            effectsUsed = listOf("MagneticButton", "Goo")
        ),
        BlockDefinition(
            kind = BlockKind.QUICK_TOGGLES,
            title = "Quick Toggles",
            feedName = "InstalledAppsFeed",
            defaultColSpan = 2,
            defaultRowSpan = 1,
            effectsUsed = listOf("GooCluster", "SpringPress"),
            supportsGoo = true
        ),
        BlockDefinition(
            kind = BlockKind.INSIGHT,
            title = "Insight",
            feedName = "InsightsFeed",
            defaultColSpan = 2,
            defaultRowSpan = 1,
            effectsUsed = listOf("StatusPill", "RollingDigits", "AuroraField")
        ),
        BlockDefinition(
            kind = BlockKind.CHECKLIST,
            title = "Checklist",
            feedName = "RemindersFeed",
            defaultColSpan = 2,
            defaultRowSpan = 2,
            effectsUsed = listOf("DrawInTick", "SpringPress")
        ),
        BlockDefinition(
            kind = BlockKind.PHOTO_BACKDROP,
            title = "Photo Backdrop",
            feedName = "ClockFeed",
            defaultColSpan = 2,
            defaultRowSpan = 2,
            effectsUsed = listOf("GrainOverlay", "AuroraField"),
            supportsCustomText = true
        )
    )

    fun definitionFor(kind: BlockKind): BlockDefinition =
        definitions.first { it.kind == kind }

    fun createDefaultConfig(kind: BlockKind): BlockConfig {
        val def = definitionFor(kind)
        return BlockConfig(
            id = "${kind.name.lowercase()}_${UUID.randomUUID().toString().take(6)}",
            kind = kind,
            colSpan = def.defaultColSpan,
            rowSpan = def.defaultRowSpan,
            gooAmount = if (def.supportsGoo) 0.78f else 0.45f,
            springKind = SpringKind.BOUNCY,
            cornerRadiusDp = when (kind) {
                BlockKind.NOW_PLAYING -> 34f
                BlockKind.REMINDER, BlockKind.STEPS -> 28f
                else -> 28f
            },
            accentIndex = if (kind == BlockKind.NOW_PLAYING) 2 else 0,
            showSecondaryMeta = true,
            showMatrixGrid = kind == BlockKind.DOT_MATRIX_CLOCK,
            showStatusPill = true,
            badgeShape = BadgeShape.CIRCLE,
            backdropStyle = when (kind) {
                BlockKind.WEATHER -> BackdropStyle.SOFT_BLOB
                BlockKind.DOT_MATRIX_MESSAGE -> BackdropStyle.AURORA
                BlockKind.PHOTO_BACKDROP -> BackdropStyle.PAINTING
                BlockKind.BATTERY, BlockKind.INSIGHT -> BackdropStyle.AURORA
                else -> BackdropStyle.SURFACE
            },
            customText = when (kind) {
                BlockKind.DOT_MATRIX_MESSAGE -> "GOOD\nMORNING"
                BlockKind.REMINDER -> "Remember the sea."
                BlockKind.PHOTO_BACKDROP -> "Afternoon, Alfredo.\nRemember the sea."
                else -> ""
            }
        )
    }
}
