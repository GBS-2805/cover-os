package com.example.system

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.hardware.display.DisplayManager
import android.os.Build
import android.view.Display

enum class DeviceFoldPosture {
    FOLDED,
    HALF_OPEN_FLEX,
    UNFOLDED
}

data class FoldStateSnapshot(
    val posture: DeviceFoldPosture,
    val coverDisplayId: Int?,
    val coverDisplayOn: Boolean,
    val defaultDisplayOn: Boolean,
    val hingeAngleDeg: Float?
) {
    val isFoldedToCover: Boolean
        get() = posture == DeviceFoldPosture.FOLDED || (coverDisplayOn && !defaultDisplayOn)
}

data class CoverWindowConfig(
    val displayId: Int = Display.DEFAULT_DISPLAY,
    val widthPx: Int = 0,
    val heightPx: Int = 0,
    val density: Float = 1f,
    val isFoldedHardware: Boolean = false,
    val isCoverDisplay: Boolean = false
) {
    val widthDp: Float
        get() = if (density > 0f) widthPx.toFloat() / density else 0f

    val heightDp: Float
        get() = if (density > 0f) heightPx.toFloat() / density else 0f

    val aspectRatio: Float
        get() = if (heightPx > 0) widthPx.toFloat() / heightPx.toFloat() else 0f
}

/**
 * Classifies Galaxy Z Flip 7 fold posture from Android DisplayManager multi-display states
 * and optional Sensor.TYPE_HINGE_ANGLE readings, and caches fast synchronous boot wake prefs
 * in Device Protected Storage for Direct Boot safety.
 */
object FoldStateDetector {
    private const val PREFS_NAME = "lumen_boot_prefs"
    private const val KEY_WAKE_ON_COVER = "wake_on_cover_screen"
    private const val FOLDED_HINGE_THRESHOLD_DEG = 15f
    private const val UNFOLDED_HINGE_THRESHOLD_DEG = 165f

    const val Z_FLIP7_COVER_WIDTH_PX = 1048f
    const val Z_FLIP7_COVER_HEIGHT_PX = 948f
    const val Z_FLIP7_COVER_ASPECT = DisplayScreenConfiguration.COVER_ASPECT_RATIO

    private fun bootPrefs(context: Context): SharedPreferences {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val deviceCtx = runCatching { context.createDeviceProtectedStorageContext() }
                .getOrNull() ?: context
            if (SystemActions.isUserUnlocked(context) && deviceCtx !== context) {
                runCatching { deviceCtx.moveSharedPreferencesFrom(context, PREFS_NAME) }
            }
            return deviceCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        }
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    fun saveWakeOnCoverPref(context: Context, enabled: Boolean) {
        runCatching {
            bootPrefs(context)
                .edit()
                .putBoolean(KEY_WAKE_ON_COVER, enabled)
                .apply()
        }
    }

    fun isWakeOnCoverEnabled(context: Context): Boolean =
        runCatching {
            bootPrefs(context).getBoolean(KEY_WAKE_ON_COVER, true)
        }.getOrDefault(true)

    fun isCoverScreenDimensions(
        widthDp: Float,
        heightDp: Float,
        displayId: Int = Display.DEFAULT_DISPLAY,
        isFoldedHardware: Boolean = false
    ): Boolean {
        return DisplayScreenConfiguration.isCoverScreenFromDimensions(
            widthDp = widthDp,
            heightDp = heightDp,
            displayId = displayId,
            isFoldedPosture = isFoldedHardware
        )
    }

    fun classifyPosture(
        hingeAngleDeg: Float?,
        coverDisplayOn: Boolean,
        defaultDisplayOn: Boolean,
        hasSecondaryCoverDisplay: Boolean
    ): DeviceFoldPosture {
        if (hingeAngleDeg != null) {
            return when {
                hingeAngleDeg <= FOLDED_HINGE_THRESHOLD_DEG -> DeviceFoldPosture.FOLDED
                hingeAngleDeg < UNFOLDED_HINGE_THRESHOLD_DEG -> DeviceFoldPosture.HALF_OPEN_FLEX
                else -> DeviceFoldPosture.UNFOLDED
            }
        }
        return when {
            coverDisplayOn && !defaultDisplayOn -> DeviceFoldPosture.FOLDED
            hasSecondaryCoverDisplay && !defaultDisplayOn -> DeviceFoldPosture.FOLDED
            else -> DeviceFoldPosture.UNFOLDED
        }
    }

    fun detectCurrentPosture(
        context: Context,
        hingeAngleDeg: Float? = null
    ): FoldStateSnapshot {
        val dm = context.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
        val displays = dm?.displays ?: emptyArray()
        val defaultDisplay = displays.firstOrNull { it.displayId == Display.DEFAULT_DISPLAY }
        val secondaryCover = displays.firstOrNull {
            it.displayId != Display.DEFAULT_DISPLAY && it.state == Display.STATE_ON
        } ?: displays.firstOrNull { it.displayId != Display.DEFAULT_DISPLAY }

        val defaultOn = defaultDisplay?.state == Display.STATE_ON
        val coverOn = secondaryCover?.state == Display.STATE_ON

        val posture = classifyPosture(
            hingeAngleDeg = hingeAngleDeg,
            coverDisplayOn = coverOn,
            defaultDisplayOn = defaultOn,
            hasSecondaryCoverDisplay = secondaryCover != null
        )

        return FoldStateSnapshot(
            posture = posture,
            coverDisplayId = secondaryCover?.displayId,
            coverDisplayOn = coverOn,
            defaultDisplayOn = defaultOn,
            hingeAngleDeg = hingeAngleDeg
        )
    }

    /**
     * Combines broadcast Intent fold hints (OEM/Samsung or test extras) with live
     * DisplayManager / hinge state so boot and fold receivers reliably detect folded state.
     */
    fun detectFoldFromIntentOrHardware(
        context: Context,
        intent: Intent?
    ): FoldStateSnapshot {
        val explicitAngle = if (intent?.hasExtra(EXTRA_HINGE_ANGLE) == true) {
            intent.getFloatExtra(EXTRA_HINGE_ANGLE, -1f).takeIf { it >= 0f }
        } else null

        val base = detectCurrentPosture(context, hingeAngleDeg = explicitAngle)

        val extraFolded = intent?.let { i ->
            (i.hasExtra(EXTRA_IS_FOLDED) && i.getBooleanExtra(EXTRA_IS_FOLDED, false)) ||
                (i.hasExtra(EXTRA_FOLDED_ALT) && i.getBooleanExtra(EXTRA_FOLDED_ALT, false)) ||
                i.getStringExtra(EXTRA_FOLD_STATE)?.equals("folded", ignoreCase = true) == true
        } == true

        return if (extraFolded && base.posture != DeviceFoldPosture.FOLDED) {
            base.copy(posture = DeviceFoldPosture.FOLDED)
        } else {
            base
        }
    }

    const val EXTRA_IS_FOLDED = "is_folded"
    const val EXTRA_FOLDED_ALT = "folded"
    const val EXTRA_FOLD_STATE = "fold_state"
    const val EXTRA_HINGE_ANGLE = "hinge_angle"
}
