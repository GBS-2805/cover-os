package com.example.feeds

import com.example.icons.BadgeShape
import com.example.icons.TraySymbol
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class PreviewClockFeed(scope: CoroutineScope) : ClockFeed {
    private val _state = MutableStateFlow(
        ClockSnapshot(
            time24 = "04:17",
            time12 = "5:37",
            dateShort = "Thu 19 Nov",
            dateMainShort = "THU DEC 3",
            locationLabel = "COVINGTON",
            greetingLine = "Afternoon, Alfredo.",
            secondsTick = 0
        )
    )
    override val state: StateFlow<ClockSnapshot> = _state.asStateFlow()

    private val _availability = MutableStateFlow(FeedAvailability.READY)
    override val availability: StateFlow<FeedAvailability> = _availability.asStateFlow()

    init {
        scope.launch {
            while (true) {
                delay(1000L)
                _state.update { it.copy(secondsTick = (it.secondsTick + 1) % 60) }
            }
        }
    }

    fun pushLiveClock(
        time24: String,
        time12: String,
        dateShort: String,
        dateMainShort: String,
        greeting: String
    ) {
        _state.update {
            it.copy(
                time24 = time24,
                time12 = time12,
                dateShort = dateShort,
                dateMainShort = dateMainShort,
                greetingLine = greeting
            )
        }
    }
}

class PreviewStepsFeed : StepsFeed {
    private val monthSteps = listOf(
        4120, 5890, 6210, 4980, 9140, 8220, 7450,
        5430, 8810, 7920, 4310, 5940, 5120, 6100,
        4870, 7610, 3240, 3690, 9320, 6520, 9740,
        8960, 5110, 8450, 9120, 6204, 7830, 8640,
        7540, 5820, 8790
    )

    private val _state = MutableStateFlow(
        StepsSnapshot(
            todaySteps = 6204,
            dailyGoal = 8000,
            monthDays = monthSteps,
            monthAverage = monthSteps.average().toInt(),
            monthName = "November",
            insightSentence = "Consistent afternoon walks lifted your weekly cadence above 7,100 steps."
        )
    )
    override val state: StateFlow<StepsSnapshot> = _state.asStateFlow()

    private val _availability = MutableStateFlow(FeedAvailability.READY)
    override val availability: StateFlow<FeedAvailability> = _availability.asStateFlow()

    override fun addPreviewSteps(delta: Int) {
        _state.update { current ->
            val updated = (current.todaySteps + delta).coerceIn(0, 50000)
            current.copy(todaySteps = updated)
        }
    }

    fun pushLiveSteps(todaySteps: Int) {
        _state.update { current ->
            current.copy(
                todaySteps = todaySteps,
                insightSentence = if (todaySteps >= current.dailyGoal) {
                    "Daily step goal reached via device step counter."
                } else {
                    "Live step counter active · ${current.dailyGoal - todaySteps} remaining to goal."
                }
            )
        }
    }
}

class PreviewMediaSessionFeed(scope: CoroutineScope) : MediaSessionFeed {
    private val tracks = listOf(
        MediaSessionSnapshot(
            trackTitle = "Hold",
            artist = "Ninth Wave",
            album = "Infancy",
            isPlaying = true,
            positionMs = 94_000L,
            durationMs = 236_000L,
            queueCount = 12
        ),
        MediaSessionSnapshot(
            trackTitle = "Daydreaming",
            artist = "Radiohead",
            album = "A Moon Shaped Pool",
            isPlaying = true,
            positionMs = 48_000L,
            durationMs = 384_000L,
            queueCount = 12
        ),
        MediaSessionSnapshot(
            trackTitle = "Teardrop",
            artist = "Massive Attack",
            album = "Mezzanine",
            isPlaying = true,
            positionMs = 112_000L,
            durationMs = 329_000L,
            queueCount = 12
        )
    )
    private var trackIdx = 0

    private val _state = MutableStateFlow(tracks[0])
    override val state: StateFlow<MediaSessionSnapshot> = _state.asStateFlow()

    private val _availability = MutableStateFlow(FeedAvailability.READY)
    override val availability: StateFlow<FeedAvailability> = _availability.asStateFlow()

