package os.lumen.cover;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.widget.RemoteViews;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * A real Android AppWidgetHost layered over the WebView.
 *
 * The React shell owns the layout. It reports the visible widget slots in CSS
 * pixels; this class converts them to screen pixels, creates the actual
 * AppWidgetHostView for each bound widget, and forwards the reported size in dp
 * so the provider can lay its RemoteViews out correctly.
 *
 * Binding is user-consented. If Android has not granted this app widget
 * binding permission, ACTION_APPWIDGET_BIND is opened and the result is reported
 * back through the same "widgets" event as a successful bind. Configure
 * activities are handled before a widget is placed.
 */
public final class LumenWidgetHost {
    static final int REQUEST_BIND = 21;
    static final int REQUEST_CONFIGURE = 22;

    private static final int HOST_COVER = 0x4C554D01;
    private static final int HOST_MAIN = 0x4C554D02;
    private static final String PREFS = "lumen.widgets.v1";

    private final Activity activity;
    private final WebView web;
    private final FrameLayout overlay;
    private final LumenHost host;
    private final AppWidgetManager manager;
    private final String surface;
    private final int hostId;
    private final PackageManager pm;
    private final SharedPreferences prefs;
    private final String prefsKey;
    private final Handler main = new Handler(Looper.getMainLooper());

    private final Map<Integer, FrameLayout> wrappers = new LinkedHashMap<>();
    private final Map<Integer, AppWidgetHostView> widgetViews = new HashMap<>();
    private final Map<Integer, int[]> lastSizes = new HashMap<>();
    private final Map<Integer, int[]> lastLayouts = new HashMap<>();
    private final Map<Integer, Long> lastUpdates = new HashMap<>();
    private final Map<Integer, Integer> updateCounts = new HashMap<>();
    private final Map<Integer, Float> radii = new HashMap<>();
    private final Set<Integer> ids = new LinkedHashSet<>();

    private int pendingId = -1;
    private ComponentName pendingProvider;
    private Bundle pendingOptions;
    private String pendingRequestId;
    private String pendingProviderKey;

    private boolean destroyed;
    private boolean hostListening;
    private String bindingState = "unbound";
    private String lastStatus = "ready";
    private String lastError;
    private long lastLayoutAt;

    /**
     * The host view subclass records the framework callbacks the diagnostics
     * surface reports. It is still an AppWidgetHostView receiving real
     * RemoteViews; this is instrumentation, not a replacement renderer.
     */
    private final class LumenHostView extends AppWidgetHostView {
        LumenHostView(Context context) {
            super(context);
        }

        @Override
        public void updateAppWidget(RemoteViews views) {
            super.updateAppWidget(views);
            int id = getAppWidgetId();
            lastUpdates.put(id, System.currentTimeMillis());
            Integer previous = updateCounts.get(id);
            updateCounts.put(id, (previous == null ? 0 : previous) + 1);
            persistSurfaceDiagnostics();
        }

        @Override
        public void updateAppWidgetSize(Bundle options, int minWidth, int minHeight, int maxWidth, int maxHeight) {
            super.updateAppWidgetSize(options, minWidth, minHeight, maxWidth, maxHeight);
            int id = getAppWidgetId();
            lastSizes.put(id, new int[]{minWidth, minHeight});
            persistSurfaceDiagnostics();
        }
    }

    private final class LumenHost extends AppWidgetHost {
        LumenHost(Context context, int id) {
            super(context, id);
        }

        @Override
        protected AppWidgetHostView onCreateView(Context context, int appWidgetId, AppWidgetProviderInfo appWidget) {
            return new LumenHostView(context);
        }
    }

