package com.example.screens

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.effects.LiquidToggle
import com.example.effects.springClickable
import com.example.faces.LumenSettings
import com.example.faces.StyleFillMode
import com.example.feeds.LiveSensorTelemetryStatus
import com.example.icons.FlipGlyph
import com.example.icons.GlyphIcon
import com.example.system.OsPermissionsSnapshot
import com.example.system.SystemActions
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily
import com.example.theme.SpaceGroteskFontFamily

/**
 * Screen 13 ("settings"):
 * Matte-black grouped settings screen with live-applied toggles, Wake on Cover Screen toggle,
 * and System Access hub for Default Home Launcher, hardware sensors, location weather, mic, and calendar.
 */
@Composable
fun LumenSettingsScreen(
    settings: LumenSettings,
    osPermissions: OsPermissionsSnapshot,
    liveStatus: LiveSensorTelemetryStatus,
    onUpdateSettings: ((LumenSettings) -> LumenSettings) -> Unit,
    onToggleWakeOnCoverScreen: (Boolean) -> Unit,
    onRefreshCapabilities: () -> Unit,
    onDone: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lumen = FlipTheme.lumen
    val context = LocalContext.current
    val navBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()

    var pendingWakeEnableAfterPermission by remember { mutableStateOf(false) }

    val singlePermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { _ ->
        onRefreshCapabilities()
        if (pendingWakeEnableAfterPermission) {
            pendingWakeEnableAfterPermission = false
            onToggleWakeOnCoverScreen(true)
        }
    }

    val multiPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { _ ->
        onRefreshCapabilities()
    }

    val homeRoleLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) {
        onRefreshCapabilities()
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(lumen.canvas)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(top = 18.dp, bottom = 28.dp + navBottom),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = 560.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                // Header: "Settings" left, "Done" right
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Settings",
                        fontFamily = SpaceGroteskFontFamily,
                        fontWeight = FontWeight.Medium,
                        fontSize = 20.sp,
                        color = lumen.inkPrimary
                    )
                    Box(
                        modifier = Modifier
                            .height(40.dp)
                            .clip(RoundedCornerShape(50))
                            .background(lumen.pillActiveBg)
                            .testTag("settings_done_btn")
                            .springClickable(onClick = onDone)
                            .padding(horizontal = 16.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Done",
                            fontFamily = SpaceGroteskFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = 12.5.sp,
                            color = lumen.pillActiveInk
                        )
                    }
                }

                SettingsSectionHeader("LOOK")
                SettingsGroupCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        StyleFillMode.entries.forEach { mode ->
                            val active = settings.coverDefaultFill == mode
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(30.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(fillSwatchBrush(mode))
                                    .border(
                                        if (active) 2.dp else 0.75.dp,
                                        if (active) lumen.pillActiveBg else lumen.hairline,
                                        RoundedCornerShape(8.dp)
                                    )
                                    .springClickable { onUpdateSettings { it.copy(coverDefaultFill = mode) } }
                            )
                        }
                    }

                    SettingsCycleRow(
                        label = "Cover default fill",
                        value = settings.coverDefaultFill.label,
                        onClick = {
                            val all = StyleFillMode.entries
                            val next = all[(all.indexOf(settings.coverDefaultFill) + 1) % all.size]
                            onUpdateSettings { it.copy(coverDefaultFill = next) }
                        }
                    )
                    SettingsCycleRow(
                        label = "Main default fill",
                        value = settings.mainDefaultFill.label,
                        onClick = {
                            val all = StyleFillMode.entries
                            val next = all[(all.indexOf(settings.mainDefaultFill) + 1) % all.size]
                            onUpdateSettings { it.copy(mainDefaultFill = next) }
                        }
                    )
                    SettingsToggleRow(
                        label = "Start monochrome",
                        checked = settings.startMonochrome,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(startMonochrome = v) } },
                        testTag = "settings_monochrome_toggle"
                    )
                    SettingsToggleRow(
                        label = "Inherit to Main",
                        checked = settings.inheritToMain,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(inheritToMain = v) } },
                        testTag = "settings_inherit_main_toggle",
                        showDivider = false
                    )
                }

                SettingsSectionHeader("MOTION")
                SettingsGroupCard {
                    SettingsCycleRow(
                        label = "Motion level",
                        value = settings.motionLevel,
                        onClick = {
                            val opts = listOf("Full", "Reduced", "Off")
                            val next = opts[(opts.indexOf(settings.motionLevel) + 1) % opts.size]
                            onUpdateSettings { it.copy(motionLevel = next) }
                        }
                    )
                    SettingsToggleRow(
                        label = "Motion on AOD",
                        checked = settings.motionOnAod,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(motionOnAod = v) } },
                        testTag = "settings_motion_aod_toggle"
                    )
                    SettingsCycleRow(
                        label = "Motion speed",
                        value = "${settings.motionSpeedPercent}%",
                        onClick = {
                            val opts = listOf(75, 100, 125, 150)
                            val next = opts[(opts.indexOf(settings.motionSpeedPercent) + 1) % opts.size]
                            onUpdateSettings { it.copy(motionSpeedPercent = next) }
                        },
                        showDivider = false
                    )
                }

                SettingsSectionHeader("DATA")
                SettingsGroupCard {
                    SettingsCycleRow(
                        label = "Freshness",
                        value = settings.freshness,
                        onClick = {
                            val opts = listOf("On wake", "1 min", "Live")
                            val next = opts[(opts.indexOf(settings.freshness) + 1) % opts.size]
                            onUpdateSettings { it.copy(freshness = next) }
                        }
                    )
                    SettingsCycleRow(
                        label = "Areas on",
                        value = "${settings.areasOnCount} of 16",
                        onClick = {
                            val opts = listOf(8, 12, 16)
                            val next = opts[(opts.indexOf(settings.areasOnCount) + 1) % opts.size]
                            onUpdateSettings { it.copy(areasOnCount = next) }
                        }
                    )
                    SettingsToggleRow(
                        label = "Battery saver",
                        subtitle = "caps fps, drops blur and grain",
                        checked = settings.batterySaver,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(batterySaver = v) } },
                        testTag = "settings_battery_saver_toggle",
                        showDivider = false
                    )
                }

                SettingsSectionHeader("PRESETS")
                SettingsGroupCard {
                    SettingsCycleRow(
                        label = "Shuffle scope",
                        value = settings.shuffleScope,
                        onClick = {
                            val opts = listOf("Whole look", "Style only", "Pieces only")
                            val next = opts[(opts.indexOf(settings.shuffleScope) + 1) % opts.size]
                            onUpdateSettings { it.copy(shuffleScope = next) }
                        }
                    )
                    SettingsToggleRow(
                        label = "Lock composition",
                        checked = settings.lockComposition,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(lockComposition = v) } },
                        testTag = "settings_lock_comp_toggle"
                    )
                    SettingsCycleRow(
                        label = "Auto-rotate looks",
                        value = settings.autoRotateLooks,
                        onClick = {
                            val opts = listOf("Off", "Hourly", "Daily")
                            val next = opts[(opts.indexOf(settings.autoRotateLooks) + 1) % opts.size]
                            onUpdateSettings { it.copy(autoRotateLooks = next) }
                        },
                        showDivider = false
                    )
                }

                SettingsSectionHeader("COVER WAKE & LAUNCHER")
                SettingsGroupCard {
                    SettingsToggleRow(
                        label = "Wake on Cover Screen",
                        subtitle = "auto-boots Cover UI when folded & waking",
                        checked = settings.wakeOnCoverScreen,
                        onCheckedChange = { enable ->
                            if (enable &&
                                Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                                !osPermissions.hasNotifications
                            ) {
                                pendingWakeEnableAfterPermission = true
                                singlePermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                onToggleWakeOnCoverScreen(enable)
                            }
                        },
                        testTag = "settings_wake_cover_toggle"
                    )
                    SettingsCycleRow(
                        label = "Fold & Boot Listener",
                        value = if (settings.wakeOnCoverScreen || osPermissions.isDefaultHome) {
                            "Active (Hinge + Boot)"
                        } else {
                            "Standby"
                        },
                        accentValue = settings.wakeOnCoverScreen || osPermissions.isDefaultHome,
                        onClick = {
                            val next = !settings.wakeOnCoverScreen
                            if (next &&
                                Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                                !osPermissions.hasNotifications
                            ) {
                                pendingWakeEnableAfterPermission = true
                                singlePermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                onToggleWakeOnCoverScreen(next)
                            }
                        },
                        testTag = "settings_fold_boot_listener_row"
                    )
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                        SettingsCycleRow(
                            label = "Full-Screen Cover Wake",
                            value = if (osPermissions.canUseFullScreenIntent) "Allowed" else "Allow",
                            accentValue = osPermissions.canUseFullScreenIntent,
                            onClick = {
                                runCatching {
                                    context.startActivity(SystemActions.buildFullScreenIntentSettingsIntent(context))
                                }
                            },
                            testTag = "settings_fullscreen_intent_row"
                        )
                    }
                    SettingsCycleRow(
                        label = "Default Home Launcher",
                        value = if (osPermissions.isDefaultHome) "Active" else "Set Home",
                        accentValue = osPermissions.isDefaultHome,
                        onClick = {
                            runCatching {
                                homeRoleLauncher.launch(SystemActions.buildDefaultHomeIntent(context))
                            }
                        },
                        testTag = "settings_default_home_row"
                    )
                    SettingsCycleRow(
                        label = "Switch System Home",
                        value = "One UI / Picker",
                        onClick = {
                            runCatching {
                                context.startActivity(SystemActions.buildHomeSettingsIntent())
                            }
                        },
                        testTag = "settings_switch_home_row",
                        showDivider = false
                    )
                }

                SettingsSectionHeader("SYSTEM ACCESS")
                SettingsGroupCard {
                    SettingsCycleRow(
                        label = "Steps Sensor",
                        value = if (osPermissions.hasActivityRecognition) "Granted" else "Allow",
                        accentValue = osPermissions.hasActivityRecognition,
                        onClick = {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                singlePermissionLauncher.launch(Manifest.permission.ACTIVITY_RECOGNITION)
                            }
                        },
                        testTag = "settings_perm_steps"
                    )
                    SettingsCycleRow(
                        label = "Location & Weather",
                        value = if (osPermissions.hasLocation) "Granted" else "Allow",
                        accentValue = osPermissions.hasLocation,
                        onClick = {
                            singlePermissionLauncher.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                        },
                        testTag = "settings_perm_location"
                    )
                    SettingsCycleRow(
                        label = "Ambient Mic dB",
                        value = if (osPermissions.hasMicAudio) "Granted" else "Allow",
                        accentValue = osPermissions.hasMicAudio,
                        onClick = {
                            singlePermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        },
                        testTag = "settings_perm_mic"
                    )
                    SettingsCycleRow(
                        label = "Calendar Events",
                        value = if (osPermissions.hasCalendar) "Granted" else "Allow",
                        accentValue = osPermissions.hasCalendar,
                        onClick = {
                            singlePermissionLauncher.launch(Manifest.permission.READ_CALENDAR)
                        },
                        testTag = "settings_perm_calendar"
                    )
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        SettingsCycleRow(
                            label = "Wake Notifications",
                            value = if (osPermissions.hasNotifications) "Granted" else "Allow",
                            accentValue = osPermissions.hasNotifications,
                            onClick = {
                                singlePermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            },
                            testTag = "settings_perm_notifications"
                        )
                    }
                    SettingsCycleRow(
                        label = "Grant All OS Feeds",
                        value = "Request",
                        onClick = {
                            val list = buildList {
                                add(Manifest.permission.ACCESS_COARSE_LOCATION)
                                add(Manifest.permission.RECORD_AUDIO)
                                add(Manifest.permission.READ_CALENDAR)
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                    add(Manifest.permission.ACTIVITY_RECOGNITION)
                                }
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                    add(Manifest.permission.POST_NOTIFICATIONS)
                                }
                            }.toTypedArray()
                            multiPermissionLauncher.launch(list)
                        },
                        testTag = "settings_perm_all"
                    )
                    SettingsCycleRow(
                        label = "Android App Info",
                        value = "Open",
                        onClick = {
                            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                                data = Uri.fromParts("package", context.packageName, null)
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            runCatching { context.startActivity(intent) }
                        },
                        testTag = "settings_app_info_row",
                        showDivider = false
                    )
                }

                SettingsSectionHeader("LIVE FEEDS")
                SettingsGroupCard {
                    val feeds = listOf(
                        "Clock" to liveStatus.clockLive,
                        "Battery" to liveStatus.batteryLive,
                        "Light" to liveStatus.lightSensorPresent,
                        "Hinge" to liveStatus.hingeSensorPresent,
                        "Steps" to liveStatus.stepsSensorLive,
                        "Mic" to liveStatus.soundMicLive,
                        "Weather" to liveStatus.weatherLive,
                        "Calendar" to liveStatus.calendarLive
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        feeds.take(4).forEach { (name, on) ->
                            Text(
                                text = name,
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 9.5.sp,
                                color = if (on) lumen.pillActiveInk else lumen.inkMuted,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(if (on) lumen.pillActiveBg else lumen.hairline.copy(alpha = 0.35f))
                                    .border(0.75.dp, lumen.hairline, RoundedCornerShape(50))
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            )                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        feeds.drop(4).forEach { (name, on) ->
                            Text(
                                text = name,
                                fontFamily = JetBrainsMonoFontFamily,
                                fontSize = 9.5.sp,
                                color = if (on) lumen.pillActiveInk else lumen.inkMuted,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(if (on) lumen.pillActiveBg else lumen.hairline.copy(alpha = 0.35f))
                                    .border(0.75.dp, lumen.hairline, RoundedCornerShape(50))
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            )                        }
                    }
                }
                SettingsSectionHeader("ABOUT")
                SettingsGroupCard {
                    listOf(
                        "DEVICE" to "GALAXY Z FLIP 7 · COVER 948x1048",
                        "DOCUMENT" to "SCHEMA V3 · 15 BLOCK KINDS",
                        "BUILD" to "LUMEN 0.1 · FLIPOS BASE"
                    ).forEach { (k, v) ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(k, fontFamily = JetBrainsMonoFontFamily, fontSize = 10.sp, color = lumen.inkMuted)
                            Text(v, fontFamily = JetBrainsMonoFontFamily, fontSize = 10.sp, color = lumen.inkSecondary)
                        }
                    }
                }


            }
        }
    }
}

