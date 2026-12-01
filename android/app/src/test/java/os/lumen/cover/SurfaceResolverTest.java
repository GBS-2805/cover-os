package os.lumen.cover;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/**
 * Executable proof of the surface precedence and fallback conditions.
 *
 * These exercise the pure decision function with synthetic display/window data,
 * so a regression in the order (forced > display id > panel size > aspect) or
 * in the last-resort condition fails the build instead of only changing what a
 * screenshot shows.
 */
public class SurfaceResolverTest {

    private static SurfaceResolver.Decision decide(
            String forced, boolean hasDisplay, int displayId,
            int panelWidth, int panelHeight, int windowWidth, int windowHeight) {
        return SurfaceResolver.decide(
                new SurfaceResolver.Inputs(forced, hasDisplay, displayId,
                        panelWidth, panelHeight, windowWidth, windowHeight),
                "cover");
    }

    @Test
    public void forcedExtraBeatsDisplayIdPanelSizeAndWindowShape() {
        // A forced cover must win even on a non-default, inner-looking panel.
        SurfaceResolver.Decision cover = decide("cover", true, 4, 2400, 1080, 1080, 2400);
        assertEquals("cover", cover.surface);
        assertEquals("forced", cover.signal);

        // A forced inner must win even on a cover-shaped default panel.
        SurfaceResolver.Decision main = decide("main", true, 0, 948, 1048, 948, 1048);
        assertEquals("main", main.surface);
        assertEquals("forced", main.signal);
    }

    @Test
    public void invalidForcedValueIsIgnoredAndNormalPrecedenceApplies() {
        SurfaceResolver.Decision decision = decide("banana", true, 3, 948, 1048, 948, 1048);
        assertEquals("cover", decision.surface);
        assertEquals("display-id", decision.signal);
    }

    @Test
    public void nonDefaultDisplayIdWinsEvenWhenThePanelLooksInner() {
        // Panel 2400 px and a tall window both suggest "main"; the display id
        // is the stronger, platform-provided identity and must win.
        SurfaceResolver.Decision decision = decide(null, true, 5, 2400, 1080, 1080, 2400);
        assertEquals("cover", decision.surface);
        assertEquals("display-id", decision.signal);
        assertTrue(decision.reason.contains("display 5"));
    }

    @Test
    public void defaultDisplayUsesThePanelsOwnSize() {
        SurfaceResolver.Decision inner = decide(null, true, 0, 1080, 2400, 1080, 2400);
        assertEquals("main", inner.surface);
        assertEquals("display-size", inner.signal);

        // Rotation must not change the answer: the long side is compared.
        SurfaceResolver.Decision rotatedInner = decide(null, true, 0, 2400, 1080, 2400, 1080);
        assertEquals("main", rotatedInner.surface);
        assertEquals("display-size", rotatedInner.signal);

        SurfaceResolver.Decision cover = decide(null, true, 0, 948, 1048, 948, 1048);
        assertEquals("cover", cover.surface);
        assertEquals("display-size", cover.signal);

        // Boundary: the threshold is the short-panel limit, inclusive on main.
        assertEquals("cover", decide(null, true, 0, 1599, 1000, 0, 0).surface);
        assertEquals("main", decide(null, true, 0, 1600, 1000, 0, 0).surface);
    }

    @Test
    public void aspectFallbackIsReachedOnlyWhenThePlatformReportsNothing() {
        SurfaceResolver.Decision innerWindow = decide(null, false, -1, 0, 0, 1080, 2400);
        assertEquals("main", innerWindow.surface);
        assertEquals("aspect-fallback", innerWindow.signal);

        SurfaceResolver.Decision coverWindow = decide(null, false, -1, 0, 0, 948, 1048);
        assertEquals("cover", coverWindow.surface);
        assertEquals("aspect-fallback", coverWindow.signal);

        // Exactly 1.5 is treated as the inner display, below it as cover.
        assertEquals("main", decide(null, false, -1, 0, 0, 1000, 1500).surface);
        assertEquals("cover", decide(null, false, -1, 0, 0, 1000, 1499).surface);

        // The default display id alone is not an identity: with no panel size
        // the aspect fallback still applies. A 1.5-ratio window is the inner
        // one; a landscape 2400 x 1080 window is cover-shaped.
        SurfaceResolver.Decision defaultNoPanel = decide(null, true, 0, 0, 0, 1080, 2400);
        assertEquals("main", defaultNoPanel.surface);
        assertEquals("aspect-fallback", defaultNoPanel.signal);
        assertEquals("cover", decide(null, true, 0, 0, 0, 2400, 1080).surface);
    }

