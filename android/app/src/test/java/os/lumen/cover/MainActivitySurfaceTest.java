package os.lumen.cover;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotSame;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;

import android.content.Intent;
import android.webkit.WebView;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/**
 * Executable proof that the activity rebuilds the WebView and widget host only
 * when the resolved surface actually changes, and that every re-evaluation
 * trigger funnels through the same comparison.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w411dp-h891dp-mdpi")
public class MainActivitySurfaceTest {

    private MainActivity activity;

    @Before
    public void setUp() {
        activity = Robolectric.buildActivity(MainActivity.class).setup().get();
    }

    /** Replace the platform probe with synthetic data for a deterministic run. */
    private void signal(String forced, boolean hasDisplay, int displayId,
                        int panelWidth, int panelHeight, int windowWidth, int windowHeight) {
        activity.setResolverForTest(new SurfaceResolver(activity,
                () -> new SurfaceResolver.Inputs(forced, hasDisplay, displayId,
                        panelWidth, panelHeight, windowWidth, windowHeight)));
    }

    private static int coverPanel() {
        return 948;
    }

    @Test
    public void resolverCountsChangesOnlyWhenTheSurfaceActuallyDiffers() {
        SurfaceResolver cover = new SurfaceResolver(activity,
                () -> new SurfaceResolver.Inputs(null, true, 0, 948, 1048, 948, 1048));
        assertEquals("cover", cover.resolve("create"));
        assertEquals("cover", cover.resolve("resume"));
        assertEquals("cover", cover.resolve("configuration"));
        assertEquals("one change for the initial resolution", 1, cover.changes());
        assertEquals(3, cover.evaluations());

        SurfaceResolver inner = new SurfaceResolver(activity,
                () -> new SurfaceResolver.Inputs(null, true, 0, 1080, 2400, 1080, 2400));
        assertEquals("main", inner.resolve("display-added"));
        assertEquals(1, inner.changes());
        assertEquals("main", inner.resolve("display-changed"));
        assertEquals("a repeated answer is not a change", 1, inner.changes());
        assertEquals(2, inner.evaluations());
    }

    @Test
    public void sameSurfaceDoesNotTearDownOrRebuildFromAnyTrigger() {
        // The activity starts on the cover surface under Robolectric's default
        // display. A fake that resolves "cover" again must change nothing.
        signal(null, true, 0, 948, 1048, 948, 1048);
        int builds = activity.shellBuildsForTest();
        int teardowns = activity.shellTeardownsForTest();
        WebView web = activity.webViewForTest();
        LumenWidgetHost widgets = activity.widgetHostForTest();
        String url = activity.lastLoadedUrlForTest();

        activity.applySurface("resume");
        activity.applySurface("configuration");
        activity.displayListenerForTest().onDisplayAdded(3);
        activity.displayListenerForTest().onDisplayRemoved(3);
        activity.onNewIntent(new Intent());

        assertSame("resume/config/display/new-intent must not replace the WebView", web, activity.webViewForTest());
        assertSame("widget host must not be recreated", widgets, activity.widgetHostForTest());
        assertEquals("no shell rebuild", builds, activity.shellBuildsForTest());
        assertEquals("no shell teardown", teardowns, activity.shellTeardownsForTest());
        assertEquals("same URL", url, activity.lastLoadedUrlForTest());
        assertEquals("no rebuild recorded", 0, activity.resolverForTest().recreates());
        assertTrue("resolver still re-evaluated", activity.resolverForTest().evaluations() >= 5);
    }

    @Test
    public void differentSurfaceRebuildsBothExactlyOnceWithMatchingUrlAndKey() {
        signal("main", false, -1, 0, 0, 0, 0);
        int builds = activity.shellBuildsForTest();
        int teardowns = activity.shellTeardownsForTest();
        WebView before = activity.webViewForTest();
        LumenWidgetHost beforeWidgets = activity.widgetHostForTest();

        activity.applySurface("configuration");

        assertNotSame("WebView must be rebuilt for the new surface", before, activity.webViewForTest());
        assertNotSame("widget host must be rebuilt for the new surface", beforeWidgets, activity.widgetHostForTest());
        assertEquals("exactly one rebuild", builds + 1, activity.shellBuildsForTest());
        assertEquals("exactly one teardown", teardowns + 1, activity.shellTeardownsForTest());
        assertTrue("URL carries the new surface: " + activity.lastLoadedUrlForTest(),
                activity.lastLoadedUrlForTest().contains("surface=main&"));
        assertEquals("main", activity.widgetHostForTest().surfaceForTest());
        assertEquals("main.ids", activity.widgetHostForTest().prefsKeyForTest());
        assertEquals("one rebuild recorded", 1, activity.resolverForTest().recreates());

        // A repeated resolve with the same answer must settle: no loop.
        activity.applySurface("resume");
        assertEquals(builds + 1, activity.shellBuildsForTest());
        assertEquals(1, activity.resolverForTest().recreates());
    }

    @Test
    public void foldTransitionSwitchesLayoutAndNeverReportsAStaleReading() throws Exception {
        // Folded: the cover panel owns the layout.
        signal(null, true, 0, coverPanel(), 1048, 948, 1048);
        activity.applySurface("create");
        assertEquals("cover", activity.widgetHostForTest().surfaceForTest());
        assertEquals("cover.ids", activity.widgetHostForTest().prefsKeyForTest());
        assertTrue(activity.lastLoadedUrlForTest().contains("surface=cover&"));
        assertEquals("folded", activity.resolverForTest().diagnostics().getString("foldState"));
        assertEquals("display", activity.resolverForTest().diagnostics().getString("foldStateSource"));

        // Unfold: the inner panel now owns the layout and the fold state moves
        // with it in the same rebuild.
        int builds = activity.shellBuildsForTest();
        signal(null, true, 0, 1080, 2400, 1080, 2400);
        activity.applySurface("display-changed");
        assertEquals("unfolded", activity.resolverForTest().diagnostics().getString("foldState"));
        assertEquals(builds + 1, activity.shellBuildsForTest());
        assertEquals("main", activity.widgetHostForTest().surfaceForTest());
        assertEquals("main.ids", activity.widgetHostForTest().prefsKeyForTest());
        assertTrue(activity.lastLoadedUrlForTest().contains("surface=main&"));

        // A duplicated trigger after the fold must neither rebuild nor report
        // the fold state of the display the window has left.
        activity.applySurface("display-changed");
        activity.applySurface("resume");
        assertEquals(builds + 1, activity.shellBuildsForTest());
        assertEquals("main", activity.widgetHostForTest().surfaceForTest());
        assertEquals("main.ids", activity.widgetHostForTest().prefsKeyForTest());
        assertEquals("unfolded", activity.resolverForTest().diagnostics().getString("foldState"));
    }

    @Test
    public void displayAddRemoveAndResumeShareTheSameComparison() {
        signal(null, false, -1, 0, 0, 0, 0);
        activity.applySurface("resume");
        int builds = activity.shellBuildsForTest();

        // Display added: panel says inner, so the shell must switch once.
        signal(null, true, 0, 1080, 2400, 1080, 2400);
        activity.displayListenerForTest().onDisplayAdded(9);
        assertEquals("display-added rebuilds once", builds + 1, activity.shellBuildsForTest());
        assertTrue(activity.lastLoadedUrlForTest().contains("surface=main&"));
        assertEquals("main", activity.widgetHostForTest().surfaceForTest());

        // Display removed with the same resolved answer: no second rebuild.
        activity.displayListenerForTest().onDisplayRemoved(9);
        assertEquals("same answer must not rebuild", builds + 1, activity.shellBuildsForTest());
        assertEquals("main", activity.widgetHostForTest().surfaceForTest());

        // Configuration change back to the cover panel: one more rebuild.
        signal(null, true, 0, coverPanel(), 1048, 948, 1048);
        activity.applySurface("configuration");
        assertEquals(builds + 2, activity.shellBuildsForTest());
        assertTrue(activity.lastLoadedUrlForTest().contains("surface=cover&"));
        assertEquals("cover", activity.widgetHostForTest().surfaceForTest());
        assertEquals("cover.ids", activity.widgetHostForTest().prefsKeyForTest());
    }
}