@Composable
private fun SettingsSectionHeader(title: String) {
    Text(
        text = title,
        fontFamily = JetBrainsMonoFontFamily,
        fontSize = 10.sp,
        letterSpacing = 1.4.sp,
        color = FlipTheme.lumen.inkMuted
    )
}

@Composable
private fun SettingsGroupCard(content: @Composable () -> Unit) {
    val lumen = FlipTheme.lumen
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(lumen.panel)
            .border(0.75.dp, lumen.hairline, RoundedCornerShape(14.dp))
            .padding(horizontal = 14.dp)
    ) {
        content()
    }
}

@Composable
private fun SettingsCycleRow(
    label: String,
    value: String,
    onClick: () -> Unit,
    accentValue: Boolean = false,
    testTag: String? = null,
    showDivider: Boolean = true
) {
    val lumen = FlipTheme.lumen
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .then(if (testTag != null) Modifier.testTag(testTag) else Modifier)
                .springClickable(onClick = onClick),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = label,
                fontFamily = SpaceGroteskFontFamily,
                fontSize = 14.sp,
                color = lumen.inkPrimary
            )
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = value,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 13.sp,
                    color = if (accentValue) lumen.accentCyan else lumen.inkSecondary
                )
                GlyphIcon(FlipGlyph.FORWARD_ARROW, size = 12.dp, color = lumen.inkMuted)
            }
        }
        if (showDivider) {
            HorizontalDivider(thickness = 0.5.dp, color = lumen.hairline)
        }
    }
}

