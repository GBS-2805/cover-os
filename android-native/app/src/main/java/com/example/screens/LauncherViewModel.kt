package com.example.screens

import android.app.Application
import android.view.KeyEvent
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.faces.BuiltinArtwork
import com.example.faces.CoverComposition
import com.example.faces.DataMetricKind
import com.example.faces.DefaultLumenPresets
import com.example.faces.DitherAlgorithm
import com.example.faces.DriftSpeed
import com.example.faces.EditorPosture
import com.example.faces.EditorPrimaryTab
import com.example.faces.GradientStop
import com.example.faces.GradientVariant
import com.example.faces.ImageFilterMode
import com.example.faces.ImageFraming
import com.example.faces.LauncherRepository
import com.example.faces.LumenLookPreset
import com.example.faces.LumenPiece
import com.example.faces.LumenSettings
import com.example.faces.NoiseAlgorithm
import com.example.faces.PersistedLauncherState
import com.example.faces.PieceCategory
import com.example.faces.PieceMotion
import com.example.faces.PieceTypeFinish
import com.example.faces.PieceTypeface
import com.example.faces.StyleFillMode
import com.example.faces.SurfaceConfig
import com.example.feeds.AndroidOsFeedBridge
import com.example.feeds.FeedContainer
import com.example.feeds.LiveSensorTelemetryStatus
import com.example.system.CoverWakeService
import com.example.system.FoldStateDetector
import com.example.system.InstalledLaunchableApp
import com.example.system.OsPermissionsSnapshot
import com.example.system.SystemActions
import com.example.theme.LookId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

enum class AppDestination {
    HOME,
    COVER_PLAY,
    EDITOR,
    SETTINGS
}

enum class PieceDetailTab(val label: String) {
    FILL("Fill"),
    MIDDLE("Middle"), // renders as "Type" for text pieces or "Data" for ring/metric pieces
    MOTION("Motion")
}

data class LumenUiState(
    val isLoaded: Boolean = false,
    val destination: AppDestination = AppDestination.HOME,
    val editorPosture: EditorPosture = EditorPosture.COVER,
    val editorTab: EditorPrimaryTab = EditorPrimaryTab.STYLE,
    val pieceCategory: PieceCategory = PieceCategory.TEXT,
    val inspectedPieceId: String? = null,
    val pieceDetailTab: PieceDetailTab = PieceDetailTab.MIDDLE,
    val selectedGradientStopId: String? = null,
    val activePresetId: String = "look_ninth_wave",
    val coverConfig: SurfaceConfig = DefaultLumenPresets.defaultCoverConfig(),
    val mainConfig: SurfaceConfig = DefaultLumenPresets.defaultMainConfig(),
    val presets: List<LumenLookPreset> = DefaultLumenPresets.initialPresets(),
    val settings: LumenSettings = LumenSettings(),
    val undoStack: List<Pair<SurfaceConfig, SurfaceConfig>> = emptyList(),
    val redoStack: List<Pair<SurfaceConfig, SurfaceConfig>> = emptyList(),
    val isFlexModeOverride: Boolean = false,
    val showMusicQuickSheet: Boolean = false,
    val showNotesQuickDialog: Boolean = false,
    val showAppsDrawerSheet: Boolean = false,
    val torchEnabled: Boolean = false,
    val osPermissions: OsPermissionsSnapshot = OsPermissionsSnapshot(),
    val liveTelemetryStatus: LiveSensorTelemetryStatus = LiveSensorTelemetryStatus(),
    val installedApps: List<InstalledLaunchableApp> = emptyList(),
    val pinnedAppPackages: List<String> = emptyList(),
    val toastMessage: String? = null
) {
    val activeSurfaceConfig: SurfaceConfig
        get() = if (editorPosture == EditorPosture.COVER) coverConfig else mainConfig

    val inspectedPiece: LumenPiece?
        get() = inspectedPieceId?.let { id -> activeSurfaceConfig.pieces.find { it.id == id } }

    val canUndo: Boolean get() = undoStack.isNotEmpty()
    val canRedo: Boolean get() = redoStack.isNotEmpty()
}