    public LumenWidgetHost(Activity activity, FrameLayout overlay, WebView web, boolean mainSurface) {
        this.activity = activity;
        this.overlay = overlay;
        this.web = web;
        this.surface = mainSurface ? "main" : "cover";
        this.hostId = mainSurface ? HOST_MAIN : HOST_COVER;
        this.pm = activity.getPackageManager();
        this.manager = AppWidgetManager.getInstance(activity);
        this.prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        this.prefsKey = mainSurface ? "main.ids" : "cover.ids";
        this.host = new LumenHost(activity, hostId);
        host.startListening();
        hostListening = true;
        restoreBoundWidgets();
        persistSurfaceDiagnostics();
    }

    /**
     * Restore IDs persisted by this host. Android keeps the widget bindings;
     * re-creating the host views is what makes them live again after a restart.
     * A provider that has been uninstalled or disabled is dropped, not invented.
     */
    private void restoreBoundWidgets() {
        Set<String> stored = prefs.getStringSet(prefsKey, Collections.emptySet());
        for (String value : new HashSet<>(stored)) {
            int id;
            try {
                id = Integer.parseInt(value);
            } catch (NumberFormatException malformed) {
                continue;
            }
            AppWidgetProviderInfo info = manager.getAppWidgetInfo(id);
            if (info == null) {
                ids.remove(id);
                try {
                    host.deleteAppWidgetId(id);
                } catch (RuntimeException ignored) {
                    // The binding is already gone with the uninstalled provider.
                }
                continue;
            }
            attach(id, info, null, "restored", false);
        }
        saveIds();
        bindingState = ids.isEmpty() ? "unbound" : "bound";
        persistSurfaceDiagnostics();
        if (!destroyed) sendWidgets("ready", 0, null, null, null);
    }

    /* ------------------------------------------------------------------ */
    /*  JavaScript surface                                                 */
    /* ------------------------------------------------------------------ */

    @JavascriptInterface
    public String getWidgets() {
        return widgetPayload("ready").toString();
    }

    /* Test seams: the surface and its persistence key are the native half of
       "rebuilt with the matching ?surface= and settings key". */
    String surfaceForTest() {
        return surface;
    }

    String prefsKeyForTest() {
        return prefsKey;
    }

    /**
     * Full per-surface snapshot used by the in-app diagnostics card. It reads
     * the current host and the last persisted snapshot for the other surface,
     * so opening diagnostics on the cover can still show the inner host.
     */
    @JavascriptInterface
    public String getWidgetDiagnostics() {
        return diagnosticsPayload().toString();
    }

    @JavascriptInterface
    public String bindWidget(String providerKey, int minWidthDp, int minHeightDp, String requestId) {
        JSONObject acknowledgement = new JSONObject();
        try {
            acknowledgement.put("status", "queued");
            acknowledgement.put("providerKey", providerKey);
            acknowledgement.put("requestId", requestId);
        } catch (JSONException ignored) {
            // Primitive values only.
        }
        activity.runOnUiThread(() -> beginBind(providerKey, minWidthDp, minHeightDp, requestId));
        return acknowledgement.toString();
    }

    @JavascriptInterface
    public void setWidgetLayout(String json) {
        // A layout is a small list of rectangles. Reject an oversized frame at
        // the bridge instead of asking the UI thread to parse it.
        if (json == null || json.length() > 512 * 1024) return;
        activity.runOnUiThread(() -> applyLayout(json));
    }

    @JavascriptInterface
    public boolean removeWidget(int id) {
        // Capture before scheduling: on the main thread runOnUiThread executes
        // inline, so checking afterwards would report false for a real removal.
        boolean existed = wrappers.containsKey(id);
        activity.runOnUiThread(() -> removeBoundWidget(id, "removed", null, null));
        return existed;
    }

    @JavascriptInterface
    public void clearWidgets() {
        activity.runOnUiThread(() -> {
            for (Integer id : new ArrayList<>(ids)) removeBoundWidget(id, "removed", null, null);
            sendWidgets("cleared", 0, null, null, null);
        });
    }

    @JavascriptInterface
    public void refreshWidgets() {
        activity.runOnUiThread(() -> sendWidgets("ready", 0, null, null, null));
    }