    init {
        scope.launch {
            while (true) {
                delay(1000L)
                _state.update { s ->
                    if (!s.isPlaying) s
                    else {
                        val next = s.positionMs + 1000L
                        if (next >= s.durationMs) s.copy(positionMs = 0L)
                        else s.copy(positionMs = next)
                    }
                }
            }
        }
    }

    override fun togglePlayPause() {
        _state.update { it.copy(isPlaying = !it.isPlaying) }
    }

    override fun skipNext() {
        trackIdx = (trackIdx + 1) % tracks.size
        val wasPlaying = _state.value.isPlaying
        _state.value = tracks[trackIdx].copy(isPlaying = wasPlaying, positionMs = 0L)
    }

    override fun skipPrevious() {
        trackIdx = if (trackIdx - 1 < 0) tracks.lastIndex else trackIdx - 1
        val wasPlaying = _state.value.isPlaying
        _state.value = tracks[trackIdx].copy(isPlaying = wasPlaying, positionMs = 0L)
    }

    override fun seekToFraction(fraction: Float) {
        _state.update { s ->
            s.copy(positionMs = (s.durationMs * fraction.coerceIn(0f, 1f)).toLong())
        }
    }
}

class PreviewCalendarFeed : CalendarFeed {
    private val _events = MutableStateFlow(
        listOf(
            CalendarEventSnapshot(
                id = "cal_1",
                title = "Design Critique — Hinge Split",
                startTimeLabel = "10:30",
                durationLabel = "45m",
                location = "Studio B",
                startsInMinutes = 25
            ),
            CalendarEventSnapshot(
                id = "cal_2",
                title = "Espresso with Mara",
                startTimeLabel = "13:15",
                durationLabel = "30m",
                location = "Covington Roasters",
                startsInMinutes = 190
            ),
            CalendarEventSnapshot(
                id = "cal_3",
                title = "Evening Coastal Walk",
                startTimeLabel = "18:00",
                durationLabel = "60m",
                location = "Pier 4",
                startsInMinutes = 475
            )
        )
    )
    override val events: StateFlow<List<CalendarEventSnapshot>> = _events.asStateFlow()

    private val _availability = MutableStateFlow(FeedAvailability.READY)
    override val availability: StateFlow<FeedAvailability> = _availability.asStateFlow()

    fun pushLiveEvents(events: List<CalendarEventSnapshot>) {
        _events.value = events
        _availability.value = if (events.isEmpty()) FeedAvailability.EMPTY else FeedAvailability.READY
    }
}

class PreviewBatteryFeed : BatteryFeed {
    private val _state = MutableStateFlow(
        BatterySnapshot(
            percent = 78,
            isCharging = false,
            ambientLux = 320,
            postureLabel = "still",
            headingLabel = "NE",
            estimatedHoursLeft = 14.5f
        )
    )
    override val state: StateFlow<BatterySnapshot> = _state.asStateFlow()

    private val _availability = MutableStateFlow(FeedAvailability.READY)
    override val availability: StateFlow<FeedAvailability> = _availability.asStateFlow()

    fun pushLiveBattery(percent: Int, isCharging: Boolean) {
        _state.update { current ->
            val hours = if (isCharging) 24.0f else ((percent / 100f) * 18.5f)
            current.copy(
                percent = percent.coerceIn(0, 100),
                isCharging = isCharging,
                estimatedHoursLeft = hours
            )
        }
    }
}

class PreviewWeatherFeed : WeatherFeed {
    private val conditions = listOf(
        WeatherSnapshot(11, 52, "cloudy", "Rain · 8°", 8, isSunny = false, humidityPercent = 76, uvIndex = 2, lastFetchedLabel = "2m ago"),
        WeatherSnapshot(16, 61, "clear", "Clear · 16°", 16, isSunny = true, humidityPercent = 48, uvIndex = 5, lastFetchedLabel = "just now"),
        WeatherSnapshot(8, 46, "rain", "Rain · 8°", 8, isSunny = false, humidityPercent = 84, uvIndex = 1, lastFetchedLabel = "just now")
    )
    private var idx = 0