class LauncherViewModel(application: Application) : AndroidViewModel(application) {
    private val appContext = application.applicationContext
    val feeds = FeedContainer()
    private val repository = LauncherRepository(appContext)
    private val osFeedBridge = AndroidOsFeedBridge(appContext, viewModelScope, feeds)

    private val _uiState = MutableStateFlow(LumenUiState())
    val uiState: StateFlow<LumenUiState> = _uiState.asStateFlow()
    private var hydratedFromUnlockedStorage = false

    init {
        osFeedBridge.start()
        viewModelScope.launch {
            osFeedBridge.liveStatus.collect { status ->
                _uiState.update { it.copy(liveTelemetryStatus = status) }
            }
        }
        viewModelScope.launch {
            hydrateStateFromStorage()
        }
    }

    private suspend fun hydrateStateFromStorage() {
        val unlocked = SystemActions.isUserUnlocked(appContext)
        val loaded = repository.loadState()
        val perms = SystemActions.readPermissionsSnapshot(appContext)
        if (unlocked) {
            hydratedFromUnlockedStorage = true
            FoldStateDetector.saveWakeOnCoverPref(appContext, loaded.settings.wakeOnCoverScreen)
        }
        val wakePref = loaded.settings.wakeOnCoverScreen ||
            FoldStateDetector.isWakeOnCoverEnabled(appContext)
        CoverWakeService.syncServiceState(
            appContext,
            wakePref || perms.isDefaultHome
        )
        val apps = withContext(Dispatchers.IO) { SystemActions.queryInstalledApps(appContext) }
        val resolvedPins = loaded.pinnedAppPackages
            .filter { pkg -> apps.any { it.packageName == pkg } }
            .ifEmpty { selectDefaultPinnedPackages(apps) }
        _uiState.update {
            it.copy(
                isLoaded = true,
                activePresetId = loaded.activePresetId,
                coverConfig = loaded.coverConfig,
                mainConfig = loaded.mainConfig,
                presets = loaded.presets.ifEmpty { DefaultLumenPresets.initialPresets() },
                settings = loaded.settings,
                osPermissions = perms,
                installedApps = apps,
                pinnedAppPackages = resolvedPins
            )
        }
    }

    private fun selectDefaultPinnedPackages(apps: List<InstalledLaunchableApp>): List<String> {
        val priorityHints = listOf(
            "dialer", "phone", "contacts", "messaging", "mms", "messages",
            "chrome", "browser", "camera", "gallery", "photos",
            "maps", "spotify", "youtube", "music", "calendar", "settings"
        )
        val picked = mutableListOf<String>()
        for (hint in priorityHints) {
            val match = apps.firstOrNull { app ->
                app.packageName.lowercase().contains(hint) || app.label.lowercase().contains(hint)
            }
            if (match != null && match.packageName !in picked) {
                picked += match.packageName
            }
            if (picked.size >= 8) break
        }
        if (picked.size < 8) {
            for (app in apps) {
                if (app.packageName !in picked) picked += app.packageName
                if (picked.size >= 8) break
            }
        }
        return picked
    }

    override fun onCleared() {
        osFeedBridge.stop()
        super.onCleared()
    }

    fun refreshOsCapabilities() {
        osFeedBridge.refreshPermissionsAndBindings()
        viewModelScope.launch {
            if (!hydratedFromUnlockedStorage && SystemActions.isUserUnlocked(appContext)) {
                hydrateStateFromStorage()
            } else {
                val perms = SystemActions.readPermissionsSnapshot(appContext)
                val apps = withContext(Dispatchers.IO) { SystemActions.queryInstalledApps(appContext) }
                _uiState.update { it.copy(osPermissions = perms, installedApps = apps) }
            }
        }
    }

