package com.example.system

import android.app.ActivityOptions
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import com.example.MainActivity

/**
 * Boot, fold-state, and package-update BroadcastReceiver (Direct Boot aware) that monitors
 * intent-filter fold/boot events, keeps CoverWakeService active, and immediately launches Lumen
 * into the Cover OS UI (via singleTask MainActivity) when the device is folded.
 */
class BootAndFoldReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        val isSupportedAction = action == Intent.ACTION_LOCKED_BOOT_COMPLETED ||
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_USER_UNLOCKED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == ACTION_SAMSUNG_FOLD_STATE_CHANGED ||
            action == ACTION_BUILTIN_DISPLAY_CHANGED ||
            action == ACTION_CHECK_FOLD_AND_BOOT_COVER
        if (!isSupportedAction) {
            return
        }

        val wakeEnabled = FoldStateDetector.isWakeOnCoverEnabled(context)
        val isDefaultHome = SystemActions.isDefaultHomeLauncher(context)

        if (!wakeEnabled && !isDefaultHome) {
            return
        }

        CoverWakeService.syncServiceState(context, enabled = true)

        val snapshot = FoldStateDetector.detectFoldFromIntentOrHardware(context, intent)
        if (snapshot.isFoldedToCover) {
            val coverIntent = Intent(context, MainActivity::class.java).apply {
                this.action = CoverWakeService.ACTION_LAUNCH_COVER_OS
                putExtra(CoverWakeService.EXTRA_OPEN_COVER_PLAY, true)
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
                )
            }
            val optionsBundle = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                snapshot.coverDisplayId != null
            ) {
                ActivityOptions.makeBasic()
                    .setLaunchDisplayId(snapshot.coverDisplayId)
                    .toBundle()
            } else null

            runCatching {
                if (optionsBundle != null) {
                    context.startActivity(coverIntent, optionsBundle)
                } else {
                    context.startActivity(coverIntent)
                }
            }
        }
    }

    companion object {
        const val ACTION_SAMSUNG_FOLD_STATE_CHANGED =
            "com.samsung.android.intent.action.FOLD_STATE_CHANGED"
        const val ACTION_BUILTIN_DISPLAY_CHANGED =
            "com.samsung.android.hardware.display.category.BUILTIN_DISPLAY_CHANGED"
        const val ACTION_CHECK_FOLD_AND_BOOT_COVER =
            "com.example.action.CHECK_FOLD_AND_BOOT_COVER"
    }
}
