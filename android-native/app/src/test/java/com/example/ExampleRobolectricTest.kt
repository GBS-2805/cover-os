package com.example

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Rect
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp
import androidx.test.core.app.ApplicationProvider
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowLayoutInfo
import com.example.system.BootAndFoldReceiver
import com.example.system.CoverWakeService
import com.example.system.DeviceFoldPosture
import com.example.system.DisplayScreenConfiguration
import com.example.system.FoldPostureState
import com.example.system.FoldStateDetector
import com.example.system.FoldStateMonitor
import com.example.system.NavHostRenderMode
import com.example.system.ScreenLayoutMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {

  @get:Rule
  val composeRule = createAndroidComposeRule<MainActivity>()

  @Test
  fun `read string from context`() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val appName = context.getString(R.string.app_name)
    assertEquals("Lumen", appName)
  }

  private fun step(ms: Long = 280L) {
    val frames = (ms / 40L).toInt().coerceAtLeast(1)
    repeat(frames) {
      composeRule.mainClock.advanceTimeBy(40L)
    }
  }

  @Test
  @Config(qualifiers = "w411dp-h915dp")
  fun `launch MainActivity and exercise all screens and new effects`() {
    composeRule.mainClock.autoAdvance = false
    step(280L)
    composeRule.onNodeWithTag("home_os_telemetry_card").assertIsDisplayed()
    composeRule.onNodeWithTag("home_os_media_card").assertIsDisplayed()
    composeRule.onNodeWithTag("home_search_apps_pill").assertIsDisplayed()
    composeRule.onNodeWithTag("home_page_toggle_pill").assertIsDisplayed()
    composeRule.onNodeWithTag("home_dock_editor").performClick()
    step(280L)

    composeRule.onNodeWithTag("editor_tab_looks").performClick()
    step(250L)
    composeRule.onNodeWithTag("look_card_look_future_grunge").performClick()
    step(250L)
    composeRule.onNodeWithTag("look_card_look_tuna_halftone").performClick()
    step(250L)
    composeRule.onNodeWithTag("look_card_look_y2k_chrome").performClick()
    step(250L)

    composeRule.onNodeWithTag("editor_tab_pieces").performClick()
    step(250L)
    composeRule.onNodeWithTag("editor_tab_data").performClick()
    step(250L)
    composeRule.onNodeWithTag("editor_tab_style").performClick()
    step(250L)

    composeRule.onNodeWithTag("editor_play_btn").performClick()
    step(250L)
    composeRule.onNodeWithTag("cover_dock_set").performClick()
    step(250L)
    // The rebuilt settings list puts these rows below the fold, and scrolling only
    // settles on the auto-advancing clock.
    composeRule.mainClock.autoAdvance = true
    composeRule.onNodeWithTag("settings_wake_cover_toggle").performScrollTo().assertIsDisplayed()
    composeRule.onNodeWithTag("settings_switch_home_row").performScrollTo().assertIsDisplayed()
    composeRule.onNodeWithTag("settings_done_btn").performScrollTo().performClick()
  }

  @Test
  @Config(qualifiers = "w360dp-h390dp")
  fun `cover display auto opens full bleed Cover Play and allows escaping to Home Apps Edit Settings`() {
    composeRule.mainClock.autoAdvance = false
    step(400L)

    // Cover Play reaches the rest of the OS without trapping the user: the dock's
    // Tips and Set circles open the editor and settings, and the swipe-up surface
    // opens the Apps Drawer.
    composeRule.onNodeWithTag("cover_dock_tips").assertIsDisplayed()
    composeRule.onNodeWithTag("cover_dock_set").assertIsDisplayed().performClick()
    step(480L)
    // Settings opened; the fold/boot row lives below this surface's fold, so its
    // presence in the tree is the assertion, while Done is on screen.
    composeRule.onNodeWithTag("settings_fold_boot_listener_row").assertExists()
    composeRule.onNodeWithTag("settings_done_btn").assertIsDisplayed().performClick()
    step(480L)

    // Done lands on Home, whose cover tile returns to Play.
    composeRule.onNodeWithTag("home_dock_cover").assertIsDisplayed().performClick()
    step(480L)
    composeRule.onNodeWithTag("cover_dock_tips").assertIsDisplayed().performClick()
    step(480L)
    composeRule.onNodeWithTag("editor_play_btn").assertIsDisplayed().performClick()
    step(480L)

    composeRule.onNodeWithTag("cover_swipe_surface").performTouchInput { swipeUp() }
    step(480L)
    // The drawer's quick row carries a labeled Home tile, so Cover Play has a
    // visible exit to Main Home that does not run through Settings.
    composeRule.onNodeWithTag("apps_drawer_close_btn").assertIsDisplayed()
    composeRule.onNodeWithTag("apps_drawer_home_btn").assertIsDisplayed().performClick()
    step(480L)
    composeRule.onNodeWithTag("home_dock_cover").assertIsDisplayed().performClick()
    step(480L)
    composeRule.onNodeWithTag("cover_dock_tips").assertIsDisplayed()
  }

  @Test
  fun `fold state detector classifies Z Flip 7 postures accurately`() {
    assertEquals(
      DeviceFoldPosture.FOLDED,
      FoldStateDetector.classifyPosture(
        hingeAngleDeg = 0f,
        coverDisplayOn = true,
        defaultDisplayOn = false,
        hasSecondaryCoverDisplay = true
      )
    )
    assertEquals(
      DeviceFoldPosture.HALF_OPEN_FLEX,
      FoldStateDetector.classifyPosture(
        hingeAngleDeg = 90f,
        coverDisplayOn = false,
        defaultDisplayOn = true,
        hasSecondaryCoverDisplay = true
      )
    )
    assertEquals(
      DeviceFoldPosture.UNFOLDED,
      FoldStateDetector.classifyPosture(
        hingeAngleDeg = 180f,
        coverDisplayOn = false,
        defaultDisplayOn = true,
        hasSecondaryCoverDisplay = true
      )
    )
    assertEquals(
      DeviceFoldPosture.FOLDED,
      FoldStateDetector.classifyPosture(
        hingeAngleDeg = null,
        coverDisplayOn = true,
        defaultDisplayOn = false,
        hasSecondaryCoverDisplay = true
      )
    )
    assertEquals(
      DeviceFoldPosture.UNFOLDED,
      FoldStateDetector.classifyPosture(
        hingeAngleDeg = null,
        coverDisplayOn = false,
        defaultDisplayOn = true,
        hasSecondaryCoverDisplay = false
      )
    )
  }

  @Test
  @Config(qualifiers = "w524dp-h474dp")
  fun `Z Flip 7 cover resolution 1048x948 renders full-screen CoverScreen instead of capture frame`() {
    composeRule.mainClock.autoAdvance = false
    step(400L)

    composeRule.onNodeWithTag("main_root_container").assertIsDisplayed()
    composeRule.onNodeWithTag("cover_dock_me").assertIsDisplayed()
    composeRule.onNodeWithTag("cover_dock_tips").assertIsDisplayed()
    composeRule.onNodeWithTag("cover_dock_set").assertIsDisplayed()
    composeRule.onNodeWithTag("cover_play_edit_btn").assertDoesNotExist()
  }

  @Test
  fun `cover screen dimension detector maps Z Flip 7 aspect ratios accurately`() {
    // Z Flip 7 full cover (948x1048 @ 2x and 1.5x) & FlexWindow safe rect
    assertTrue(FoldStateDetector.isCoverScreenDimensions(524f, 474f))
    assertTrue(FoldStateDetector.isCoverScreenDimensions(698f, 632f))
    assertTrue(FoldStateDetector.isCoverScreenDimensions(524f, 380f))
    assertTrue(FoldStateDetector.isCoverScreenDimensions(360f, 390f))

    // Unfolded 21:9 inner main display (portrait & landscape) & Robolectric 320x470 default
    assertFalse(FoldStateDetector.isCoverScreenDimensions(411f, 915f))
    assertFalse(FoldStateDetector.isCoverScreenDimensions(915f, 411f))
    assertFalse(FoldStateDetector.isCoverScreenDimensions(320f, 470f))
  }

  @Test
  fun `DisplayScreenConfiguration class inspects smallestScreenWidthDp for Cover vs Main profiles`() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val screenConfig = DisplayScreenConfiguration(context)
    assertTrue(screenConfig.getSmallestScreenWidthDp() > 0)

    // 948x1048 cover @ 2x (sw=474)
    val coverConfig = Configuration().apply {
      smallestScreenWidthDp = 474
      screenWidthDp = 474
      screenHeightDp = 524
    }
    val coverSpec = screenConfig.updateFromConfiguration(configuration = coverConfig)
    assertEquals(ScreenLayoutMode.COVER, coverSpec.mode)
    assertEquals(NavHostRenderMode.COVER_948X1048_FULL_BLEED, coverSpec.renderMode)
    assertEquals("948x1048", coverSpec.targetResolutionLabel)
    assertEquals(948, coverSpec.physicalTargetWidthPx)
    assertEquals(1048, coverSpec.physicalTargetHeightPx)
    assertEquals(474, coverSpec.contentMaxWidthDp)
    assertEquals(12, coverSpec.horizontalPaddingDp)
    assertEquals(coverSpec, screenConfig.currentSpec)

    // 948x1048 cover @ 360dpi (sw=421dp)
    val midDpiCoverConfig = Configuration().apply {
      smallestScreenWidthDp = 421
      screenWidthDp = 421
      screenHeightDp = 466
    }
    assertEquals(
      NavHostRenderMode.COVER_948X1048_FULL_BLEED,
      screenConfig.updateFromConfiguration(configuration = midDpiCoverConfig).renderMode
    )

    // 948x1048 cover @ ~2.5x (sw=379)
    val highDpiCoverConfig = Configuration().apply {
      smallestScreenWidthDp = 379
      screenWidthDp = 379
      screenHeightDp = 419
    }
    assertEquals(
      ScreenLayoutMode.COVER,
      screenConfig.updateFromConfiguration(configuration = highDpiCoverConfig).mode
    )

    // 21:9 unfolded Main (1080x2520 @ ~2.625x -> sw=411, h=960)
    val mainConfig = Configuration().apply {
      smallestScreenWidthDp = 411
      screenWidthDp = 411
      screenHeightDp = 960
    }
    val mainSpec = screenConfig.updateFromConfiguration(configuration = mainConfig)
    assertEquals(ScreenLayoutMode.MAIN, mainSpec.mode)
    assertEquals(NavHostRenderMode.MAIN_21_9_DESKTOP, mainSpec.renderMode)
    assertEquals("21:9", mainSpec.targetResolutionLabel)
    assertEquals(580, mainSpec.contentMaxWidthDp)
    assertEquals(18, mainSpec.horizontalPaddingDp)
    assertEquals(mainSpec, screenConfig.currentSpec)

    // Synthetic smallestScreenWidthDp-only checks (e.g. initial Configuration without bounds)
    val swOnlyCover = Configuration().apply { smallestScreenWidthDp = 474 }
    assertEquals(
      NavHostRenderMode.COVER_948X1048_FULL_BLEED,
      screenConfig.updateFromConfiguration(configuration = swOnlyCover).renderMode
    )
    val swOnlyMain = Configuration().apply { smallestScreenWidthDp = 411 }
    assertEquals(
      NavHostRenderMode.MAIN_21_9_DESKTOP,
      screenConfig.updateFromConfiguration(configuration = swOnlyMain).renderMode
    )
  }

  @Test
  fun `manifest configures singleTask directBootAware and fold cover intent filters`() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val pm = context.packageManager

    val mainInfo = pm.getActivityInfo(
      ComponentName(context, MainActivity::class.java),
      PackageManager.GET_META_DATA
    )
    assertEquals(ActivityInfo.LAUNCH_SINGLE_TASK, mainInfo.launchMode)
    assertTrue(mainInfo.directBootAware)
    assertTrue((mainInfo.flags and ActivityInfo.FLAG_STATE_NOT_NEEDED) != 0)

    val coverActionResolved = pm.resolveActivity(Intent(CoverWakeService.ACTION_LAUNCH_COVER_OS), 0)
    assertEquals(MainActivity::class.java.name, coverActionResolved?.activityInfo?.name)

    val homeAliasInfo = pm.getActivityInfo(
      ComponentName(context.packageName, "com.example.HomeLauncherAlias"),
      0
    )
    assertTrue(homeAliasInfo.directBootAware)
    assertEquals(ActivityInfo.LAUNCH_SINGLE_TASK, homeAliasInfo.launchMode)

    val receiverInfo = pm.getReceiverInfo(
      ComponentName(context, BootAndFoldReceiver::class.java),
      0
    )
    assertTrue(receiverInfo.directBootAware)

    val foldReceivers = pm.queryBroadcastReceivers(
      Intent(BootAndFoldReceiver.ACTION_SAMSUNG_FOLD_STATE_CHANGED),
      0
    )
    assertTrue(foldReceivers.any { it.activityInfo.name == BootAndFoldReceiver::class.java.name })

    val lockedBootReceivers = pm.queryBroadcastReceivers(
      Intent(Intent.ACTION_LOCKED_BOOT_COMPLETED),
      0
    )
    assertTrue(lockedBootReceivers.any { it.activityInfo.name == BootAndFoldReceiver::class.java.name })

    val serviceInfo = pm.getServiceInfo(
      ComponentName(context, CoverWakeService::class.java),
      0
    )
    assertTrue(serviceInfo.directBootAware)
  }

  @Test
  fun `boot and fold receiver triggers immediate Cover OS launch when folded`() {
    val app = ApplicationProvider.getApplicationContext<android.app.Application>()
    assertTrue(FoldStateDetector.isWakeOnCoverEnabled(app))
    val shadowApp = org.robolectric.Shadows.shadowOf(app)
    shadowApp.clearNextStartedActivities()

    val receiver = BootAndFoldReceiver()
    receiver.onReceive(
      app,
      Intent(BootAndFoldReceiver.ACTION_SAMSUNG_FOLD_STATE_CHANGED).apply {
        putExtra(FoldStateDetector.EXTRA_IS_FOLDED, true)
      }
    )

    val started = shadowApp.nextStartedActivity
    assertEquals(MainActivity::class.java.name, started?.component?.className)
    assertEquals(CoverWakeService.ACTION_LAUNCH_COVER_OS, started?.action)
    assertTrue(started?.getBooleanExtra(CoverWakeService.EXTRA_OPEN_COVER_PLAY, false) == true)

    shadowApp.clearNextStartedActivities()
    receiver.onReceive(app, Intent(Intent.ACTION_LOCKED_BOOT_COMPLETED))
    receiver.onReceive(app, Intent(Intent.ACTION_BOOT_COMPLETED))
    receiver.onReceive(app, Intent(Intent.ACTION_USER_UNLOCKED))
    receiver.onReceive(app, Intent(Intent.ACTION_MY_PACKAGE_REPLACED))
  }

  @Test
  fun `MainActivity launched via LAUNCH_COVER_OS enters Cover OS directly instead of Main Home`() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val launchIntent = Intent(CoverWakeService.ACTION_LAUNCH_COVER_OS).apply {
      setClass(context, MainActivity::class.java)
      putExtra(CoverWakeService.EXTRA_OPEN_COVER_PLAY, true)
    }
    val controller = Robolectric.buildActivity(MainActivity::class.java, launchIntent).setup()
    val activity = controller.get()
    val vm = androidx.lifecycle.ViewModelProvider(activity)[com.example.screens.LauncherViewModel::class.java]
    assertEquals(com.example.screens.AppDestination.COVER_PLAY, vm.uiState.value.destination)
    controller.pause().stop().destroy()
  }

  @Test
  fun `FoldStateMonitor updates Compose foldState from WindowManager FoldingFeature and DisplaySpec`() {
    val monitor = FoldStateMonitor(activity = null)
    val mainSpec = DisplayScreenConfiguration.classify(
      smallestScreenWidthDp = 411,
      screenWidthDp = 411,
      screenHeightDp = 960
    )
    val coverSpec = DisplayScreenConfiguration.classify(
      smallestScreenWidthDp = 474,
      screenWidthDp = 474,
      screenHeightDp = 524
    )

    val halfOpenedFeature = object : FoldingFeature {
      override val bounds: Rect = Rect(0, 1200, 1080, 1248)
      override val isSeparating: Boolean = true
      override val occlusionType: FoldingFeature.OcclusionType = FoldingFeature.OcclusionType.NONE
      override val orientation: FoldingFeature.Orientation = FoldingFeature.Orientation.HORIZONTAL
      override val state: FoldingFeature.State = FoldingFeature.State.HALF_OPENED
    }

    val flatFeature = object : FoldingFeature {
      override val bounds: Rect = Rect(0, 1200, 1080, 1248)
      override val isSeparating: Boolean = false
      override val occlusionType: FoldingFeature.OcclusionType = FoldingFeature.OcclusionType.NONE
      override val orientation: FoldingFeature.Orientation = FoldingFeature.Orientation.HORIZONTAL
      override val state: FoldingFeature.State = FoldingFeature.State.FLAT
    }

    var reportedAngle = -1
    monitor.updateFromLayoutInfo(
      layoutInfo = WindowLayoutInfo(listOf(halfOpenedFeature)),
      displaySpec = mainSpec,
      onAngleUpdate = { reportedAngle = it }
    )
    assertEquals(FoldPostureState.HALF_OPEN_FLEX, monitor.foldState.posture)
    assertTrue(monitor.foldState.isHalfOpenedFlex)
    assertFalse(monitor.foldState.isFoldedToCover)
    assertEquals(48, monitor.foldState.hingeBoundsHeightPx)
    assertEquals(92, reportedAngle)

    monitor.updateFromLayoutInfo(
      layoutInfo = WindowLayoutInfo(listOf(flatFeature)),
      displaySpec = mainSpec,
      onAngleUpdate = { reportedAngle = it }
    )
    assertEquals(FoldPostureState.FLAT_UNFOLDED, monitor.foldState.posture)
    assertFalse(monitor.foldState.isHalfOpenedFlex)
    assertFalse(monitor.foldState.isFoldedToCover)
    assertEquals(180, reportedAngle)

    monitor.syncDisplaySpec(coverSpec) { reportedAngle = it }
    assertEquals(FoldPostureState.FOLDED_COVER, monitor.foldState.posture)
    assertTrue(monitor.foldState.isFoldedToCover)
    assertEquals(0, reportedAngle)
  }
}