    fun navigateTo(dest: AppDestination) {
        _uiState.update {
            it.copy(
                destination = dest,
                inspectedPieceId = if (dest == AppDestination.EDITOR) it.inspectedPieceId else null
            )
        }
    }

    fun openEditor(
        posture: EditorPosture = EditorPosture.COVER,
        tab: EditorPrimaryTab = EditorPrimaryTab.STYLE,
        fillModeOverride: StyleFillMode? = null
    ) {
        _uiState.update { s ->
            val updatedCover = if (fillModeOverride != null && posture == EditorPosture.COVER) {
                s.coverConfig.copy(fillMode = fillModeOverride)
            } else s.coverConfig
            s.copy(
                destination = AppDestination.EDITOR,
                editorPosture = posture,
                editorTab = tab,
                inspectedPieceId = null,
                coverConfig = updatedCover
            )
        }
    }

    fun setEditorPosture(posture: EditorPosture) {
        _uiState.update { it.copy(editorPosture = posture, inspectedPieceId = null) }
    }

    fun setEditorTab(tab: EditorPrimaryTab) {
        _uiState.update { it.copy(editorTab = tab, inspectedPieceId = null) }
    }

    fun setPieceCategory(cat: PieceCategory) {
        _uiState.update { it.copy(pieceCategory = cat) }
    }

    fun openPieceInspector(pieceId: String) {
        _uiState.update {
            it.copy(
                inspectedPieceId = pieceId,
                pieceDetailTab = PieceDetailTab.MIDDLE
            )
        }
    }

    fun closePieceInspector() {
        _uiState.update { it.copy(inspectedPieceId = null) }
    }

    fun setPieceDetailTab(tab: PieceDetailTab) {
        _uiState.update { it.copy(pieceDetailTab = tab) }
    }

    fun selectGradientStop(stopId: String) {
        _uiState.update { it.copy(selectedGradientStopId = stopId) }
    }

    fun updateActiveSurface(recordUndo: Boolean = true, transform: (SurfaceConfig) -> SurfaceConfig) {
        _uiState.update { state ->
            val currentCover = state.coverConfig
            val currentMain = state.mainConfig
            val nextUndo = if (recordUndo) {
                (state.undoStack + (currentCover to currentMain)).takeLast(24)
            } else state.undoStack
            val nextRedo = if (recordUndo) emptyList() else state.redoStack

            if (state.editorPosture == EditorPosture.COVER) {
                val newCover = transform(currentCover)
                val newMain = if (state.settings.inheritToMain) {
                    currentMain.copy(
                        fillMode = newCover.fillMode,
                        solidColorArgb = newCover.solidColorArgb,
                        gradientVariant = newCover.gradientVariant,
                        gradientStops = newCover.gradientStops,
                        gradientAngle = newCover.gradientAngle,
                        meshPaletteArgb = newCover.meshPaletteArgb,
                        noiseAlgorithm = newCover.noiseAlgorithm,
                        ditherAlgorithm = newCover.ditherAlgorithm,
                        ditherPaletteArgb = newCover.ditherPaletteArgb,
                        artwork = newCover.artwork,
                        customImageUri = newCover.customImageUri,
                        imageFilter = newCover.imageFilter,
                        surfaceTexture = newCover.surfaceTexture,
                        textureStrength = newCover.textureStrength,
                        grain = newCover.grain
                    )
                } else currentMain
                state.copy(
                    coverConfig = newCover,
                    mainConfig = newMain,
                    undoStack = nextUndo,
                    redoStack = nextRedo
                )
            } else {
                state.copy(
                    mainConfig = transform(currentMain),
                    undoStack = nextUndo,
                    redoStack = nextRedo
                )
            }
        }
        persist()
    }

    fun updateInspectedPiece(transform: (LumenPiece) -> LumenPiece) {
        val id = _uiState.value.inspectedPieceId ?: return
        updateActiveSurface { surface ->
            surface.copy(
                pieces = surface.pieces.map { piece ->
                    if (piece.id == id) transform(piece) else piece
                }
            )
        }
    }

