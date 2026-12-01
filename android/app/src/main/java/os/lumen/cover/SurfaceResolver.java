package os.lumen.cover;

import android.app.Activity;
import android.content.Context;
import android.graphics.Point;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.WindowManager;
import android.view.WindowMetrics;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayDeque;

/**
 * Decides which physical display the launcher window is on.
 *
 * The launcher used to infer the surface from the window's aspect ratio. That
 * is wrong on a foldable: a short window mirrored on the inner display and the
 * real FlexWindow look alike, while a half-folded inner window does not.
 *
 * The decision itself is a pure function ({@link #decide}) over a synthetic
 * {@link Inputs} snapshot, so precedence and fallback conditions are unit
 * tested without an Activity. The instance method only reads the platform
 * display into that snapshot and records counters for the diagnostic.
 *
 * Precedence:
 *  1. {@code lumen.surface} intent extra — an explicit caller override.
 *  2. Display identity — a display id other than
 *     {@link Display#DEFAULT_DISPLAY} means the window is not on the phone's
 *     primary panel (the Flip7 cover panel is a separate display).
 *  3. Display panel size — the physical mode of the display the window is on,
 *     then its real size. The Flip7 inner panel is 1080 x 2400 (long side 2400)
 *     and the FlexWindow is 948 x 1048 (long side 1048).
 *  4. Window aspect ratio — only when the platform returns no usable display
 *     identity.
 *
 * Fold state: the Android platform exposes no public "is the hinge closed"
 * API. The public folding API lives in Jetpack WindowManager, which this
 * javac/AAPT build does not link, and DeviceStateManager is a {@code @SystemApi}.
 * The launcher therefore derives the fold state from the display it is actually
 * on (cover panel = folded, inner panel = unfolded) and labels that source, so
 * a reading is never presented as a FoldingFeature value it did not receive.
 */
final class SurfaceResolver {
    static final String MAIN = "main";
    static final String COVER = "cover";
    private static final String DEFAULT_SURFACE = COVER;
    /**
     * Flip7 cover panel long side is 1048 px, the inner panel is 2400 px. Any
     * real display panel between them does not exist on this device; the
     * threshold sits well clear of both.
     */
    static final int SHORT_PANEL_MAX_SIDE_PX = 1600;
    static final float INNER_ASPECT_THRESHOLD = 1.5f;
    private static final int MAX_TRIGGERS = 8;

    /** Everything the decision is allowed to look at. No Android types. */
    static final class Inputs {
        final String forced;
        final boolean hasDisplay;
        final int displayId;
        final int panelWidth;
        final int panelHeight;
        final int windowWidth;
        final int windowHeight;

        Inputs(String forced, boolean hasDisplay, int displayId,
               int panelWidth, int panelHeight, int windowWidth, int windowHeight) {
            this.forced = MAIN.equals(forced) || COVER.equals(forced) ? forced : null;
            this.hasDisplay = hasDisplay;
            this.displayId = displayId;
            this.panelWidth = Math.max(0, panelWidth);
            this.panelHeight = Math.max(0, panelHeight);
            this.windowWidth = Math.max(0, windowWidth);
            this.windowHeight = Math.max(0, windowHeight);
        }
    }

    static final class Decision {
        final String surface;
        final String signal;
        final String reason;
        /** Fold state implied by the surface this decision chose. */
        final String foldState;

        Decision(String surface, String signal, String reason) {
            this.surface = surface;
            this.signal = signal;
            this.reason = reason;
            this.foldState = foldStateFor(surface);
        }
    }

    /**
     * The fold rule, in one place: the cover panel is only reachable while the
     * phone is folded, the inner panel while it is open. Derived from the
     * display the window occupies because this build links no folding API.
     */
    static String foldStateFor(String surface) {
        if (COVER.equals(surface)) return "folded";
        if (MAIN.equals(surface)) return "unfolded";
        return "unknown";
    }