    private val _state = MutableStateFlow(conditions[0])
    override val state: StateFlow<WeatherSnapshot> = _state.asStateFlow()

    private val _availability = MutableStateFlow(FeedAvailability.READY)
    override val availability: StateFlow<FeedAvailability> = _availability.asStateFlow()

    override fun refreshPreview() {
        idx = (idx + 1) % conditions.size
        _state.value = conditions[idx]
    }

    fun pushLiveWeather(tempC: Int, condition: String, isSunny: Boolean, humidity: Int) {
        val tempF = ((tempC * 9) / 5) + 32
        val capCond = condition.replaceFirstChar { it.uppercase() }
        _state.value = WeatherSnapshot(
            temperatureC = tempC,
            temperatureF = tempF,
            condition = condition,
            mainCondition = "$capCond · $tempC°",
            mainTempC = tempC,
            isSunny = isSunny,
            humidityPercent = humidity.coerceIn(0, 100),
            uvIndex = if (isSunny) 5 else 2,
            lastFetchedLabel = "live"
        )
    }
}

class PreviewRemindersFeed : RemindersFeed {
    private val _activeReminder = MutableStateFlow<ReminderSnapshot?>(
        ReminderSnapshot(
            id = "rem_1",
            text = "Remember the sea.",
            timeLabel = "07:30",
            enabled = true,
            hoursRemaining = 8
        )
    )
    override val activeReminder: StateFlow<ReminderSnapshot?> = _activeReminder.asStateFlow()

    private val _checklist = MutableStateFlow(
        listOf(
            ChecklistItem("chk_1", "Remember the sea.", checked = false),
            ChecklistItem("chk_2", "Calibrate halftone pitch", checked = true),
            ChecklistItem("chk_3", "Evening walk · 8k target", checked = false)
        )
    )
    override val checklist: StateFlow<List<ChecklistItem>> = _checklist.asStateFlow()

    private val _availability = MutableStateFlow(FeedAvailability.READY)
    override val availability: StateFlow<FeedAvailability> = _availability.asStateFlow()

    override fun toggleReminder(enabled: Boolean) {
        _activeReminder.update { it?.copy(enabled = enabled) }
    }

    override fun toggleChecklistItem(id: String) {
        _checklist.update { list ->
            list.map { item ->
                if (item.id == id) item.copy(checked = !item.checked) else item
            }
        }
    }

    override fun updateNoteText(text: String) {
        val clean = text.ifBlank { "Remember the sea." }
        _activeReminder.update { it?.copy(text = clean) }
    }
}

class PreviewAmbientTelemetryFeed(scope: CoroutineScope) : AmbientTelemetryFeed {
    @Volatile
    private var hasLiveSoundReading = false

    private val _state = MutableStateFlow(
        AmbientTelemetrySnapshot(
            soundDb = 41,
            ambientLux = 320,
            foldAngleDeg = 92,
            timerSecondsLeft = 190, // 3:10
            timerRunning = true,
            dayElapsedPercent = 68,
            sleepDurationLabel = "7h 12m"
        )
    )
    override val state: StateFlow<AmbientTelemetrySnapshot> = _state.asStateFlow()

    init {
        scope.launch {
            while (true) {
                delay(1000L)
                _state.update { s ->
                    val nextTimer = if (s.timerRunning && s.timerSecondsLeft > 0) {
                        s.timerSecondsLeft - 1
                    } else s.timerSecondsLeft
                    val nextDb = if (hasLiveSoundReading) s.soundDb else (39..43).random()
                    s.copy(timerSecondsLeft = nextTimer, soundDb = nextDb)
                }
            }
        }
    }

    override fun updateFoldAngle(deg: Int) {
        _state.update { it.copy(foldAngleDeg = deg.coerceIn(0, 180)) }
    }

    fun updateAmbientLux(lux: Int) {
        _state.update { it.copy(ambientLux = lux.coerceAtLeast(0)) }
    }

    fun updateLiveSoundDb(db: Int) {
        hasLiveSoundReading = true
        _state.update { it.copy(soundDb = db.coerceIn(20, 110)) }
    }