    fun togglePieceEnabledOrSelect(pieceId: String) {
        val current = _uiState.value.activeSurfaceConfig.pieces.find { it.id == pieceId } ?: return
        if (!current.enabled) {
            updateActiveSurface { surface ->
                surface.copy(pieces = surface.pieces.map { if (it.id == pieceId) it.copy(enabled = true) else it })
            }
        }
        openPieceInspector(pieceId)
    }

    fun addCustomPiece() {
        val count = _uiState.value.activeSurfaceConfig.pieces.size + 1
        val newPiece = LumenPiece(
            id = "piece_custom_$count",
            name = "Signal $count",
            category = _uiState.value.pieceCategory,
            metricKind = DataMetricKind.FOLD,
            enabled = true,
            sizePercent = 84,
            motion = PieceMotion.PULSE,
            typeface = PieceTypeface.MONO,
            boundFeedLabel = "Ambient — lux sensor · live"
        )
        updateActiveSurface { it.copy(pieces = it.pieces + newPiece) }
        openPieceInspector(newPiece.id)
        showFeedback("Added ${newPiece.name}")
    }

    fun selectDataMetric(metric: DataMetricKind) {
        updateActiveSurface { surface ->
            val updatedPieces = surface.pieces.map { p ->
                if (p.metricKind == metric) p.copy(enabled = true) else p
            }
            surface.copy(
                selectedMetric = metric,
                pieces = updatedPieces
            )
        }
    }

    fun cycleGradientStopColor(stopId: String) {
        val palette = listOf(
            0xFF0E0E10L, 0xFF2FA98CL, 0xFF3FD3E6L, 0xFF5BC8D8L,
            0xFFC9A2E8L, 0xFFE6B3D9L, 0xFFB6E83AL, 0xFFF5F5F7L
        )
        updateActiveSurface { surface ->
            surface.copy(
                gradientStops = surface.gradientStops.map { stop ->
                    if (stop.id != stopId) stop
                    else {
                        val idx = palette.indexOf(stop.colorArgb)
                        val nextColor = palette[(idx + 1) % palette.size]
                        stop.copy(colorArgb = nextColor)
                    }
                }
            )
        }
    }

    fun addMeshPaletteColor() {
        val extras = listOf(0xFFE4F7B0L, 0xFF2FA98CL, 0xFFB6E83AL, 0xFF7B61FFL, 0xFF4BA3FFL)
        updateActiveSurface { surface ->
            val current = surface.meshPaletteArgb
            val next = if (current.size >= 6) current.dropLast(1)
            else current + extras[current.size % extras.size]
            surface.copy(meshPaletteArgb = next)
        }
    }

    fun addDitherPaletteColor() {
        val extras = listOf(0xFFE4F7B0L, 0xFF39D2E6L, 0xFFC9A2E8L, 0xFFF5F5F7L)
        updateActiveSurface { surface ->
            val current = surface.ditherPaletteArgb
            val next = if (current.size >= 4) current.take(3)
            else current + extras[current.size % extras.size]
            surface.copy(ditherPaletteArgb = next)
        }
    }

    fun cycleMeshColorAt(index: Int) {
        val cycle = listOf(0xFFC9A2E8L, 0xFF3FD3E6L, 0xFF2FA98CL, 0xFF3B76F6L, 0xFFE6B3D9L, 0xFFE4F7B0L, 0xFFE4E2DCL)
        updateActiveSurface { surface ->
            val updated = surface.meshPaletteArgb.toMutableList()
            if (index in updated.indices) {
                val next = cycle[(cycle.indexOf(updated[index]) + 1) % cycle.size]
                updated[index] = next
            }
            surface.copy(meshPaletteArgb = updated)
        }
    }

