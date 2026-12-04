package com.example.system

import android.app.ActivityOptions
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.view.Display
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R

/**
 * Foreground service that continuously monitors Z Flip 7 fold posture via:
 * - Hardware hinge angle sensor (Sensor.TYPE_HINGE_ANGLE on API 30+)
 * - Multi-display Cover Display state changes (DisplayManager)
 * - Screen wake / unlock broadcasts (ACTION_SCREEN_ON / ACTION_USER_PRESENT)
 *
 * Automatically boots Lumen into Cover Play specifically when the device is folded.
 */
class CoverWakeService : Service() {

    private var screenReceiver: BroadcastReceiver? = null
    private var displayListener: DisplayManager.DisplayListener? = null
    private var hingeListener: SensorEventListener? = null
    private var lastWakeAtMs: Long = 0L
    private var latestHingeAngleDeg: Float? = null
    private var lastFoldPosture: DeviceFoldPosture? = null
    private var lastDisplayStates: MutableMap<Int, Int> = mutableMapOf()

    override fun onCreate() {
        super.onCreate()
        ensureChannels()
        val notification = buildServiceNotification()
        val startedForeground = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        }.isSuccess
        if (!startedForeground) {
            stopSelf()
            return
        }
        runCatching { registerWakeHooks() }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        screenReceiver?.let { runCatching { unregisterReceiver(it) } }
        displayListener?.let { listener ->
            val dm = getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
            dm?.unregisterDisplayListener(listener)
        }
        hingeListener?.let { listener ->
            val sm = getSystemService(Context.SENSOR_SERVICE) as? SensorManager
            sm?.unregisterListener(listener)
        }
        super.onDestroy()
    }

    private fun registerWakeHooks() {
        val dm = getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
        dm?.displays?.forEach { display ->
            lastDisplayStates[display.displayId] = display.state
        }
        lastFoldPosture = FoldStateDetector.detectCurrentPosture(this, latestHingeAngleDeg).posture

        // 1. Hardware Hinge Angle listener (detects folding shut -> boots Cover Screen UI)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val sm = getSystemService(Context.SENSOR_SERVICE) as? SensorManager
            val hingeSensor = sm?.getDefaultSensor(Sensor.TYPE_HINGE_ANGLE)
            if (hingeSensor != null) {
                hingeListener = object : SensorEventListener {
                    override fun onSensorChanged(event: SensorEvent) {
                        val angle = event.values.firstOrNull()?.coerceIn(0f, 180f) ?: return
                        latestHingeAngleDeg = angle
                        val snapshot = FoldStateDetector.detectCurrentPosture(
                            context = this@CoverWakeService,
                            hingeAngleDeg = angle
                        )
                        val prev = lastFoldPosture
                        lastFoldPosture = snapshot.posture
                        if (snapshot.posture == DeviceFoldPosture.FOLDED &&
                            prev != null &&
                            prev != DeviceFoldPosture.FOLDED
                        ) {
                            triggerCoverWake(targetDisplayId = snapshot.coverDisplayId)
                        } else if (snapshot.posture != DeviceFoldPosture.FOLDED &&
                            prev == DeviceFoldPosture.FOLDED
                        ) {
                            dismissWakeTriggerNotification(this@CoverWakeService)
                        }
                    }

                    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
                }
                sm.registerListener(hingeListener, hingeSensor, SensorManager.SENSOR_DELAY_NORMAL)
            }
        }

        // 2. Screen-on & unlock broadcasts (launches Cover Play ONLY if folded to Cover)
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_USER_PRESENT)
        }
        screenReceiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                val snapshot = FoldStateDetector.detectCurrentPosture(
                    context = context,
                    hingeAngleDeg = latestHingeAngleDeg
                )
                lastFoldPosture = snapshot.posture
                if (snapshot.isFoldedToCover) {
                    triggerCoverWake(targetDisplayId = snapshot.coverDisplayId)
                }
            }
        }
        ContextCompat.registerReceiver(
            this,
            screenReceiver,
            filter,
            ContextCompat.RECEIVER_EXPORTED
        )

        // 3. Multi-display listener for secondary Z Flip Cover Display power transitions
        if (dm != null) {
            displayListener = object : DisplayManager.DisplayListener {
                override fun onDisplayAdded(displayId: Int) {
                    val display = dm.getDisplay(displayId) ?: return
                    lastDisplayStates[displayId] = display.state
                    if (displayId != Display.DEFAULT_DISPLAY && display.state == Display.STATE_ON) {
                        triggerCoverWake(targetDisplayId = displayId)
                    }
                }

                override fun onDisplayRemoved(displayId: Int) {
                    lastDisplayStates.remove(displayId)
                }

                override fun onDisplayChanged(displayId: Int) {
                    val display = dm.getDisplay(displayId) ?: return
                    val prevState = lastDisplayStates[displayId]
                    lastDisplayStates[displayId] = display.state
                    if (display.state == Display.STATE_ON && prevState != Display.STATE_ON) {
                        val snapshot = FoldStateDetector.detectCurrentPosture(
                            context = this@CoverWakeService,
                            hingeAngleDeg = latestHingeAngleDeg
                        )
                        lastFoldPosture = snapshot.posture
                        if (displayId != Display.DEFAULT_DISPLAY || snapshot.isFoldedToCover) {
                            val targetId = if (displayId != Display.DEFAULT_DISPLAY) displayId else snapshot.coverDisplayId
                            triggerCoverWake(targetDisplayId = targetId)
                        }
                    }
                }
            }
            dm.registerDisplayListener(displayListener, null)
        }
    }

    private fun triggerCoverWake(targetDisplayId: Int?) {
        val now = System.currentTimeMillis()
        if (now - lastWakeAtMs < 1100L) return
        lastWakeAtMs = now

        val launchIntent = Intent(this, MainActivity::class.java).apply {
            action = ACTION_LAUNCH_COVER_OS
            putExtra(EXTRA_OPEN_COVER_PLAY, true)
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or
                    Intent.FLAG_ACTIVITY_NO_USER_ACTION
            )
        }

        val optionsBundle = buildLaunchOptionsBundle(targetDisplayId)
        val directLaunched = runCatching {
            if (optionsBundle != null) {
                startActivity(launchIntent, optionsBundle)
            } else {
                startActivity(launchIntent)
            }
        }.isSuccess

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val fullScreenAllowed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            nm.canUseFullScreenIntent()
        } else true

        if (fullScreenAllowed || !directLaunched) {
            val wakeNotification = buildWakeTriggerNotification(launchIntent, optionsBundle)
            runCatching { nm.notify(WAKE_TRIGGER_NOTIFICATION_ID, wakeNotification) }
        }
    }

    private fun buildLaunchOptionsBundle(targetDisplayId: Int?): Bundle? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O &&
            Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE
        ) {
            return null
        }
        val opts = ActivityOptions.makeBasic()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && targetDisplayId != null) {
            opts.setLaunchDisplayId(targetDisplayId)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            @Suppress("DEPRECATION")
            opts.setPendingIntentBackgroundActivityStartMode(
                ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED
            )
        }
        return opts.toBundle()
    }

    private fun ensureChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

            val serviceChannel = NotificationChannel(
                CHANNEL_ID,
                "Lumen Cover & Fold Listener",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Monitors device fold state and cover screen wakes."
                setShowBadge(false)
            }
            nm.createNotificationChannel(serviceChannel)

            val wakeChannel = NotificationChannel(
                WAKE_CHANNEL_ID,
                "Lumen Cover Auto-Open",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Automatically opens Lumen Cover Play when folded and cover screen wakes."
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setSound(null, null)
                enableVibration(false)
                setShowBadge(false)
            }
            nm.createNotificationChannel(wakeChannel)
        }
    }

    private fun buildServiceNotification(): Notification {
        val openCoverIntent = Intent(this, MainActivity::class.java).apply {
            putExtra(EXTRA_OPEN_COVER_PLAY, true)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        val pi = PendingIntent.getActivity(
            this,
            101,
            openCoverIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_lumen_notif)
            .setContentTitle("Lumen Fold & Cover Wake")
            .setContentText("Watching hinge posture & Z Flip cover screen")
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pi)
            .build()
    }

    private fun buildWakeTriggerNotification(
        launchIntent: Intent,
        optionsBundle: Bundle?
    ): Notification {
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val pi = if (optionsBundle != null) {
            PendingIntent.getActivity(this, 102, launchIntent, flags, optionsBundle)
        } else {
            PendingIntent.getActivity(this, 102, launchIntent, flags)
        }
        return NotificationCompat.Builder(this, WAKE_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_lumen_notif)
            .setContentTitle("Lumen Cover")
            .setContentText("Device folded · tap to show Cover Play")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setTimeoutAfter(4000L)
            .setContentIntent(pi)
            .setFullScreenIntent(pi, true)
            .build()
    }

    companion object {
        const val CHANNEL_ID = "lumen_cover_wake_channel"
        const val WAKE_CHANNEL_ID = "lumen_cover_auto_open_channel"
        const val NOTIFICATION_ID = 4701
        const val WAKE_TRIGGER_NOTIFICATION_ID = 4702
        const val ACTION_STOP = "com.example.action.STOP_COVER_WAKE"
        const val ACTION_LAUNCH_COVER_OS = "com.example.action.LAUNCH_COVER_OS"
        const val EXTRA_OPEN_COVER_PLAY = "extra_open_cover_play"

        fun syncServiceState(context: Context, enabled: Boolean) {
            if (enabled) {
                val intent = Intent(context, CoverWakeService::class.java)
                runCatching { ContextCompat.startForegroundService(context, intent) }
            } else {
                dismissWakeTriggerNotification(context)
                val intent = Intent(context, CoverWakeService::class.java).apply {
                    action = ACTION_STOP
                }
                runCatching { context.stopService(intent) }
            }
        }

        fun dismissWakeTriggerNotification(context: Context) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.cancel(WAKE_TRIGGER_NOTIFICATION_ID)
        }
    }
}