    @Test
    public void shortWindowNeverOverridesAReportedPanelIdentity() {
        // A cover-sized window mirrored on the inner display must stay "main".
        SurfaceResolver.Decision mirrored = decide(null, true, 0, 1080, 2400, 948, 1048);
        assertEquals("main", mirrored.surface);
        assertEquals("display-size", mirrored.signal);

        // And the reverse: a tall window on the cover panel stays "cover".
        SurfaceResolver.Decision tallCover = decide(null, true, 0, 948, 1048, 1080, 2400);
        assertEquals("cover", tallCover.surface);
        assertEquals("display-size", tallCover.signal);
    }

    @Test
    public void foldStateFollowsTheDecidedSurfaceForEverySignal() {
        assertEquals("folded", decide("cover", true, 0, 1080, 2400, 1080, 2400).foldState);
        assertEquals("unfolded", decide("main", true, 0, 948, 1048, 948, 1048).foldState);
        assertEquals("folded", decide(null, true, 4, 2400, 1080, 1080, 2400).foldState);
        assertEquals("unfolded", decide(null, true, 0, 1080, 2400, 1080, 2400).foldState);
        assertEquals("folded", decide(null, true, 0, 948, 1048, 948, 1048).foldState);
        assertEquals("unfolded", decide(null, false, -1, 0, 0, 1000, 1500).foldState);
        assertEquals("folded", decide(null, false, -1, 0, 0, 948, 1048).foldState);
    }

    @Test
    public void foldRuleNeverInventsAStateForAnUnknownSurface() {
        assertEquals("unknown", SurfaceResolver.foldStateFor(null));
        assertEquals("unknown", SurfaceResolver.foldStateFor(""));
        assertEquals("unknown", SurfaceResolver.foldStateFor("banana"));
        assertEquals("folded", SurfaceResolver.foldStateFor("cover"));
        assertEquals("unfolded", SurfaceResolver.foldStateFor("main"));

        // Degenerate readings keep the loaded surface, and therefore keep the
        // fold state that surface implies — never a state from the bad reading.
        assertEquals("unfolded", SurfaceResolver.decide(
                new SurfaceResolver.Inputs(null, false, -1, 0, 0, 0, 0), "main").foldState);
        assertEquals("folded", SurfaceResolver.decide(
                new SurfaceResolver.Inputs(null, false, -1, 0, 0, 0, 0), "cover").foldState);
        assertEquals("folded", SurfaceResolver.decide(
                new SurfaceResolver.Inputs(null, false, -1, 0, 0, 0, 0), null).foldState);
    }

    @Test
    public void degenerateInputKeepsTheLoadedSurfaceAndReportsUnknown() {
        SurfaceResolver.Decision keptMain = SurfaceResolver.decide(
                new SurfaceResolver.Inputs(null, false, -1, 0, 0, 0, 0), "main");
        assertEquals("main", keptMain.surface);
        assertEquals("unknown", keptMain.signal);

        SurfaceResolver.Decision keptCover = SurfaceResolver.decide(
                new SurfaceResolver.Inputs(null, false, -1, 0, 0, 0, 0), "cover");
        assertEquals("cover", keptCover.surface);
        assertEquals("unknown", keptCover.signal);

        // No previous surface and no data: a defined default, never a crash.
        SurfaceResolver.Decision fresh = SurfaceResolver.decide(
                new SurfaceResolver.Inputs(null, false, -1, 0, 0, 0, 0), null);
        assertEquals("cover", fresh.surface);
        assertEquals("unknown", fresh.signal);

        // Null mode / missing display list is the same degenerate class.
        SurfaceResolver.Decision nullMode = decide(null, true, 0, 0, 0, 0, 0);
        assertEquals("unknown", nullMode.signal);
        assertEquals("cover", nullMode.surface);
    }

}