    fun cycleDitherColorAt(index: Int) {
        val cycle = listOf(0xFF3FD3E6L, 0xFFC9A2E8L, 0xFF0E0E10L, 0xFFB6E83AL, 0xFFD8F34EL, 0xFFF5F5F7L)
        updateActiveSurface { surface ->
            val updated = surface.ditherPaletteArgb.toMutableList()
            if (index in updated.indices) {
                val next = cycle[(cycle.indexOf(updated[index]) + 1) % cycle.size]
                updated[index] = next
            }
            surface.copy(ditherPaletteArgb = updated)
        }
    }

    fun cycleArtwork() {
        val all = BuiltinArtwork.entries
        updateActiveSurface { surface ->
            val next = all[(all.indexOf(surface.artwork) + 1) % all.size]
            surface.copy(artwork = next, customImageUri = null)
        }
    }

    fun setCustomImageUri(uriString: String) {
        updateActiveSurface { surface ->
            surface.copy(
                fillMode = StyleFillMode.IMAGE,
                customImageUri = uriString
            )
        }
        showFeedback("Artwork updated")
    }

    fun applyLookPreset(preset: LumenLookPreset) {
        _uiState.update { state ->
            state.copy(
                activePresetId = preset.id,
                coverConfig = preset.coverConfig,
                mainConfig = preset.mainConfig,
                undoStack = (state.undoStack + (state.coverConfig to state.mainConfig)).takeLast(24),
                redoStack = emptyList()
            )
        }
        persist()
        showFeedback("Applied ${preset.name}")
    }

    fun saveCurrentAsLookPreset(name: String) {
        val clean = name.trim().ifBlank { "Studio ${_uiState.value.presets.size + 1}" }
        val state = _uiState.value
        val accent = when (state.coverConfig.fillMode) {
            StyleFillMode.GRADIENT -> state.coverConfig.gradientStops.lastOrNull()?.colorArgb ?: 0xFF2FA98CL
            StyleFillMode.MESH -> state.coverConfig.meshPaletteArgb.firstOrNull() ?: 0xFFC9A2E8L
            StyleFillMode.DITHER -> state.coverConfig.ditherPaletteArgb.firstOrNull() ?: 0xFF39D2E6L
            StyleFillMode.THERMAL -> 0xFF40BA9DL
            else -> 0xFF2FA98CL
        }
        val preset = LumenLookPreset(
            id = "look_${UUID.randomUUID().toString().take(6)}",
            name = clean,
            subtitleTag = "${state.coverConfig.fillMode.label} fill · now",
            coverConfig = state.coverConfig,
            mainConfig = state.mainConfig,
            accentPreviewArgb = accent
        )
        _uiState.update { it.copy(presets = listOf(preset) + it.presets, activePresetId = preset.id) }
        persist()
        showFeedback("Saved \"$clean\"")
    }

    fun shuffleActiveSurface() {
        val state = _uiState.value
        val scope = state.settings.shuffleScope
        val lockComp = state.settings.lockComposition

        if (scope == "Whole look" && state.presets.size > 1) {
            val candidates = state.presets.filterNot { it.id == state.activePresetId }
            val picked = candidates.random()
            val mergedCover = if (lockComp) {
                picked.coverConfig.copy(
                    composition = state.coverConfig.composition,
                    pieces = state.coverConfig.pieces
                )
            } else picked.coverConfig
            _uiState.update {
                it.copy(
                    activePresetId = picked.id,
                    coverConfig = mergedCover,
                    undoStack = (it.undoStack + (it.coverConfig to it.mainConfig)).takeLast(24),
                    redoStack = emptyList()
                )
            }
            persist()
            showFeedback("Shuffled to ${picked.name}")
            return
        }

        updateActiveSurface { surface ->
            val nextMode = if (scope == "Pieces only") surface.fillMode
            else StyleFillMode.entries.random()
            val nextFinish = if (scope == "Style only") null else PieceTypeFinish.entries.random()
            val nextComp = if (lockComp) surface.composition else CoverComposition.entries.random()
            surface.copy(
                fillMode = nextMode,
                noiseAlgorithm = NoiseAlgorithm.entries.random(),
                ditherAlgorithm = DitherAlgorithm.entries.random(),
                gradientAngle = listOf(45f, 90f, 135f, 180f, 225f).random(),
                composition = nextComp,
                pieces = if (nextFinish != null) {
                    surface.pieces.map { p ->
                        if (p.id == "piece_clock") p.copy(typeFinish = nextFinish) else p
                    }
                } else surface.pieces
            )
        }
        showFeedback("Shuffled $scope")
    }

