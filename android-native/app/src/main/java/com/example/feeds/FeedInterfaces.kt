package com.example.feeds

import com.example.icons.BadgeShape
import com.example.icons.TraySymbol
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.Serializable

enum class FeedAvailability {
    READY,
    EMPTY,
    PERMISSION_DENIED
}

data class ClockSnapshot(
    val time24: String,
    val time12: String,
    val dateShort: String,
    val dateMainShort: String,
    val locationLabel: String,
    val greetingLine: String,
    val secondsTick: Int
)

interface ClockFeed {
    val state: StateFlow<ClockSnapshot>
    val availability: StateFlow<FeedAvailability>
}

data class StepsSnapshot(
    val todaySteps: Int,
    val dailyGoal: Int,
    val monthDays: List<Int>,
    val monthAverage: Int,
    val monthName: String,
    val insightSentence: String
)

interface StepsFeed {
    val state: StateFlow<StepsSnapshot>
    val availability: StateFlow<FeedAvailability>
    fun addPreviewSteps(delta: Int)
}

data class MediaSessionSnapshot(
    val trackTitle: String,
    val artist: String,
    val album: String,
    val isPlaying: Boolean,
    val positionMs: Long,
    val durationMs: Long,
    val queueCount: Int
)

interface MediaSessionFeed {
    val state: StateFlow<MediaSessionSnapshot>
    val availability: StateFlow<FeedAvailability>
    fun togglePlayPause()
    fun skipNext()
    fun skipPrevious()
    fun seekToFraction(fraction: Float)
}

data class CalendarEventSnapshot(
    val id: String,
    val title: String,
    val startTimeLabel: String,
    val durationLabel: String,
    val location: String,
    val startsInMinutes: Int
)

interface CalendarFeed {
    val events: StateFlow<List<CalendarEventSnapshot>>
    val availability: StateFlow<FeedAvailability>
}

data class BatterySnapshot(
    val percent: Int,
    val isCharging: Boolean,
    val ambientLux: Int,
    val postureLabel: String,
    val headingLabel: String,
    val estimatedHoursLeft: Float
)

interface BatteryFeed {
    val state: StateFlow<BatterySnapshot>
    val availability: StateFlow<FeedAvailability>
}

data class WeatherSnapshot(
    val temperatureC: Int,
    val temperatureF: Int,
    val condition: String,
    val mainCondition: String,
    val mainTempC: Int,
    val isSunny: Boolean,
    val humidityPercent: Int,
    val uvIndex: Int,
    val lastFetchedLabel: String
)

interface WeatherFeed {
    val state: StateFlow<WeatherSnapshot>
    val availability: StateFlow<FeedAvailability>
    fun refreshPreview()
}

data class ReminderSnapshot(
    val id: String,
    val text: String,
    val timeLabel: String,
    val enabled: Boolean,
    val hoursRemaining: Int
)

data class ChecklistItem(
    val id: String,
    val text: String,
    val checked: Boolean
)

interface RemindersFeed {
    val activeReminder: StateFlow<ReminderSnapshot?>
    val checklist: StateFlow<List<ChecklistItem>>
    val availability: StateFlow<FeedAvailability>
    fun toggleReminder(enabled: Boolean)
    fun toggleChecklistItem(id: String)
    fun updateNoteText(text: String)
}

data class AmbientTelemetrySnapshot(
    val soundDb: Int,
    val ambientLux: Int,
    val foldAngleDeg: Int,
    val timerSecondsLeft: Int,
    val timerRunning: Boolean,
    val dayElapsedPercent: Int,
    val sleepDurationLabel: String
)

interface AmbientTelemetryFeed {
    val state: StateFlow<AmbientTelemetrySnapshot>
    fun updateFoldAngle(deg: Int)
    fun toggleTimer()
    fun resetTimer()
}

@Serializable
data class AppShortcut(
    val id: String,
    val name: String,
    val category: String,
    val symbol: TraySymbol,
    val badgeShape: BadgeShape,
    val accentSlot: Int
)

interface InstalledAppsFeed {
    val apps: StateFlow<List<AppShortcut>>
    val quickToggles: StateFlow<Map<String, Boolean>>
    fun updateBadgeShape(appId: String, shape: BadgeShape)
    fun toggleQuickSetting(key: String)
}

data class PatternInsight(
    val id: String,
    val headlineWord: String,
    val metricValue: String,
    val metricUnit: String,
    val dateRange: String,
    val summary: String,
    val statusLabel: String,
    val isCritical: Boolean
)

interface InsightsFeed {
    val patterns: StateFlow<List<PatternInsight>>
}
