package com.example.faces

import com.example.blocks.BackdropStyle
import com.example.blocks.BlockConfig
import com.example.blocks.BlockKind
import com.example.icons.BadgeShape
import com.example.theme.LookId
import com.example.theme.SpringKind

object DefaultFaces {

    /**
     * Exact block order of the Cover Face mockup:
     * 1. Date & Place header + hairline
     * 2. Large Dot-Matrix Clock (22:05)
     * 3. Reminder (Remember the sea. + LiquidToggle)
     * 4. Steps (slosh bar) + Weather (soft colour blob) side-by-side
     * 5. Now Playing black pill (accent round button, folds open on tap)
     * 6. Icon Tray (thin line icons) + two large black round magnetic buttons (Camera, Torch)
     */
    fun defaultCoverBlocks(): List<BlockConfig> = listOf(
        BlockConfig(
            id = "cov_header",
            kind = BlockKind.DATE_PLACE_HEADER,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 12f
        ),
        BlockConfig(
            id = "cov_clock",
            kind = BlockKind.DOT_MATRIX_CLOCK,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 24f,
            showMatrixGrid = true,
            use24HourClock = true,
            backdropStyle = BackdropStyle.SURFACE
        ),
        BlockConfig(
            id = "cov_reminder",
            kind = BlockKind.REMINDER,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 28f,
            accentIndex = 0,
            customText = "Remember the sea."
        ),
        BlockConfig(
            id = "cov_steps",
            kind = BlockKind.STEPS,
            colSpan = 1,
            rowSpan = 1,
            cornerRadiusDp = 26f,
            accentIndex = 0
        ),
        BlockConfig(
            id = "cov_weather",
            kind = BlockKind.WEATHER,
            colSpan = 1,
            rowSpan = 1,
            cornerRadiusDp = 28f,
            accentIndex = 0,
            backdropStyle = BackdropStyle.SOFT_BLOB
        ),
        BlockConfig(
            id = "cov_now_playing",
            kind = BlockKind.NOW_PLAYING,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 34f,
            accentIndex = 2
        ),
        BlockConfig(
            id = "cov_tray",
            kind = BlockKind.ICON_TRAY,
            colSpan = 1,
            rowSpan = 1,
            cornerRadiusDp = 28f,
            accentIndex = 0,
            backdropStyle = BackdropStyle.SURFACE
        ),
        BlockConfig(
            id = "cov_actions",
            kind = BlockKind.MAGNETIC_ACTIONS,
            colSpan = 1,
            rowSpan = 1,
            cornerRadiusDp = 28f
        )
    )

    /**
     * Main Screen Home Bento Grid: each block uses a muted palette surface from the active Look.
     */
    fun defaultHomeBlocks(): List<BlockConfig> = listOf(
        BlockConfig(
            id = "home_header",
            kind = BlockKind.DATE_PLACE_HEADER,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 12f
        ),
        BlockConfig(
            id = "home_clock",
            kind = BlockKind.DOT_MATRIX_CLOCK,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 30f,
            accentIndex = 3,
            backdropStyle = BackdropStyle.AURORA,
            showMatrixGrid = true
        ),
        BlockConfig(
            id = "home_weather",
            kind = BlockKind.WEATHER,
            colSpan = 1,
            rowSpan = 1,
            cornerRadiusDp = 30f,
            accentIndex = 3,
            backdropStyle = BackdropStyle.SOFT_BLOB
        ),
        BlockConfig(
            id = "home_steps",
            kind = BlockKind.STEPS,
            colSpan = 1,
            rowSpan = 1,
            cornerRadiusDp = 30f,
            accentIndex = 3
        ),
        BlockConfig(
            id = "home_toggles",
            kind = BlockKind.QUICK_TOGGLES,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 32f,
            accentIndex = 3,
            gooAmount = 0.82f
        ),
        BlockConfig(
            id = "home_playing",
            kind = BlockKind.NOW_PLAYING,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 34f,
            accentIndex = 2
        ),
        BlockConfig(
            id = "home_calendar",
            kind = BlockKind.CALENDAR_NEXT,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 28f,
            accentIndex = 3
        ),
        BlockConfig(
            id = "home_checklist",
            kind = BlockKind.CHECKLIST,
            colSpan = 2,
            rowSpan = 2,
            cornerRadiusDp = 30f,
            accentIndex = 3
        ),
        BlockConfig(
            id = "home_insight",
            kind = BlockKind.INSIGHT,
            colSpan = 2,
            rowSpan = 1,
            cornerRadiusDp = 30f,
            accentIndex = 3,
            backdropStyle = BackdropStyle.AURORA
        ),
        BlockConfig(
            id = "home_painting",
            kind = BlockKind.PHOTO_BACKDROP,
            colSpan = 2,
            rowSpan = 2,
            cornerRadiusDp = 32f,
            backdropStyle = BackdropStyle.PAINTING,
            customText = "Afternoon, Alfredo.\nRemember the sea."
        )
    )