    fun undo() {
        _uiState.update { state ->
            val prev = state.undoStack.lastOrNull() ?: return@update state
            state.copy(
                coverConfig = prev.first,
                mainConfig = prev.second,
                undoStack = state.undoStack.dropLast(1),
                redoStack = (state.redoStack + (state.coverConfig to state.mainConfig)).takeLast(24)
            )
        }
        persist()
    }

    fun redo() {
        _uiState.update { state ->
            val next = state.redoStack.lastOrNull() ?: return@update state
            state.copy(
                coverConfig = next.first,
                mainConfig = next.second,
                undoStack = (state.undoStack + (state.coverConfig to state.mainConfig)).takeLast(24),
                redoStack = state.redoStack.dropLast(1)
            )
        }
        persist()
    }

    fun updateSettings(transform: (LumenSettings) -> LumenSettings) {
        _uiState.update { state ->
            val updated = transform(state.settings)
            val syncedMain = if (updated.inheritToMain) {
                state.mainConfig.copy(
                    fillMode = state.coverConfig.fillMode,
                    gradientVariant = state.coverConfig.gradientVariant,
                    gradientStops = state.coverConfig.gradientStops,
                    meshPaletteArgb = state.coverConfig.meshPaletteArgb,
                    noiseAlgorithm = state.coverConfig.noiseAlgorithm,
                    ditherAlgorithm = state.coverConfig.ditherAlgorithm,
                    ditherPaletteArgb = state.coverConfig.ditherPaletteArgb,
                    artwork = state.coverConfig.artwork,
                    customImageUri = state.coverConfig.customImageUri,
                    imageFilter = state.coverConfig.imageFilter,
                    surfaceTexture = state.coverConfig.surfaceTexture,
                    textureStrength = state.coverConfig.textureStrength,
                    grain = state.coverConfig.grain
                )
            } else state.mainConfig
            state.copy(settings = updated, mainConfig = syncedMain)
        }
        persist()
    }

    fun setWakeOnCoverScreen(enabled: Boolean) {
        updateSettings { it.copy(wakeOnCoverScreen = enabled) }
        FoldStateDetector.saveWakeOnCoverPref(appContext, enabled)
        CoverWakeService.syncServiceState(
            appContext,
            enabled || SystemActions.isDefaultHomeLauncher(appContext)
        )
        showFeedback(if (enabled) "Cover wake & fold listener active" else "Cover wake disabled")
    }

    fun toggleTorch() {
        val next = SystemActions.toggleTorch(appContext)
        if (next != null) {
            _uiState.update { it.copy(torchEnabled = next) }
            showFeedback(if (next) "Torch on" else "Torch off")
        } else {
            showFeedback("Flash unavailable")
        }
    }