    /* ------------------------------------------------------------------ */
    /*  Binding                                                            */
    /* ------------------------------------------------------------------ */

    private void beginBind(String providerKey, int minWidthDp, int minHeightDp, String requestId) {
        if (destroyed) return;
        if (providerKey == null || providerKey.isEmpty() || providerKey.length() > 512) {
            lastError = "Provider key is not a valid component name";
            sendWidgets("failed", 0, requestId, providerKey, null);
            return;
        }
        if (pendingId != -1) {
            sendWidgets("busy", 0, requestId, providerKey, null);
            return;
        }
        bindingState = "pending";
        lastError = null;
        persistSurfaceDiagnostics();
        ComponentName provider = ComponentName.unflattenFromString(providerKey);
        AppWidgetProviderInfo info = findProvider(provider);
        if (info == null) {
            bindingState = "failed";
            lastError = "Provider is not installed";
            sendWidgets("failed", 0, requestId, providerKey, null);
            return;
        }

        int id;
        try {
            id = host.allocateAppWidgetId();
        } catch (RuntimeException unavailable) {
            bindingState = "failed";
            lastError = "Android could not allocate a widget ID";
            sendWidgets("failed", 0, requestId, providerKey, null);
            return;
        }
        Bundle options = widgetOptions(
                Math.max(1, Math.min(4096, minWidthDp)),
                Math.max(1, Math.min(4096, minHeightDp)));
        pendingId = id;
        pendingProvider = provider;
        pendingOptions = options;
        pendingRequestId = requestId;
        pendingProviderKey = providerKey;

        try {
            if (manager.bindAppWidgetIdIfAllowed(id, provider, options)) {
                finishBind(id, info, requestId, providerKey);
            } else {
                Intent bind = new Intent(AppWidgetManager.ACTION_APPWIDGET_BIND);
                bind.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
                bind.putExtra(AppWidgetManager.EXTRA_APPWIDGET_PROVIDER, provider);
                bind.putExtra(AppWidgetManager.EXTRA_APPWIDGET_OPTIONS, options);
                bindingState = "permission";
                activity.startActivityForResult(bind, REQUEST_BIND);
                sendWidgets("permission", 0, requestId, providerKey, null);
            }
        } catch (ActivityNotFoundException | SecurityException denied) {
            cleanupPending("failed");
            lastError = "Android has no widget permission screen available";
            sendWidgets("failed", 0, requestId, providerKey, null);
        } catch (RuntimeException failed) {
            cleanupPending("failed");
            lastError = "Android rejected the widget bind request";
            sendWidgets("failed", 0, requestId, providerKey, null);
        }
    }

    private void finishBind(int id, AppWidgetProviderInfo fallback, String requestId, String providerKey) {
        AppWidgetProviderInfo info = manager.getAppWidgetInfo(id);
        if (info == null) info = fallback;
        if (info == null) {
            cleanupPending("failed");
            sendWidgets("failed", 0, requestId, providerKey, null);
            return;
        }

        String configureWarning = null;
        if (info.configure != null) {
            try {
                Intent configure = new Intent(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE);
                configure.setComponent(info.configure);
                configure.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
                bindingState = "configure";
                activity.startActivityForResult(configure, REQUEST_CONFIGURE);
                sendWidgets("configure", 0, requestId, providerKey, null);
                return;
            } catch (ActivityNotFoundException | SecurityException unavailable) {
                // A provider can advertise a configuration activity that its
                // package does not export. The widget is already bound, so keep
                // it with the provider's default layout instead of discarding
                // the user's choice. The missing configuration is visible in
                // diagnostics and can be retried from the provider's app.
                configureWarning = "Provider configuration could not open; using its default layout";
                lastError = configureWarning;
            }
        }

        attach(id, info, requestId, "bound", true, configureWarning);
    }