    /**
     * Pre-filled 6 gallery Faces matching the Faces reference image:
     * Good morning, Reminder, Sunny, Clock, Cloudy, Battery.
     */
    fun prefilledGalleryFaces(): List<CoverFace> = listOf(
        CoverFace(
            id = "face_good_morning",
            name = "Good morning",
            keyMetricLabel = "Good morning",
            keyMetricValue = "07:30",
            preferredLook = LookId.NOCTURNE,
            backdropSeed = 1,
            blocks = listOf(
                BlockConfig(
                    id = "gm_msg",
                    kind = BlockKind.DOT_MATRIX_MESSAGE,
                    colSpan = 2,
                    rowSpan = 2,
                    cornerRadiusDp = 30f,
                    backdropStyle = BackdropStyle.AURORA,
                    customText = "GOOD\nMORNING",
                    showSecondaryMeta = true
                ),
                BlockConfig(
                    id = "gm_rem",
                    kind = BlockKind.REMINDER,
                    colSpan = 2,
                    rowSpan = 1,
                    cornerRadiusDp = 26f,
                    customText = "Morning sunlight · 10m"
                ),
                BlockConfig(
                    id = "gm_tray",
                    kind = BlockKind.ICON_TRAY,
                    colSpan = 2,
                    rowSpan = 1,
                    cornerRadiusDp = 26f
                )
            )
        ),
        CoverFace(
            id = "face_reminder",
            name = "Reminder",
            keyMetricLabel = "Reminder",
            keyMetricValue = "8 h",
            preferredLook = LookId.FOLIO,
            backdropSeed = 2,
            blocks = listOf(
                BlockConfig(
                    id = "rem_rem",
                    kind = BlockKind.REMINDER,
                    colSpan = 2,
                    rowSpan = 1,
                    cornerRadiusDp = 28f,
                    backdropStyle = BackdropStyle.AURORA,
                    customText = "8 hours rest window"
                ),
                BlockConfig(
                    id = "rem_msg",
                    kind = BlockKind.DOT_MATRIX_MESSAGE,
                    colSpan = 2,
                    rowSpan = 1,
                    cornerRadiusDp = 28f,
                    backdropStyle = BackdropStyle.SOFT_BLOB,
                    customText = "8 HOURS",
                    showSecondaryMeta = false
                ),
                BlockConfig(
                    id = "rem_steps",
                    kind = BlockKind.STEPS,
                    colSpan = 2,
                    rowSpan = 1,
                    cornerRadiusDp = 26f
                )
            )
        ),
        CoverFace(
            id = "face_sunny",
            name = "Sunny",
            keyMetricLabel = "Sunny",
            keyMetricValue = "24°",
            preferredLook = LookId.HAPPAI,
            backdropSeed = 3,
            blocks = listOf(
                BlockConfig(
                    id = "sun_hdr",
                    kind = BlockKind.DATE_PLACE_HEADER,
                    colSpan = 2,
                    rowSpan = 1
                ),
                BlockConfig(
                    id = "sun_wx",
                    kind = BlockKind.WEATHER,
                    colSpan = 2,
                    rowSpan = 2,
                    cornerRadiusDp = 32f,
                    backdropStyle = BackdropStyle.HALFTONE_SUN
                ),
                BlockConfig(
                    id = "sun_actions",
                    kind = BlockKind.MAGNETIC_ACTIONS,
                    colSpan = 2,
                    rowSpan = 1
                )
            )
        ),
        CoverFace(
            id = "face_clock",
            name = "Clock",
            keyMetricLabel = "Clock",
            keyMetricValue = "4:17",
            preferredLook = LookId.NOCTURNE,
            backdropSeed = 4,
            blocks = listOf(
                BlockConfig(
                    id = "clk_hdr",
                    kind = BlockKind.DATE_PLACE_HEADER,
                    colSpan = 2,
                    rowSpan = 1
                ),
                BlockConfig(
                    id = "clk_dot",
                    kind = BlockKind.DOT_MATRIX_CLOCK,
                    colSpan = 2,
                    rowSpan = 2,
                    cornerRadiusDp = 30f,
                    backdropStyle = BackdropStyle.AURORA,
                    showMatrixGrid = false,
                    use24HourClock = false
                ),
                BlockConfig(
                    id = "clk_now",
                    kind = BlockKind.NOW_PLAYING,
                    colSpan = 2,
                    rowSpan = 1,
                    cornerRadiusDp = 32f,
                    accentIndex = 2
                )
            )
        ),
        CoverFace(
            id = "face_cloudy",
            name = "Cloudy",
            keyMetricLabel = "Cloudy",
            keyMetricValue = "11°",
            preferredLook = LookId.FOLIO,
            backdropSeed = 5,
            blocks = listOf(
                BlockConfig(
                    id = "cld_wx",
                    kind = BlockKind.WEATHER,
                    colSpan = 2,
                    rowSpan = 2,
                    cornerRadiusDp = 30f,
                    backdropStyle = BackdropStyle.HALFTONE_WAVE
                ),
                BlockConfig(
                    id = "cld_tray",
                    kind = BlockKind.ICON_TRAY,
                    colSpan = 1,
                    rowSpan = 1,
                    cornerRadiusDp = 26f,
                    badgeShape = BadgeShape.SCALLOP
                ),
                BlockConfig(
                    id = "cld_act",
                    kind = BlockKind.MAGNETIC_ACTIONS,
                    colSpan = 1,
                    rowSpan = 1
                )
            )
        ),
        CoverFace(
            id = "face_battery",
            name = "Battery",
            keyMetricLabel = "Battery",
            keyMetricValue = "78%",
            preferredLook = LookId.TIDAL,
            backdropSeed = 6,
            blocks = listOf(
                BlockConfig(
                    id = "bat_main",
                    kind = BlockKind.BATTERY,
                    colSpan = 2,
                    rowSpan = 2,
                    cornerRadiusDp = 30f,
                    backdropStyle = BackdropStyle.AURORA,
                    accentIndex = 1
                ),
                BlockConfig(
                    id = "bat_toggles",
                    kind = BlockKind.QUICK_TOGGLES,
                    colSpan = 2,
                    rowSpan = 1,
                    cornerRadiusDp = 28f,
                    gooAmount = 0.85f
                )
            )
        )
    )
}
