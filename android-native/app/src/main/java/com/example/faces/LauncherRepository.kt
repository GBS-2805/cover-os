package com.example.faces

import android.content.Context
import com.example.system.SystemActions
import com.example.theme.LookId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File

/**
 * Local JSON persistence for Lumen: stores independent Cover & Main SurfaceConfigs,
 * saved Looks gallery presets, Settings, and backward-compatible schema v3 migration.
 * Direct Boot safe: falls back to in-memory defaults while Credential-Encrypted storage is locked.
 */
class LauncherRepository(private val context: Context) {

    private val json = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private val stateFile: File
        get() = File(context.filesDir, "lumen_state.json")

    private val legacyStateFile: File
        get() = File(context.filesDir, "flipos_state.json")

    private val layoutsDir: File
        get() = File(context.filesDir, "layouts").apply { mkdirs() }

    suspend fun loadState(): PersistedLauncherState = withContext(Dispatchers.IO) {
        val unlocked = SystemActions.isUserUnlocked(context)
        val existing = if (unlocked) {
            runCatching {
                when {
                    stateFile.exists() -> json.decodeFromString<PersistedLauncherState>(stateFile.readText())
                    legacyStateFile.exists() -> json.decodeFromString<PersistedLauncherState>(legacyStateFile.readText())
                    else -> null
                }
            }.getOrNull()
        } else {
            null
        }

        if (existing != null && existing.schemaVersion >= 3 && existing.presets.isNotEmpty()) {
            val defaultPresets = DefaultLumenPresets.initialPresets()
            val existingIds = existing.presets.map { it.id }.toSet()
            val missingDefaults = defaultPresets.filterNot { it.id in existingIds }
            if (missingDefaults.isEmpty()) existing
            else existing.copy(presets = existing.presets + missingDefaults)
        } else {
            val presets = DefaultLumenPresets.initialPresets()
            val seed = PersistedLauncherState(
                schemaVersion = 3,
                activeLookId = LookId.NOCTURNE,
                activeFaceId = presets.first().id,
                coverLayoutsByLook = existing?.coverLayoutsByLook ?: mapOf(
                    LookId.NOCTURNE.name to DefaultFaces.defaultCoverBlocks()
                ),
                homeLayoutsByLook = existing?.homeLayoutsByLook ?: mapOf(
                    LookId.NOCTURNE.name to DefaultFaces.defaultHomeBlocks()
                ),
                faces = existing?.faces?.ifEmpty { DefaultFaces.prefilledGalleryFaces() }
                    ?: DefaultFaces.prefilledGalleryFaces(),
                badgeOverrides = existing?.badgeOverrides ?: emptyMap(),
                activePresetId = presets.first().id,
                coverConfig = DefaultLumenPresets.defaultCoverConfig(),
                mainConfig = DefaultLumenPresets.defaultMainConfig(),
                presets = presets,
                settings = LumenSettings()
            )
            if (unlocked) {
                saveStateInternal(seed)
            }
            seed
        }
    }

    suspend fun saveState(state: PersistedLauncherState) = withContext(Dispatchers.IO) {
        if (SystemActions.isUserUnlocked(context)) {
            saveStateInternal(state)
        }
    }

    private fun saveStateInternal(state: PersistedLauncherState) {
        runCatching {
            stateFile.writeText(json.encodeToString(state))
            File(layoutsDir, "cover_active.json").writeText(json.encodeToString(state.coverConfig))
            File(layoutsDir, "main_active.json").writeText(json.encodeToString(state.mainConfig))
        }
    }
}