    /**
     * The precedence and fallback rules, pure and testable.
     *
     * @param previous surface currently loaded, kept when nothing usable is
     *                 reported so a transient zero-size frame cannot flip the UI.
     */
    static Decision decide(Inputs inputs, String previous) {
        Inputs in = inputs == null
                ? new Inputs(null, false, -1, 0, 0, 0, 0)
                : inputs;

        if (in.forced != null) {
            return new Decision(in.forced, "forced",
                    "The caller passed lumen.surface=" + in.forced + " in the launch intent.");
        }
        if (in.hasDisplay && in.displayId != Display.DEFAULT_DISPLAY) {
            return new Decision(COVER, "display-id",
                    "The window is on display " + in.displayId
                            + ", not the phone's default panel, so it is the FlexWindow.");
        }
        if (in.panelWidth > 0 && in.panelHeight > 0) {
            int longSide = Math.max(in.panelWidth, in.panelHeight);
            boolean cover = longSide < SHORT_PANEL_MAX_SIDE_PX;
            return new Decision(cover ? COVER : MAIN, "display-size",
                    "The window's display reports a " + in.panelWidth + " x " + in.panelHeight
                            + " px panel (long side " + longSide + " px); "
                            + (cover
                            ? "the Flip7 cover panel is 948 x 1048, so this is the FlexWindow."
                            : "the Flip7 inner panel is 1080 x 2400, so this is the inner display."));
        }
        if (in.windowWidth > 0 && in.windowHeight > 0) {
            float ratio = in.windowHeight / (float) in.windowWidth;
            boolean main = ratio >= INNER_ASPECT_THRESHOLD;
            return new Decision(main ? MAIN : COVER, "aspect-fallback",
                    "The platform returned no usable display identity; last-resort window aspect "
                            + in.windowWidth + " x " + in.windowHeight + " (" + round(ratio)
                            + ") decided the surface.");
        }
        String kept = MAIN.equals(previous) || COVER.equals(previous) ? previous : DEFAULT_SURFACE;
        return new Decision(kept, "unknown",
                "Android reported no usable display or window metrics; keeping the loaded surface.");
    }

    /** Reads the live platform display into {@link Inputs}. */
    interface Probe {
        Inputs snapshot();
    }

    private final Activity activity;
    private final DisplayManager displayManager;
    private final Probe probe;

    private String surface;
    private String signal = "unknown";
    private String reason = "No resolution has run yet.";
    private String forced;
    private long resolvedAt;
    private int evaluations;
    private int changes;
    private int recreates;
    private long lastRecreateAt;
    private String lastTrigger = "create";
    private final ArrayDeque<JSONObject> triggers = new ArrayDeque<>();

    private JSONObject displaySnapshot = emptyDisplay();
    private JSONObject windowSnapshot = new JSONObject();
    private JSONArray displaysSnapshot = new JSONArray();
    private String foldState = "unknown";

    SurfaceResolver(Activity activity) {
        this(activity, null);
    }

    /** Test seam: supply synthetic display/window data instead of reading Android. */
    SurfaceResolver(Activity activity, Probe probe) {
        this.activity = activity;
        this.probe = probe;
        this.displayManager = (DisplayManager) activity.getSystemService(Context.DISPLAY_SERVICE);
    }

    /** A caller can force a surface with the intent extra lumen.surface. */
    void setForced(String value) {
        forced = MAIN.equals(value) || COVER.equals(value) ? value : null;
    }

    String surface() {
        return surface;
    }

    boolean forced() {
        return forced != null;
    }

    void recordRecreate() {
        recreates++;
        lastRecreateAt = System.currentTimeMillis();
    }

    int recreates() {
        return recreates;
    }

    int evaluations() {
        return evaluations;
    }

    int changes() {
        return changes;
    }