    /**
     * Called by MainActivity before its normal file-picker result handling.
     * Returns true when the result belongs to this widget host.
     */
    public boolean onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQUEST_BIND) {
            if (pendingId < 0) return true;
            if (resultCode == Activity.RESULT_OK) {
                // RESULT_OK means Android's permission screen already bound
                // this id. Calling bindAppWidgetIdIfAllowed again can return
                // false for an id that is already bound, which used to throw
                // away every widget the user had just approved.
                String request = pendingRequestId;
                String key = pendingProviderKey;
                AppWidgetProviderInfo info = manager.getAppWidgetInfo(pendingId);
                if (info == null) info = findProvider(pendingProvider);
                if (info == null) {
                    cleanupPending("failed");
                    lastError = "Android did not return the approved widget provider";
                    sendWidgets("failed", 0, request, key, null);
                } else {
                    finishBind(pendingId, info, request, key);
                }
            } else {
                String request = pendingRequestId;
                String key = pendingProviderKey;
                cleanupPending("cancelled");
                sendWidgets("cancelled", 0, request, key, null);
            }
            return true;
        }

        if (requestCode == REQUEST_CONFIGURE) {
            if (pendingId < 0) return true;
            if (resultCode == Activity.RESULT_OK) {
                AppWidgetProviderInfo info = manager.getAppWidgetInfo(pendingId);
                if (info == null) info = findProvider(pendingProvider);
                if (info == null) {
                    String request = pendingRequestId;
                    String key = pendingProviderKey;
                    cleanupPending("failed");
                    sendWidgets("failed", 0, request, key, null);
                } else {
                    attach(pendingId, info, pendingRequestId, "bound", true);
                }
            } else {
                String request = pendingRequestId;
                String key = pendingProviderKey;
                cleanupPending("cancelled");
                sendWidgets("cancelled", 0, request, key, null);
            }
            return true;
        }
        return false;
    }

    private void attach(int id, AppWidgetProviderInfo info, String requestId, String status, boolean announce) {
        attach(id, info, requestId, status, announce, null);
    }

    private void attach(int id, AppWidgetProviderInfo info, String requestId, String status, boolean announce,
                        String warning) {
        if (destroyed) return;
        if (widgetViews.containsKey(id)) {
            if (announce) sendWidgets(status, id, requestId, info.provider.flattenToString(), safeLabel(info));
            clearPending();
            return;
        }

        AppWidgetHostView widget;
        try {
            widget = host.createView(activity, id, info);
        } catch (RuntimeException failed) {
            widget = null;
        }
        if (widget == null) {
            cleanupPending("failed");
            sendWidgets("failed", 0, requestId, info.provider.flattenToString(), safeLabel(info));
            return;
        }

        FrameLayout frame = new FrameLayout(activity);
        frame.setClipToOutline(true);
        frame.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                float radius = radii.containsKey(id)
                        ? radii.get(id)
                        : 20f * activity.getResources().getDisplayMetrics().density;
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), Math.max(0, radius));
            }
        });
        frame.addView(widget, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        frame.setVisibility(View.GONE);
        overlay.addView(frame, new FrameLayout.LayoutParams(1, 1));
        wrappers.put(id, frame);
        widgetViews.put(id, widget);
        ids.add(id);
        bindingState = "bound";
        // A successful attach clears stale failures, but keeps a configuration
        // warning so Settings can explain why the provider's setup was skipped
        // instead of silently dropping the cause.
        lastError = warning;
        saveIds();
        persistSurfaceDiagnostics();

        if (announce) sendWidgets(status, id, requestId, info.provider.flattenToString(), safeLabel(info));
        clearPending();
    }

    private void removeBoundWidget(int id, String status, String requestId, String providerKey) {
        FrameLayout frame = wrappers.remove(id);
        if (frame != null) overlay.removeView(frame);
        widgetViews.remove(id);
        lastSizes.remove(id);
        radii.remove(id);
        ids.remove(id);
        try {
            host.deleteAppWidgetId(id);
        } catch (RuntimeException ignored) {
            // The host may already have released it after a provider change.
        }
        bindingState = ids.isEmpty() ? "unbound" : "bound";
        saveIds();
        persistSurfaceDiagnostics();
        sendWidgets(status, 0, requestId, providerKey, null);
    }

    /* ------------------------------------------------------------------ */
    /*  Native overlay layout                                              */
    /* ------------------------------------------------------------------ */

    private void applyLayout(String json) {
        if (destroyed) return;
        int viewWidth = web.getWidth();
        int viewHeight = web.getHeight();

        float density = activity.getResources().getDisplayMetrics().density;
        float sx = density;
        float sy = density;
        try {
            JSONObject root = new JSONObject(json);
            double cssWidth = root.optDouble("viewportWidth", 0);
            double cssHeight = root.optDouble("viewportHeight", 0);
            // A layout can arrive before the WebView has been measured. CSS
            // pixels are density-scaled, so use density as a safe fallback
            // instead of dropping the frame; the next measured frame corrects
            // any sub-pixel difference.
            if (viewWidth > 0 && cssWidth > 0) sx = (float) (viewWidth / cssWidth);
            if (viewHeight > 0 && cssHeight > 0) sy = (float) (viewHeight / cssHeight);
            if (cssWidth <= 0 && viewWidth <= 0) return;
            if (cssHeight <= 0 && viewHeight <= 0) return;
            JSONArray widgets = root.optJSONArray("widgets");
            if (widgets == null) widgets = new JSONArray();

            Set<Integer> visible = new HashSet<>();
            for (int index = 0; index < widgets.length(); index++) {
                JSONObject entry = widgets.optJSONObject(index);
                if (entry == null) continue;
                int id = entry.optInt("id", -1);
                FrameLayout frame = wrappers.get(id);
                if (frame == null) continue;
                int width = Math.round((float) entry.optDouble("width", 0) * sx);
                int height = Math.round((float) entry.optDouble("height", 0) * sy);
                if (width < 12 || height < 12) continue;
                // Allow a widget to fill a large inner display, but never let a
                // bad CSS value create an unbounded native view.
                int maxWidth = Math.max(4096, viewWidth);
                int maxHeight = Math.max(4096, viewHeight);
                width = clamp(width, 12, maxWidth);
                height = clamp(height, 12, maxHeight);

                int x = clamp(Math.round((float) entry.optDouble("x", 0) * sx), -8192, 8192);
                int y = clamp(Math.round((float) entry.optDouble("y", 0) * sy), -8192, 8192);
                lastLayouts.put(id, new int[]{
                        x, y, width, height,
                        (int) Math.round(cssWidth), (int) Math.round(cssHeight),
                });
                lastLayoutAt = System.currentTimeMillis();

                FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) frame.getLayoutParams();
                params.width = width;
                params.height = height;
                params.leftMargin = x;
                params.topMargin = y;
                frame.setLayoutParams(params);
                frame.setVisibility(View.VISIBLE);
                frame.bringToFront();
                visible.add(id);

                float radius = clamp((float) entry.optDouble("radius", 20) * sx, 0f, 512f);
                radii.put(id, radius);
                frame.invalidateOutline();

                // AppWidget options are dp, not device pixels. Report the slot
                // size so calendar, weather and music widgets choose the right
                // internal layout instead of their smallest fallback.
                int minWidth = Math.max(1, Math.round(width / density));
                int minHeight = Math.max(1, Math.round(height / density));
                int[] previous = lastSizes.get(id);
                if (previous == null
                        || Math.abs(previous[0] - minWidth) > 1
                        || Math.abs(previous[1] - minHeight) > 1) {
                    lastSizes.put(id, new int[]{minWidth, minHeight});
                    Bundle options = widgetOptions(minWidth, minHeight);
                    AppWidgetHostView view = widgetViews.get(id);
                    if (view != null) {
                        view.updateAppWidgetSize(options, minWidth, minHeight, minWidth, minHeight);
                    }
                    try {
                        manager.updateAppWidgetOptions(id, options);
                    } catch (RuntimeException ignored) {
                        // The host view size above still applies in this process.
                    }
                }
            }

            for (Map.Entry<Integer, FrameLayout> entry : wrappers.entrySet()) {
                if (!visible.contains(entry.getKey())) entry.getValue().setVisibility(View.GONE);
            }
            persistSurfaceDiagnostics();
        } catch (JSONException ignored) {
            // Ignore a malformed layout frame; the next one will be complete.
        }
    }

    /* ------------------------------------------------------------------ */
    /*  JSON                                                               */
    /* ------------------------------------------------------------------ */

    private synchronized JSONObject widgetPayload(String status) {
        JSONObject out = new JSONObject();
        try {
            out.put("ready", true);
            out.put("available", providersJson());
            out.put("bound", boundJson());
            out.put("diagnostics", diagnosticsPayload());
            out.put("lastStatus", status == null ? "ready" : status);
        } catch (JSONException ignored) {
            // Primitive values only.
        }
        return out;
    }

    private JSONObject diagnosticsPayload() {
        JSONObject out = new JSONObject();
        try {
            out.put("ready", true);
            out.put("currentSurface", surface);
            JSONArray surfaces = new JSONArray();
            surfaces.put(readSurfaceDiagnostics("main"));
            surfaces.put(readSurfaceDiagnostics("cover"));
            out.put("surfaces", surfaces);
        } catch (JSONException ignored) {
            // Primitive values only.
        }
        return out;
    }

    private JSONObject readSurfaceDiagnostics(String target) {
        if (target.equals(surface)) return currentSurfaceDiagnostics();
        String stored = prefs.getString("diag." + target, null);
        if (stored != null) {
            try {
                return new JSONObject(stored);
            } catch (JSONException ignored) {
                // Fall through to an explicit unattached record.
            }
        }
        return emptySurfaceDiagnostics(target);
    }

    private JSONObject emptySurfaceDiagnostics(String target) {
        JSONObject out = new JSONObject();
        try {
            out.put("surface", target);
            out.put("hostId", target.equals("main") ? HOST_MAIN : HOST_COVER);
            out.put("attached", false);
            out.put("hostListening", false);
            out.put("binding", "unattached");
            out.put("lastStatus", "not-started");
            out.put("boundCount", 0);
            out.put("providerCount", 0);
            out.put("widgets", new JSONArray());
            out.put("updatedAt", 0);
            out.put("lastLayoutAt", 0);
        } catch (JSONException ignored) {
            // Primitive values only.
        }
        return out;
    }

    private JSONObject currentSurfaceDiagnostics() {
        JSONObject out = new JSONObject();
        try {
            out.put("surface", surface);
            out.put("hostId", hostId);
            out.put("attached", true);
            out.put("hostListening", hostListening);
            out.put("binding", bindingState);
            out.put("lastStatus", lastStatus);
            out.put("lastError", lastError == null ? JSONObject.NULL : lastError);
            out.put("boundCount", ids.size());
            out.put("providerCount", installedProviderCount());
            out.put("updatedAt", System.currentTimeMillis());
            out.put("lastLayoutAt", lastLayoutAt);
            JSONArray widgets = new JSONArray();
            for (Integer id : ids) {
                AppWidgetProviderInfo info = manager.getAppWidgetInfo(id);
                JSONObject row = new JSONObject();
                row.put("id", id);
                row.put("key", info == null || info.provider == null ? "" : info.provider.flattenToString());
                row.put("name", info == null ? "Stale widget" : safeLabel(info));
                row.put("packageName", info == null || info.provider == null ? "" : info.provider.getPackageName());
                row.put("binding", info == null ? "stale" : "bound");
                int[] size = lastSizes.get(id);
                if (size != null) {
                    row.put("grantedWidthDp", size[0]);
                    row.put("grantedHeightDp", size[1]);
                }
                int[] layout = lastLayouts.get(id);
                if (layout != null) {
                    row.put("x", layout[0]);
                    row.put("y", layout[1]);
                    row.put("width", layout[2]);
                    row.put("height", layout[3]);
                    row.put("viewportWidth", layout[4]);
                    row.put("viewportHeight", layout[5]);
                    row.put("lastLayoutAt", lastLayoutAt);
                }
                Long lastUpdate = lastUpdates.get(id);
                row.put("lastRemoteViewsAt", lastUpdate == null ? 0 : lastUpdate);
                Integer updates = updateCounts.get(id);
                row.put("remoteViewsUpdates", updates == null ? 0 : updates);
                FrameLayout frame = wrappers.get(id);
                row.put("visible", frame != null && frame.getVisibility() == View.VISIBLE);
                widgets.put(row);
            }
            out.put("widgets", widgets);
        } catch (JSONException ignored) {
            // Primitive values only.
        }
        return out;
    }

    private int installedProviderCount() {
        try {
            return manager.getInstalledProviders().size();
        } catch (RuntimeException unavailable) {
            return 0;
        }
    }

    private void persistSurfaceDiagnostics() {
        try {
            prefs.edit().putString("diag." + surface, currentSurfaceDiagnostics().toString()).apply();
        } catch (RuntimeException ignored) {
            // Diagnostics must never break widget binding.
        }
    }

    private JSONArray providersJson() {
        JSONArray out = new JSONArray();
        List<AppWidgetProviderInfo> providers;
        try {
            providers = new ArrayList<>(manager.getInstalledProviders());
        } catch (RuntimeException unavailable) {
            return out;
        }
        providers.sort(Comparator.comparing(this::safeLabel, String.CASE_INSENSITIVE_ORDER));
        for (AppWidgetProviderInfo info : providers) {
            if (info == null || info.provider == null) continue;
            JSONObject row = new JSONObject();
            try {
                row.put("key", info.provider.flattenToString());
                row.put("name", safeLabel(info));
                row.put("packageName", info.provider.getPackageName());
                row.put("minWidth", info.minWidth);
                row.put("minHeight", info.minHeight);
                row.put("minResizeWidth", info.minResizeWidth);
                row.put("minResizeHeight", info.minResizeHeight);
                row.put("resizeMode", info.resizeMode);
                row.put("category", info.widgetCategory);
                row.put("configure", info.configure != null);
                row.put("icon", providerIcon(info));
                out.put(row);
            } catch (JSONException ignored) {
                // Skip a malformed provider row.
            }
        }
        return out;
    }

    private JSONArray boundJson() {
        JSONArray out = new JSONArray();
        for (Integer id : ids) {
            AppWidgetProviderInfo info = manager.getAppWidgetInfo(id);
            if (info == null || info.provider == null) continue;
            JSONObject row = new JSONObject();
            try {
                row.put("id", id);
                row.put("key", info.provider.flattenToString());
                row.put("name", safeLabel(info));
                row.put("packageName", info.provider.getPackageName());
                out.put(row);
            } catch (JSONException ignored) {
                // Skip a malformed bound row.
            }
        }
        return out;
    }

    private AppWidgetProviderInfo findProvider(ComponentName provider) {
        if (provider == null) return null;
        try {
            for (AppWidgetProviderInfo info : manager.getInstalledProviders()) {
                if (info != null && provider.equals(info.provider)) return info;
            }
        } catch (RuntimeException unavailable) {
            return null;
        }
        return null;
    }

    private String safeLabel(AppWidgetProviderInfo info) {
        try {
            CharSequence label = info.loadLabel(pm);
            if (label != null && label.length() > 0) return label.toString();
        } catch (RuntimeException ignored) {
            // Fall through to the package name.
        }
        return info.provider == null ? "Android widget" : info.provider.getPackageName();
    }

    private String providerIcon(AppWidgetProviderInfo info) {
        try {
            Drawable drawable = info.loadIcon(activity, activity.getResources().getDisplayMetrics().densityDpi);
            if (drawable == null) return null;
            int size = 96;
            Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, size, size);
            drawable.draw(canvas);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes);
            return "data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
        } catch (RuntimeException unavailable) {
            return null;
        }
    }

    private static Bundle widgetOptions(int minWidth, int minHeight) {
        Bundle options = new Bundle();
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, Math.max(1, minWidth));
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, Math.max(1, minHeight));
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, Math.max(1, minWidth));
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, Math.max(1, minHeight));
        return options;
    }

    private void sendWidgets(String status, int addedId, String requestId, String providerKey, String name) {
        if (destroyed) return;
        lastStatus = status == null ? "ready" : status;
        if ("failed".equals(status) && lastError == null) {
            lastError = "Android could not complete the widget operation";
        }
        persistSurfaceDiagnostics();
        main.post(() -> {
            if (destroyed) return;
            try {
                JSONObject event = new JSONObject();
                event.put("type", "widgets");
                JSONObject payload = widgetPayload(status);
                payload.put("lastStatus", status == null ? "ready" : status);
                if (addedId > 0) payload.put("lastAddedId", addedId);
                if (requestId != null) payload.put("lastRequestId", requestId);
                if (providerKey != null) payload.put("lastProviderKey", providerKey);
                if (name != null) payload.put("lastName", name);
                payload.put("lastError", lastError == null ? JSONObject.NULL : lastError);
                event.put("payload", payload);
                String js = "window.__lumenNativeEvent&&window.__lumenNativeEvent("
                        + JSONObject.quote(event.toString()) + ")";
                web.evaluateJavascript(js, null);
            } catch (JSONException ignored) {
                // A failed serialization must not crash the launcher.
            }
        });
    }

    private void clearPending() {
        pendingId = -1;
        pendingProvider = null;
        pendingOptions = null;
        pendingRequestId = null;
        pendingProviderKey = null;
    }

    private void cleanupPending(String status) {
        if (pendingId >= 0) {
            try {
                host.deleteAppWidgetId(pendingId);
            } catch (RuntimeException ignored) {
                // The host may already have released it.
            }
        }
        clearPending();
        // Cancelling or failing consent must not leave the surface stuck in
        // "permission"/"configure" with no way for the JS layer to recover.
        bindingState = "failed".equals(status)
                ? "failed"
                : (ids.isEmpty() ? "unbound" : "bound");
        persistSurfaceDiagnostics();
    }

    private void saveIds() {
        Set<String> values = new HashSet<>();
        for (Integer id : ids) values.add(String.valueOf(id));
        prefs.edit().putStringSet(prefsKey, values).apply();
    }

    public void destroy() {
        destroyed = true;
        hostListening = false;
        cleanupPending("detached");
        persistSurfaceDiagnostics();
        try {
            host.stopListening();
        } catch (RuntimeException ignored) {
            // The host was never listening or already stopped.
        }
        overlay.removeAllViews();
        wrappers.clear();
        widgetViews.clear();
        lastSizes.clear();
        lastLayouts.clear();
        lastUpdates.clear();
        updateCounts.clear();
        radii.clear();
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private static float clamp(float value, float min, float max) {
        return Math.max(min, Math.min(max, value));
    }

    /* ------------------------------------------------------------------ */
    /*  Package-visible test surface                                       */
    /* ------------------------------------------------------------------ */

    AppWidgetHost hostForTest() {
        return host;
    }

    int[] boundWidgetIdsForTest() {
        int[] out = new int[ids.size()];
        int index = 0;
        for (Integer id : ids) out[index++] = id;
        return out;
    }

    AppWidgetHostView widgetViewForTest(int id) {
        return widgetViews.get(id);
    }

    FrameLayout wrapperForTest(int id) {
        return wrappers.get(id);
    }

    WebView webForTest() {
        return web;
    }

    JSONObject diagnosticsForTest() {
        return currentSurfaceDiagnostics();
    }
}