    fun mediaTogglePlayPause() {
        feeds.mediaFeed.togglePlayPause()
        SystemActions.dispatchMediaKey(appContext, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
    }

    fun mediaSkipNext() {
        feeds.mediaFeed.skipNext()
        SystemActions.dispatchMediaKey(appContext, KeyEvent.KEYCODE_MEDIA_NEXT)
    }

    fun mediaSkipPrevious() {
        feeds.mediaFeed.skipPrevious()
        SystemActions.dispatchMediaKey(appContext, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
    }

    fun refreshWeatherAndLiveSensors() {
        if (_uiState.value.osPermissions.hasLocation) {
            osFeedBridge.fetchLiveWeather()
            showFeedback("Refreshing live weather")
        } else {
            feeds.weatherFeed.refreshPreview()
            showFeedback("Preview weather · allow Location in Settings")
        }
        if (_uiState.value.osPermissions.hasMicAudio) {
            osFeedBridge.sampleAmbientSoundBurst()
        }
        if (_uiState.value.osPermissions.hasCalendar) {
            osFeedBridge.fetchCalendarEvents()
        }
    }

    fun openAppsDrawer(open: Boolean) {
        if (open) {
            _uiState.update { it.copy(showAppsDrawerSheet = true) }
            viewModelScope.launch {
                val apps = withContext(Dispatchers.IO) { SystemActions.queryInstalledApps(appContext) }
                _uiState.update { it.copy(installedApps = apps) }
            }
        } else {
            _uiState.update { it.copy(showAppsDrawerSheet = false) }
        }
    }

    fun togglePinApp(packageName: String, label: String) {
        _uiState.update { state ->
            val exists = packageName in state.pinnedAppPackages
            val next = if (exists) {
                state.pinnedAppPackages - packageName
            } else {
                (state.pinnedAppPackages + packageName).takeLast(12)
            }
            state.copy(
                pinnedAppPackages = next,
                toastMessage = if (exists) "Removed $label from Home" else "Pinned $label to Home"
            )
        }
        persist()
    }

    fun launchInstalledApp(packageName: String, label: String) {
        val launched = SystemActions.launchApp(appContext, packageName)
        _uiState.update { it.copy(showAppsDrawerSheet = false) }
        if (!launched) {
            showFeedback("Unable to open $label")
        }
    }

    fun handleCoverQuickAction(action: String) {
        when (action.lowercase()) {
            "home" -> navigateTo(AppDestination.HOME)
            "set" -> navigateTo(AppDestination.SETTINGS)
            "torch" -> toggleTorch()
            "tune" -> {
                mediaTogglePlayPause()
                showFeedback("Media playback toggled")
            }
            "note" -> setShowNotesDialog(true)
            "apps" -> openAppsDrawer(true)
            "fit" -> {
                if (_uiState.value.osPermissions.hasActivityRecognition) {
                    osFeedBridge.refreshPermissionsAndBindings()
                    showFeedback("Live steps synced")
                } else {
                    feeds.stepsFeed.addPreviewSteps(250)
                    showFeedback("+250 steps logged")
                }
            }
            "tips" -> openEditor(EditorPosture.COVER, EditorPrimaryTab.STYLE)
            else -> {
                val opened = SystemActions.launchSystemShortcut(appContext, action)
                if (!opened) {
                    showFeedback("No app handler for $action")
                }
            }
        }
    }

    fun toggleFlexOverride() {
        _uiState.update { it.copy(isFlexModeOverride = !it.isFlexModeOverride) }
    }

    fun setShowMusicSheet(show: Boolean) {
        _uiState.update { it.copy(showMusicQuickSheet = show) }
    }

    fun setShowNotesDialog(show: Boolean) {
        _uiState.update { it.copy(showNotesQuickDialog = show) }
    }

    fun updateNoteText(text: String) {
        feeds.remindersFeed.updateNoteText(text)
        val clean = text.ifBlank { "Remember the sea." }
        _uiState.update {
            it.copy(
                coverConfig = it.coverConfig.copy(noteText = clean),
                showNotesQuickDialog = false
            )
        }
        persist()
        showFeedback("Note updated")
    }

    fun showFeedback(message: String) {
        _uiState.update { it.copy(toastMessage = message) }
    }

    fun clearFeedback() {
        _uiState.update { it.copy(toastMessage = null) }
    }

    private fun persist() {
        val s = _uiState.value
        viewModelScope.launch {
            repository.saveState(
                PersistedLauncherState(
                    schemaVersion = 3,
                    activeLookId = LookId.NOCTURNE,
                    activeFaceId = s.activePresetId,
                    activePresetId = s.activePresetId,
                    coverConfig = s.coverConfig,
                    mainConfig = s.mainConfig,
                    presets = s.presets,
                    pinnedAppPackages = s.pinnedAppPackages,
                    settings = s.settings
                )
            )
        }
    }
}