    fun updateDayElapsed(dayElapsed: Int) {
        _state.update { it.copy(dayElapsedPercent = dayElapsed.coerceIn(0, 100)) }
    }

    override fun toggleTimer() {
        _state.update { it.copy(timerRunning = !it.timerRunning) }
    }

    override fun resetTimer() {
        _state.update { it.copy(timerSecondsLeft = 190, timerRunning = true) }
    }
}

class PreviewInstalledAppsFeed : InstalledAppsFeed {
    private val _apps = MutableStateFlow(
        listOf(
            AppShortcut("app_browser", "Atlas Web", "Utility", TraySymbol.GLOBE, BadgeShape.CIRCLE, 0),
            AppShortcut("app_camera", "Cam", "Media", TraySymbol.CAMERA, BadgeShape.OVAL, 1),
            AppShortcut("app_clock", "Chrono", "Time", TraySymbol.CLOCK, BadgeShape.DIAMOND, 2),
            AppShortcut("app_flora", "Flora", "Journal", TraySymbol.FLOWER, BadgeShape.CIRCLE, 3),
            AppShortcut("app_health", "Fit", "Health", TraySymbol.PULSE, BadgeShape.CIRCLE, 1),
            AppShortcut("app_mail", "Inbox", "Social", TraySymbol.MAIL, BadgeShape.TICKET_STUB, 0),
            AppShortcut("app_maps", "Map", "Travel", TraySymbol.PIN, BadgeShape.STARBURST, 2),
            AppShortcut("app_music", "Tune", "Media", TraySymbol.MUSIC, BadgeShape.SCALLOP, 0),
            AppShortcut("app_notes", "Note", "Writing", TraySymbol.MENU, BadgeShape.OVAL, 3),
            AppShortcut("app_profile", "Me", "Core", TraySymbol.PERSON, BadgeShape.DIAMOND, 1),
            AppShortcut("app_tips", "Tips", "Vision", TraySymbol.BULB, BadgeShape.OVAL, 2),
            AppShortcut("app_set", "Set", "System", TraySymbol.SUN, BadgeShape.SCALLOP, 3)
        ).sortedBy { it.name }
    )
    override val apps: StateFlow<List<AppShortcut>> = _apps.asStateFlow()

    private val _quickToggles = MutableStateFlow(
        mapOf(
            "WI-FI" to true,
            "BT" to true,
            "DND" to false,
            "NFC" to true,
            "5G" to true,
            "SYNC" to false
        )
    )
    override val quickToggles: StateFlow<Map<String, Boolean>> = _quickToggles.asStateFlow()

    override fun updateBadgeShape(appId: String, shape: BadgeShape) {
        _apps.update { list ->
            list.map { if (it.id == appId) it.copy(badgeShape = shape) else it }
        }
    }

    override fun toggleQuickSetting(key: String) {
        _quickToggles.update { map ->
            val current = map[key] ?: false
            map + (key to !current)
        }
    }
}

class PreviewInsightsFeed : InsightsFeed {
    private val _patterns = MutableStateFlow(
        listOf(
            PatternInsight(
                id = "pat_1",
                headlineWord = "Cadence",
                metricValue = "6,204",
                metricUnit = "OF 8K STEPS",
                dateRange = "THU 19 NOV",
                summary = "Afternoon movement reached 78% of your daily goal.",
                statusLabel = "NORMAL",
                isCritical = false
            )
        )
    )
    override val patterns: StateFlow<List<PatternInsight>> = _patterns.asStateFlow()
}

class FeedContainer {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    val clockFeed = PreviewClockFeed(scope)
    val stepsFeed = PreviewStepsFeed()
    val mediaFeed = PreviewMediaSessionFeed(scope)
    val calendarFeed = PreviewCalendarFeed()
    val batteryFeed = PreviewBatteryFeed()
    val weatherFeed = PreviewWeatherFeed()
    val remindersFeed = PreviewRemindersFeed()
    val telemetryFeed = PreviewAmbientTelemetryFeed(scope)
    val appsFeed = PreviewInstalledAppsFeed()
    val insightsFeed = PreviewInsightsFeed()
}