@Composable
private fun SettingsToggleRow(
    label: String,
    subtitle: String? = null,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    testTag: String,
    showDivider: Boolean = true
) {
    val lumen = FlipTheme.lumen
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(if (subtitle != null) 60.dp else 52.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = label,
                    fontFamily = SpaceGroteskFontFamily,
                    fontSize = 14.sp,
                    color = lumen.inkPrimary
                )
                if (subtitle != null) {
                    Text(
                        text = subtitle,
                        fontFamily = JetBrainsMonoFontFamily,
                        fontSize = 10.sp,
                        color = lumen.inkMuted
                    )
                }
            }
            LiquidToggle(
                checked = checked,
                onCheckedChange = onCheckedChange,
                contentDesc = label,
                testTagName = testTag,
                trackWidth = 50.dp,
                trackHeight = 28.dp,
                activeColor = lumen.pillActiveBg,
                trackColor = lumen.cardElevated,
                inactiveThumbColor = lumen.inkSecondary
            )
        }
        if (showDivider) {
            HorizontalDivider(thickness = 0.5.dp, color = lumen.hairline)
        }
    }
}

private fun fillSwatchBrush(mode: StyleFillMode): Brush = when (mode) {
    StyleFillMode.SOLID -> Brush.verticalGradient(listOf(Color(0xFF16181D), Color(0xFF101216)))
    StyleFillMode.GRADIENT -> Brush.verticalGradient(listOf(Color(0xFF0E0E10), Color(0xFF2FA98C), Color(0xFFE4E2DC)))
    StyleFillMode.MESH -> Brush.linearGradient(listOf(Color(0xFF3FD3E6), Color(0xFFC9A2E8), Color(0xFF3B76F6)))
    StyleFillMode.NOISE -> Brush.verticalGradient(listOf(Color(0xFF0E0E10), Color(0xFF1C1F26)))
    StyleFillMode.THERMAL -> Brush.verticalGradient(listOf(Color(0xFF0B2777), Color(0xFF2C4898), Color(0xFF3854A4), Color(0xFF40BA9D)))
    StyleFillMode.DITHER -> Brush.horizontalGradient(listOf(Color(0xFF3FD3E6), Color(0xFF0E0E10), Color(0xFFC9A2E8)))
    StyleFillMode.IMAGE -> Brush.linearGradient(listOf(Color(0xFF22252B), Color(0xFF101216)))
}