    /**
     * Resolve the surface again and return it. The caller rebuilds the WebView
     * and widget host only when the result differs from what is loaded.
     */
    String resolve(String trigger) {
        evaluations++;
        lastTrigger = trigger;
        resolvedAt = System.currentTimeMillis();

        Decision decision;
        if (probe != null) {
            Inputs inputs = probe.snapshot();
            if (inputs == null) inputs = new Inputs(null, false, -1, 0, 0, 0, 0);
            if (inputs.forced == null) inputs = new Inputs(forced, inputs.hasDisplay, inputs.displayId,
                    inputs.panelWidth, inputs.panelHeight, inputs.windowWidth, inputs.windowHeight);
            decision = decide(inputs, surface);
            windowSnapshot = syntheticWindow(inputs);
        } else {
            Display display = currentDisplay();
            collectWindow(display);
            collectDisplays();
            int[] panel = panelSize(display);
            Inputs inputs = new Inputs(
                    forced,
                    display != null,
                    display == null ? -1 : display.getDisplayId(),
                    panel == null ? 0 : panel[0],
                    panel == null ? 0 : panel[1],
                    windowSnapshot.optInt("width", 0),
                    windowSnapshot.optInt("height", 0));
            decision = decide(inputs, surface);
            if (display != null) captureDisplay(display);
        }

        if (surface != null && !surface.equals(decision.surface)) {
            changes++;
        } else if (surface == null) {
            changes++;
        }
        surface = decision.surface;
        signal = decision.signal;
        reason = decision.reason;
        // Recomputed on every evaluation from the surface that is actually
        // occupied, so a retained surface keeps its fold state and a moved one
        // never reports the previous reading. The platform does not expose a
        // fold-state API here; the diagnostics say so.
        foldState = decision.foldState;

        recordTrigger(trigger, surface, signal);
        return surface;
    }

    private void recordTrigger(String trigger, String nextSurface, String nextSignal) {
        JSONObject row = new JSONObject();
        try {
            row.put("trigger", trigger);
            row.put("surface", nextSurface);
            row.put("signal", nextSignal);
            row.put("at", resolvedAt);
        } catch (JSONException ignored) {
            return;
        }
        triggers.addFirst(row);
        while (triggers.size() > MAX_TRIGGERS) triggers.removeLast();
    }

