package com.example.feeds

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.LocationManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.BatteryManager
import android.os.Build
import android.provider.CalendarContract
import androidx.core.content.ContextCompat
import com.example.system.SystemActions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.log10
import kotlin.math.sqrt

/**
 * Live Android OS & hardware sensor binder attached to FeedContainer:
 * - Clock: live system time/date formatted across Cover & Main views
 * - Battery: live sticky ACTION_BATTERY_CHANGED capacity + charging state
 * - Hardware Sensors: live Sensor.TYPE_HINGE_ANGLE (Flip 7 fold angle), TYPE_LIGHT (lux),
 *   and TYPE_STEP_COUNTER (gated behind ACTIVITY_RECOGNITION)
 * - Sound dB: live AudioRecord RMS meter (gated behind RECORD_AUDIO)
 * - Weather: live Open-Meteo coarse location forecast (gated behind ACCESS_COARSE_LOCATION)
 * - Calendar: upcoming CalendarContract events (gated behind READ_CALENDAR)
 */
class AndroidOsFeedBridge(
    private val context: Context,
    private val scope: CoroutineScope,
    private val feeds: FeedContainer
) {
    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    private var sensorListener: SensorEventListener? = null
    private var clockBatteryReceiver: BroadcastReceiver? = null
    private var started = false

    private val _liveStatus = MutableStateFlow(LiveSensorTelemetryStatus())
    val liveStatus: StateFlow<LiveSensorTelemetryStatus> = _liveStatus.asStateFlow()

    fun start() {
        if (started) {
            refreshPermissionsAndBindings()
            return
        }
        started = true
        registerClockAndBattery()
        refreshPermissionsAndBindings()
        startClockAndTimerTicker()
    }

    fun stop() {
        clockBatteryReceiver?.let { runCatching { context.unregisterReceiver(it) } }
        clockBatteryReceiver = null
        sensorListener?.let { sensorManager?.unregisterListener(it) }
        sensorListener = null
        started = false
    }

    fun refreshPermissionsAndBindings() {
        val perms = SystemActions.readPermissionsSnapshot(context)
        registerHardwareSensors(hasStepsPermission = perms.hasActivityRecognition)

        if (perms.hasLocation) {
            fetchLiveWeather()
        }
        if (perms.hasCalendar) {
            fetchCalendarEvents()
        }
        if (perms.hasMicAudio) {
            sampleAmbientSoundBurst()
        }

        _liveStatus.update {
            it.copy(
                clockLive = true,
                batteryLive = true,
                lightSensorPresent = sensorManager?.getDefaultSensor(Sensor.TYPE_LIGHT) != null,
                hingeSensorPresent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    sensorManager?.getDefaultSensor(Sensor.TYPE_HINGE_ANGLE) != null
                } else false,
                stepsSensorLive = perms.hasActivityRecognition &&
                    sensorManager?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null,
                soundMicLive = perms.hasMicAudio,
                weatherLive = perms.hasLocation,
                calendarLive = perms.hasCalendar
            )
        }
    }

    private fun registerClockAndBattery() {
        updateClockNow()
        readBatterySticky()

        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_TIME_TICK)
            addAction(Intent.ACTION_TIME_CHANGED)
            addAction(Intent.ACTION_TIMEZONE_CHANGED)
            addAction(Intent.ACTION_BATTERY_CHANGED)
        }
        clockBatteryReceiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context, intent: Intent) {
                when (intent.action) {
                    Intent.ACTION_BATTERY_CHANGED -> applyBatteryIntent(intent)
                    else -> updateClockNow()
                }
            }
        }
        ContextCompat.registerReceiver(
            context,
            clockBatteryReceiver,
            filter,
            ContextCompat.RECEIVER_EXPORTED
        )
    }

    private fun startClockAndTimerTicker() {
        scope.launch {
            while (true) {
                updateClockNow()
                delay(10_000L)
            }
        }
    }

    private fun updateClockNow() {
        val now = Date()
        val time24 = SimpleDateFormat("HH:mm", Locale.getDefault()).format(now)
        val time12 = SimpleDateFormat("h:mm", Locale.getDefault()).format(now)
        val dateShort = SimpleDateFormat("EEE d MMM", Locale.getDefault()).format(now)
        val dateMainShort = SimpleDateFormat("EEE MMM d", Locale.getDefault()).format(now).uppercase()
        val cal = Calendar.getInstance()
        val hour = cal.get(Calendar.HOUR_OF_DAY)
        val dayElapsed = (((hour * 60 + cal.get(Calendar.MINUTE)) / 1440f) * 100f).toInt().coerceIn(1, 100)
        val greeting = when {
            hour < 12 -> "Morning, Alfredo."
            hour < 18 -> "Afternoon, Alfredo."
            else -> "Evening, Alfredo."
        }
        feeds.clockFeed.pushLiveClock(time24, time12, dateShort, dateMainShort, greeting)
        feeds.telemetryFeed.updateDayElapsed(dayElapsed)
    }

    private fun readBatterySticky() {
        val intent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        if (intent != null) applyBatteryIntent(intent)
    }

    private fun applyBatteryIntent(intent: Intent) {
        val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, 100).coerceAtLeast(1)
        val pct = if (level >= 0) ((level * 100f) / scale).toInt().coerceIn(0, 100) else 78
        val status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
            status == BatteryManager.BATTERY_STATUS_FULL
        feeds.batteryFeed.pushLiveBattery(pct, charging)
    }

    private fun registerHardwareSensors(hasStepsPermission: Boolean) {
        val sm = sensorManager ?: return
        sensorListener?.let { sm.unregisterListener(it) }

        val listener = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                when (event.sensor.type) {
                    Sensor.TYPE_LIGHT -> {
                        val lux = event.values.firstOrNull()?.toInt()?.coerceAtLeast(0) ?: return
                        feeds.telemetryFeed.updateAmbientLux(lux)
                    }

                    Sensor.TYPE_STEP_COUNTER -> {
                        val rawTotal = event.values.firstOrNull()?.toInt() ?: return
                        val todaySteps = computeDailyStepsDelta(rawTotal)
                        feeds.stepsFeed.pushLiveSteps(todaySteps)
                    }

                    else -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
                            event.sensor.type == Sensor.TYPE_HINGE_ANGLE
                        ) {
                            val angle = event.values.firstOrNull()?.toInt()?.coerceIn(0, 180) ?: return
                            feeds.telemetryFeed.updateFoldAngle(angle)
                        }
                    }
                }
            }

            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }
        sensorListener = listener

        sm.getDefaultSensor(Sensor.TYPE_LIGHT)?.let {
            sm.registerListener(listener, it, SensorManager.SENSOR_DELAY_UI)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            sm.getDefaultSensor(Sensor.TYPE_HINGE_ANGLE)?.let {
                sm.registerListener(listener, it, SensorManager.SENSOR_DELAY_UI)
            }
        }
        if (hasStepsPermission) {
            sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)?.let {
                sm.registerListener(listener, it, SensorManager.SENSOR_DELAY_UI)
            }
        }
    }

    private fun computeDailyStepsDelta(rawCounter: Int): Int {
        val prefs = context.getSharedPreferences("lumen_step_baseline", Context.MODE_PRIVATE)
        val todayKey = SimpleDateFormat("yyyyMMdd", Locale.US).format(Date())
        val savedDay = prefs.getString("day_key", "")
        var baseline = prefs.getInt("baseline", -1)
        if (savedDay != todayKey || baseline < 0 || rawCounter < baseline) {
            baseline = rawCounter
            prefs.edit().putString("day_key", todayKey).putInt("baseline", baseline).apply()
        }
        return (rawCounter - baseline).coerceAtLeast(0)
    }

    @SuppressLint("MissingPermission")
    fun sampleAmbientSoundBurst() {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) !=
            PackageManager.PERMISSION_GRANTED
        ) return

        scope.launch(Dispatchers.IO) {
            val sampleRate = 8000
            val minBuf = AudioRecord.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            ).coerceAtLeast(1024)

            val recorder = runCatching {
                AudioRecord(
                    MediaRecorder.AudioSource.MIC,
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    minBuf
                )
            }.getOrNull() ?: return@launch

            if (recorder.state != AudioRecord.STATE_INITIALIZED) {
                recorder.release()
                return@launch
            }

            runCatching {
                recorder.startRecording()
                val buf = ShortArray(minBuf / 2)
                val read = recorder.read(buf, 0, buf.size)
                if (read > 0) {
                    var sumSq = 0.0
                    for (i in 0 until read) {
                        sumSq += buf[i].toDouble() * buf[i].toDouble()
                    }
                    val rms = sqrt(sumSq / read).coerceAtLeast(1.0)
                    val db = (20.0 * log10(rms)).toInt().coerceIn(28, 96)
                    feeds.telemetryFeed.updateLiveSoundDb(db)
                }
            }
            runCatching { recorder.stop() }
            recorder.release()
        }
    }

    @SuppressLint("MissingPermission")
    fun fetchLiveWeather() {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) !=
            PackageManager.PERMISSION_GRANTED
        ) return

        scope.launch(Dispatchers.IO) {
            val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return@launch
            val loc = runCatching {
                lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
                    ?: lm.getLastKnownLocation(LocationManager.GPS_PROVIDER)
                    ?: lm.getLastKnownLocation(LocationManager.PASSIVE_PROVIDER)
            }.getOrNull()

            val lat = loc?.latitude ?: 37.7749
            val lon = loc?.longitude ?: -122.4194

            runCatching {
                val url = URL(
                    "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon&current=temperature_2m,relative_humidity_2m,weather_code"
                )
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 5000
                    readTimeout = 5000
                }
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                conn.disconnect()

                val current = JSONObject(body).getJSONObject("current")
                val tempC = current.getDouble("temperature_2m").toInt()
                val humidity = current.optInt("relative_humidity_2m", 60)
                val code = current.optInt("weather_code", 2)
                val (label, sunny) = decodeWmoWeather(code)
                feeds.weatherFeed.pushLiveWeather(
                    tempC = tempC,
                    condition = label,
                    isSunny = sunny,
                    humidity = humidity
                )
            }
        }
    }

    @SuppressLint("MissingPermission")
    fun fetchCalendarEvents() {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALENDAR) !=
            PackageManager.PERMISSION_GRANTED
        ) return

        scope.launch(Dispatchers.IO) {
            val nowMs = System.currentTimeMillis()
            val endMs = nowMs + 24L * 60L * 60L * 1000L
            val uri = CalendarContract.Instances.CONTENT_URI.buildUpon()
                .appendPath(nowMs.toString())
                .appendPath(endMs.toString())
                .build()
            val projection = arrayOf(
                CalendarContract.Instances.EVENT_ID,
                CalendarContract.Instances.TITLE,
                CalendarContract.Instances.BEGIN,
                CalendarContract.Instances.END,
                CalendarContract.Instances.EVENT_LOCATION
            )

            val list = mutableListOf<CalendarEventSnapshot>()
            runCatching {
                context.contentResolver.query(
                    uri,
                    projection,
                    null,
                    null,
                    "${CalendarContract.Instances.BEGIN} ASC"
                )?.use { cursor ->
                    val tf = SimpleDateFormat("HH:mm", Locale.getDefault())
                    while (cursor.moveToNext() && list.size < 5) {
                        val id = cursor.getLong(0).toString()
                        val title = cursor.getString(1) ?: "Event"
                        val begin = cursor.getLong(2)
                        val end = cursor.getLong(3)
                        val loc = cursor.getString(4) ?: ""
                        val mins = ((begin - nowMs) / 60_000L).toInt().coerceAtLeast(0)
                        val durMins = ((end - begin) / 60_000L).toInt().coerceAtLeast(15)
                        list.add(
                            CalendarEventSnapshot(
                                id = id,
                                title = title,
                                startTimeLabel = tf.format(Date(begin)),
                                durationLabel = "${durMins}m",
                                location = loc,
                                startsInMinutes = mins
                            )
                        )
                    }
                }
            }
            if (list.isNotEmpty()) {
                feeds.calendarFeed.pushLiveEvents(list)
            }
        }
    }

    private fun decodeWmoWeather(code: Int): Pair<String, Boolean> = when (code) {
        0 -> "clear" to true
        1, 2, 3 -> "cloudy" to false
        45, 48 -> "fog" to false
        51, 53, 55, 61, 63, 65, 80, 81, 82 -> "rain" to false
        71, 73, 75, 85, 86 -> "snow" to false
        95, 96, 99 -> "storm" to false
        else -> "cloudy" to false
    }
}

data class LiveSensorTelemetryStatus(
    val clockLive: Boolean = false,
    val batteryLive: Boolean = false,
    val lightSensorPresent: Boolean = false,
    val hingeSensorPresent: Boolean = false,
    val stepsSensorLive: Boolean = false,
    val soundMicLive: Boolean = false,
    val weatherLive: Boolean = false,
    val calendarLive: Boolean = false
)