    private Display currentDisplay() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Display display = activity.getDisplay();
                if (display != null) return display;
            }
        } catch (RuntimeException ignored) {
            // Fall through to the window manager below.
        }
        try {
            WindowManager manager = activity.getWindowManager();
            return manager == null ? null : manager.getDefaultDisplay();
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    /** Physical panel size of the display, from its mode then its real size. */
    private static int[] panelSize(Display display) {
        if (display == null) return null;
        try {
            Display.Mode mode = display.getMode();
            if (mode != null && mode.getPhysicalWidth() > 0 && mode.getPhysicalHeight() > 0) {
                return new int[]{mode.getPhysicalWidth(), mode.getPhysicalHeight()};
            }
        } catch (RuntimeException ignored) {
            // Older or virtual displays may not report a mode.
        }
        try {
            Point real = new Point();
            display.getRealSize(real);
            if (real.x > 0 && real.y > 0) return new int[]{real.x, real.y};
        } catch (RuntimeException ignored) {
            // No real size either.
        }
        return null;
    }

    private void collectWindow(Display display) {
        int width = 0;
        int height = 0;
        int densityDpi = 0;
        RectLike bounds = windowBounds();
        if (bounds != null) {
            width = bounds.width;
            height = bounds.height;
            densityDpi = activity.getResources().getConfiguration().densityDpi;
        } else {
            DisplayMetrics metrics = new DisplayMetrics();
            if (display != null) {
                try {
                    display.getRealMetrics(metrics);
                } catch (RuntimeException ignored) {
                    metrics = activity.getResources().getDisplayMetrics();
                }
            } else {
                metrics = activity.getResources().getDisplayMetrics();
            }
            width = metrics.widthPixels;
            height = metrics.heightPixels;
            densityDpi = metrics.densityDpi;
        }
        windowSnapshot = windowJson(width, height, densityDpi);
    }

    private RectLike windowBounds() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                WindowManager manager = activity.getWindowManager();
                if (manager != null) {
                    WindowMetrics metrics = manager.getCurrentWindowMetrics();
                    android.graphics.Rect bounds = metrics.getBounds();
                    return new RectLike(bounds.width(), bounds.height());
                }
            }
        } catch (RuntimeException ignored) {
            return null;
        }
        return null;
    }

    private static final class RectLike {
        final int width;
        final int height;

        RectLike(int width, int height) {
            this.width = width;
            this.height = height;
        }
    }

    private JSONObject windowJson(int width, int height, int densityDpi) {
        JSONObject window = new JSONObject();
        try {
            window.put("width", width);
            window.put("height", height);
            window.put("densityDpi", densityDpi);
            window.put("aspectRatio", width <= 0 || height <= 0 ? 0 : round(height / (float) width));
        } catch (JSONException ignored) {
            // Keep the previous snapshot.
        }
        return window;
    }

    private JSONObject syntheticWindow(Inputs inputs) {
        return windowJson(inputs.windowWidth, inputs.windowHeight, 0);
    }

    /**
     * Every documented display key is always present, so the published schema
     * cannot silently drift and a missing platform value reads as null/zero
     * rather than as an absent field.
     */
    private static JSONObject emptyDisplay() {
        JSONObject snapshot = new JSONObject();
        try {
            snapshot.put("id", JSONObject.NULL);
            snapshot.put("name", JSONObject.NULL);
            snapshot.put("isDefault", false);
            snapshot.put("state", "UNKNOWN");
            snapshot.put("rotation", 0);
            snapshot.put("refreshRate", 0);
            snapshot.put("modeWidth", 0);
            snapshot.put("modeHeight", 0);
            snapshot.put("modeRefreshRate", 0);
            snapshot.put("modeId", 0);
            snapshot.put("panelWidth", 0);
            snapshot.put("panelHeight", 0);
            snapshot.put("realWidth", 0);
            snapshot.put("realHeight", 0);
            snapshot.put("densityDpi", 0);
            snapshot.put("flags", new JSONArray());
            snapshot.put("presentation", false);
            snapshot.put("private", false);
            snapshot.put("modeCount", 0);
            snapshot.put("hdr", false);
        } catch (JSONException ignored) {
            // These keys are valid; nothing to recover from.
        }
        return snapshot;
    }

    private void captureDisplay(Display display) {
        JSONObject snapshot = emptyDisplay();
        try {
            snapshot.put("id", display.getDisplayId());
            snapshot.put("name", displayName(display));
            snapshot.put("isDefault", display.getDisplayId() == Display.DEFAULT_DISPLAY);
            snapshot.put("state", displayState(display));
            snapshot.put("rotation", display.getRotation());
            snapshot.put("refreshRate", round(display.getRefreshRate()));
            Display.Mode mode = display.getMode();
            if (mode != null) {
                snapshot.put("modeWidth", mode.getPhysicalWidth());
                snapshot.put("modeHeight", mode.getPhysicalHeight());
                snapshot.put("modeRefreshRate", round(mode.getRefreshRate()));
                snapshot.put("modeId", mode.getModeId());
            }
            int[] panel = panelSize(display);
            if (panel != null) {
                snapshot.put("panelWidth", panel[0]);
                snapshot.put("panelHeight", panel[1]);
            }
            DisplayMetrics real = new DisplayMetrics();
            display.getRealMetrics(real);
            snapshot.put("realWidth", real.widthPixels);
            snapshot.put("realHeight", real.heightPixels);
            snapshot.put("densityDpi", real.densityDpi);
            snapshot.put("flags", flagNames(display.getFlags()));
            snapshot.put("presentation", (display.getFlags() & Display.FLAG_PRESENTATION) != 0);
            snapshot.put("private", (display.getFlags() & Display.FLAG_PRIVATE) != 0);
            snapshot.put("modeCount", display.getSupportedModes().length);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                snapshot.put("hdr", display.getHdrCapabilities() != null
                        && display.getHdrCapabilities().getSupportedHdrTypes().length > 0);
            }
        } catch (JSONException | RuntimeException ignored) {
            // Partial snapshots are still useful; never crash the launcher.
        }
        displaySnapshot = snapshot;
    }

    private void collectDisplays() {
        JSONArray rows = new JSONArray();
        if (displayManager != null) {
            try {
                for (Display display : displayManager.getDisplays()) {
                    JSONObject row = new JSONObject();
                    int[] panel = panelSize(display);
                    row.put("id", display.getDisplayId());
                    row.put("name", displayName(display));
                    row.put("state", displayState(display));
                    row.put("isDefault", display.getDisplayId() == Display.DEFAULT_DISPLAY);
                    if (panel != null) {
                        row.put("width", panel[0]);
                        row.put("height", panel[1]);
                    }
                    rows.put(row);
                }
            } catch (JSONException | RuntimeException ignored) {
                // DisplayManager can be unavailable in restricted processes.
            }
        }
        displaysSnapshot = rows;
    }

    private static String displayName(Display display) {
        String name = null;
        try {
            name = display.getName();
        } catch (RuntimeException ignored) {
            // Name is optional.
        }
        return name == null || name.isEmpty() ? "display " + display.getDisplayId() : name;
    }

    private static String displayState(Display display) {
        try {
            switch (display.getState()) {
                case Display.STATE_ON:
                    return "ON";
                case Display.STATE_OFF:
                    return "OFF";
                case Display.STATE_DOZE:
                    return "DOZE";
                case Display.STATE_DOZE_SUSPEND:
                    return "DOZE_SUSPEND";
                case Display.STATE_VR:
                    return "VR";
                case Display.STATE_ON_SUSPEND:
                    return "ON_SUSPEND";
                default:
                    return "UNKNOWN";
            }
        } catch (RuntimeException ignored) {
            return "UNKNOWN";
        }
    }

    private static JSONArray flagNames(int flags) {
        JSONArray names = new JSONArray();
        if ((flags & Display.FLAG_SUPPORTS_PROTECTED_BUFFERS) != 0) names.put("SUPPORTS_PROTECTED_BUFFERS");
        if ((flags & Display.FLAG_SECURE) != 0) names.put("SECURE");
        if ((flags & Display.FLAG_PRIVATE) != 0) names.put("PRIVATE");
        if ((flags & Display.FLAG_PRESENTATION) != 0) names.put("PRESENTATION");
        if ((flags & Display.FLAG_ROUND) != 0) names.put("ROUND");
        return names;
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    JSONObject diagnostics() {
        JSONObject out = new JSONObject();
        try {
            out.put("available", true);
            out.put("surface", surface == null ? DEFAULT_SURFACE : surface);
            out.put("signal", signal);
            out.put("reason", reason);
            out.put("forced", forced != null);
            out.put("forcedSurface", forced == null ? JSONObject.NULL : forced);
            out.put("resolvedAt", resolvedAt);
            out.put("evaluations", evaluations);
            out.put("changes", changes);
            out.put("recreates", recreates);
            out.put("lastRecreateAt", lastRecreateAt);
            out.put("lastTrigger", lastTrigger);
            out.put("triggers", new JSONArray(triggers));
            out.put("display", displaySnapshot);
            out.put("window", windowSnapshot);
            out.put("displays", displaysSnapshot);
            out.put("foldState", foldState);
            out.put("foldStateSource", "display");
            out.put("foldStateDetail", "Derived from the display this window occupies. The folding API lives in Jetpack WindowManager (not linked by this build) and DeviceStateManager is a SystemApi, so neither is read.");
            out.put("foldStateApi", "unavailable");
            out.put("androidSdk", Build.VERSION.SDK_INT);
            out.put("model", Build.MODEL);
            out.put("manufacturer", Build.MANUFACTURER);
        } catch (JSONException ignored) {
            try {
                out.put("available", false);
                out.put("error", "Surface diagnostics could not be serialised.");
            } catch (JSONException fatal) {
                return new JSONObject();
            }
        }
        return out;
    }
}
