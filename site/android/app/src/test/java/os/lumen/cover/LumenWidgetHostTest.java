package os.lumen.cover;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Looper;
import android.view.View;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowActivity;
import org.robolectric.shadows.ShadowAppWidgetHost;
import org.robolectric.shadows.ShadowAppWidgetManager;

import java.lang.reflect.Field;
import java.util.Map;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w411dp-h891dp-mdpi")
public class LumenWidgetHostTest {
    private static final ComponentName PROVIDER =
            new ComponentName("com.lumen.test", "com.lumen.test.TestWidget");
    private static final ComponentName CONFIGURE =
            new ComponentName("com.lumen.test", "com.lumen.test.TestConfigure");

    private Activity activity;
    private ShadowAppWidgetManager widgets;
    private AppWidgetProviderInfo installedProvider;

    @Before
    public void setUp() {
        ShadowAppWidgetManager.reset();
        activity = Robolectric.buildActivity(Activity.class).setup().get();
        widgets = shadowOf(AppWidgetManager.getInstance(activity));
        installedProvider = provider(true);
        widgets.setAllowedToBindAppWidgets(false);
        widgets.addInstalledProvider(installedProvider);
    }

    @Test
    public void bindConfigurePlaceUpdateResizeRemoveAndRestoreAfterRestart() throws Exception {
        LumenWidgetHost host = newHost(false, 101, 948, 1048);

        bindThroughConsentAndConfiguration(host, 101, "cover-request");

        JSONObject diagnostics = host.diagnosticsForTest();
        assertEquals("cover", diagnostics.getString("surface"));
        assertEquals("bound", diagnostics.getString("binding"));
        assertEquals(1, diagnostics.getInt("boundCount"));
        assertEquals(1, host.boundWidgetIdsForTest().length);
        assertEquals(101, host.boundWidgetIdsForTest()[0]);

        applyLayout(host, 101, 948, 1048, 10, 20, 240, 120);
        FrameLayout wrapper = host.wrapperForTest(101);
        assertNotNull(wrapper);
        assertEquals(View.VISIBLE, wrapper.getVisibility());
        FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) wrapper.getLayoutParams();
        assertEquals(10, params.leftMargin);
        assertEquals(20, params.topMargin);
        assertEquals(240, params.width);
        assertEquals(120, params.height);

        JSONObject widget = widgetRow(host.diagnosticsForTest(), 101);
        assertEquals("bound", widget.getString("binding"));
        assertEquals(240, widget.getInt("grantedWidthDp"));
        assertEquals(120, widget.getInt("grantedHeightDp"));
        assertEquals(10, widget.getInt("x"));
        assertEquals(20, widget.getInt("y"));
        assertEquals(240, widget.getInt("width"));
        assertEquals(120, widget.getInt("height"));
        assertTrue(widget.getBoolean("visible"));

        AppWidgetHostView view = host.widgetViewForTest(101);
        assertNotNull(view);
        RemoteViews first = new RemoteViews(activity.getPackageName(), android.R.layout.simple_list_item_1);
        first.setTextViewText(android.R.id.text1, "first payload");
        view.updateAppWidget(first);
        idle();
        widget = widgetRow(host.diagnosticsForTest(), 101);
        assertEquals(1, widget.getInt("remoteViewsUpdates"));
        assertTrue(widget.getLong("lastRemoteViewsAt") > 0);
        assertTrue(view.getChildCount() > 0);
        TextView payload = view.findViewById(android.R.id.text1);
        assertNotNull(payload);
        assertEquals("first payload", payload.getText().toString());

        long beforeResize = widget.getLong("lastLayoutAt");
        applyLayout(host, 101, 948, 1200, 18, 30, 300, 156);
        params = (FrameLayout.LayoutParams) host.wrapperForTest(101).getLayoutParams();
        assertEquals(300, params.width);
        assertEquals(156, params.height);
        widget = widgetRow(host.diagnosticsForTest(), 101);
        assertEquals(300, widget.getInt("grantedWidthDp"));
        assertEquals(156, widget.getInt("grantedHeightDp"));
        assertTrue(widget.getLong("lastLayoutAt") >= beforeResize);

        host.destroy();
        assertNull(host.wrapperForTest(101));

        // A fresh host with the same SharedPreferences simulates process death:
        // the binding survives in Android, and Lumen must recreate the view.
        LumenWidgetHost restored = newHost(false, 102, 948, 1048);
        assertEquals(1, restored.boundWidgetIdsForTest().length);
        assertEquals(101, restored.boundWidgetIdsForTest()[0]);
        assertEquals("bound", restored.diagnosticsForTest().getString("binding"));
        assertNotNull(restored.wrapperForTest(101));
        applyLayout(restored, 101, 948, 1048, 4, 6, 240, 120);
        assertEquals(View.VISIBLE, restored.wrapperForTest(101).getVisibility());

        assertTrue(restored.removeWidget(101));
        idle();
        assertEquals(0, restored.boundWidgetIdsForTest().length);
        assertNull(restored.wrapperForTest(101));
        assertEquals("unbound", restored.diagnosticsForTest().getString("binding"));
        assertFalse(activity.getSharedPreferences("lumen.widgets.v1", Context.MODE_PRIVATE)
                .getStringSet("cover.ids", java.util.Collections.emptySet()).contains("101"));
    }

    @Test
    public void permissionCancelDoesNotLeaveAWidget() throws Exception {
        LumenWidgetHost host = newHost(false, 111, 948, 1048);
        host.bindWidget(PROVIDER.flattenToString(), 240, 120, "cancel-request");
        idle();
        assertEquals("permission", host.diagnosticsForTest().getString("binding"));
        assertTrue(host.onActivityResult(LumenWidgetHost.REQUEST_BIND, Activity.RESULT_CANCELED, null));
        idle();
        assertEquals(0, host.boundWidgetIdsForTest().length);
        assertEquals("unbound", host.diagnosticsForTest().getString("binding"));
        assertEquals(0, activity.getSharedPreferences("lumen.widgets.v1", Context.MODE_PRIVATE)
                .getStringSet("cover.ids", java.util.Collections.emptySet()).size());
    }

    @Test
    public void innerAndCoverKeepIndependentHostsAndDiagnostics() throws Exception {
        LumenWidgetHost cover = newHost(false, 201, 948, 1048);
        LumenWidgetHost main = newHost(true, 202, 1080, 2400);

        bindThroughConsentAndConfiguration(cover, 201, "cover");
        bindThroughConsentAndConfiguration(main, 202, "main");
        applyLayout(cover, 201, 948, 1048, 2, 3, 240, 120);
        applyLayout(main, 202, 1080, 2400, 50, 80, 420, 240);

        assertEquals(201, cover.boundWidgetIdsForTest()[0]);
        assertEquals(202, main.boundWidgetIdsForTest()[0]);
        assertEquals("cover", cover.diagnosticsForTest().getString("surface"));
        assertEquals("main", main.diagnosticsForTest().getString("surface"));
        assertEquals(240, widgetRow(cover.diagnosticsForTest(), 201).getInt("grantedWidthDp"));
        assertEquals(420, widgetRow(main.diagnosticsForTest(), 202).getInt("grantedWidthDp"));

        JSONObject all = new JSONObject(main.getWidgetDiagnostics());
        JSONArray surfaces = all.getJSONArray("surfaces");
        assertEquals(2, surfaces.length());
        assertNotNull(findSurface(surfaces, "cover"));
        assertNotNull(findSurface(surfaces, "main"));
        assertTrue(findSurface(surfaces, "cover").getBoolean("attached"));
        assertTrue(findSurface(surfaces, "main").getBoolean("attached"));

        SharedPreferences prefs = activity.getSharedPreferences("lumen.widgets.v1", Context.MODE_PRIVATE);
        assertTrue(prefs.getStringSet("cover.ids", java.util.Collections.emptySet()).contains("201"));
        assertTrue(prefs.getStringSet("main.ids", java.util.Collections.emptySet()).contains("202"));

        assertTrue(cover.removeWidget(201));
        idle();
        assertEquals(0, cover.boundWidgetIdsForTest().length);
        assertEquals(1, main.boundWidgetIdsForTest().length);

        // The inner surface must also restore from persistence and complete a
        // removal without touching the already-empty cover surface.
        main.destroy();
        LumenWidgetHost restoredMain = newHost(true, 203, 1080, 2400);
        assertEquals(1, restoredMain.boundWidgetIdsForTest().length);
        assertEquals(202, restoredMain.boundWidgetIdsForTest()[0]);
        assertEquals("bound", restoredMain.diagnosticsForTest().getString("binding"));
        assertNotNull(restoredMain.wrapperForTest(202));
        assertTrue(restoredMain.removeWidget(202));
        idle();
        assertEquals(0, restoredMain.boundWidgetIdsForTest().length);
        assertNull(restoredMain.wrapperForTest(202));
        assertEquals("unbound", restoredMain.diagnosticsForTest().getString("binding"));
        assertFalse(activity.getSharedPreferences("lumen.widgets.v1", Context.MODE_PRIVATE)
                .getStringSet("main.ids", java.util.Collections.emptySet()).contains("202"));
    }

    @Test
    public void stalePersistedIdIsDroppedWhenProviderIsGone() throws Exception {
        LumenWidgetHost first = newHost(false, 301, 948, 1048);
        bindThroughConsentAndConfiguration(first, 301, "stale");
        applyLayout(first, 301, 948, 1048, 1, 2, 240, 120);
        first.destroy();

        // Simulate the provider being uninstalled while the host was dead.
        // Robolectric's reset does not clear the manager's bound-widget map,
        // so clear it the way the platform does when a package is removed.
        widgets.removeInstalledProvider(installedProvider);
        clearBoundWidgetInfos();
        LumenWidgetHost restarted = newHost(false, 302, 948, 1048);

        assertEquals(0, restarted.boundWidgetIdsForTest().length);
        assertEquals("unbound", restarted.diagnosticsForTest().getString("binding"));
        assertEquals(0, activity.getSharedPreferences("lumen.widgets.v1", Context.MODE_PRIVATE)
                .getStringSet("cover.ids", java.util.Collections.emptySet()).size());
    }

    @Test
    public void providerWithoutConfigurationBindsDirectlyWithDefaultLayout() throws Exception {
        widgets.removeInstalledProvider(installedProvider);
        widgets.addInstalledProvider(provider(false));
        LumenWidgetHost host = newHost(false, 401, 948, 1048);

        widgets.setAllowedToBindAppWidgets(false);
        host.bindWidget(PROVIDER.flattenToString(), 240, 120, "no-config");
        idle();
        assertEquals("permission", host.diagnosticsForTest().getString("binding"));
        ShadowActivity.IntentForResult bind = shadowOf(activity).getNextStartedActivityForResult();
        assertNotNull(bind);
        assertEquals(AppWidgetManager.ACTION_APPWIDGET_BIND, bind.intent.getAction());

        assertTrue(host.onActivityResult(LumenWidgetHost.REQUEST_BIND, Activity.RESULT_OK, null));
        idle();

        // No configuration activity exists, so the host must attach a real view
        // immediately instead of waiting for a result that can never arrive.
        assertEquals("bound", host.diagnosticsForTest().getString("binding"));
        assertNull(shadowOf(activity).getNextStartedActivityForResult());
        AppWidgetHostView view = host.widgetViewForTest(401);
        assertNotNull(view);
        RemoteViews content = new RemoteViews(activity.getPackageName(), android.R.layout.simple_list_item_1);
        content.setTextViewText(android.R.id.text1, "default layout");
        view.updateAppWidget(content);
        idle();
        TextView label = view.findViewById(android.R.id.text1);
        assertNotNull(label);
        assertEquals("default layout", label.getText().toString());
        assertTrue(host.diagnosticsForTest().isNull("lastError"));

        applyLayout(host, 401, 948, 1048, 12, 34, 300, 150);
        FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) host.wrapperForTest(401).getLayoutParams();
        assertEquals(12, params.leftMargin);
        assertEquals(34, params.topMargin);
        assertEquals(300, params.width);
        assertEquals(150, params.height);
        host.destroy();
    }

    @Test
    public void configurationActivityThatCannotOpenStillBindsAndSurfacesTheCause() throws Exception {
        // The widget is already bound by the permission screen; only the
        // provider's configuration activity is missing from the package.
        widgets.setAllowedToBindAppWidgets(true);
        shadowOf(activity.getApplication()).checkActivities(true);
        LumenWidgetHost host = newHost(false, 402, 948, 1048);

        host.bindWidget(PROVIDER.flattenToString(), 240, 120, "broken-config");
        idle();

        assertEquals("bound", host.diagnosticsForTest().getString("binding"));
        assertNotNull(host.widgetViewForTest(402));
        assertEquals("bound", widgetRow(host.diagnosticsForTest(), 402).getString("binding"));
        assertFalse(host.diagnosticsForTest().isNull("lastError"));
        assertTrue(host.diagnosticsForTest().getString("lastError").toLowerCase().contains("configuration"));

        applyLayout(host, 402, 948, 1048, 6, 8, 240, 120);
        assertEquals(View.VISIBLE, host.wrapperForTest(402).getVisibility());
        host.destroy();
        shadowOf(activity.getApplication()).checkActivities(false);
    }

    @Test
    public void configurationCancelledByACrashingProviderLeavesNoGhostWidget() throws Exception {
        LumenWidgetHost host = newHost(false, 403, 948, 1048);
        host.bindWidget(PROVIDER.flattenToString(), 240, 120, "config-cancel");
        idle();
        assertNotNull(shadowOf(activity).getNextStartedActivityForResult());
        assertTrue(host.onActivityResult(LumenWidgetHost.REQUEST_BIND, Activity.RESULT_OK, null));
        idle();
        assertEquals("configure", host.diagnosticsForTest().getString("binding"));
        assertNotNull(shadowOf(activity).getNextStartedActivityForResult());

        // A provider whose configuration activity crashes never reports OK.
        // Android delivers RESULT_CANCELED; Lumen must not leave a ghost tile.
        assertTrue(host.onActivityResult(LumenWidgetHost.REQUEST_CONFIGURE, Activity.RESULT_CANCELED, null));
        idle();
        assertEquals(0, host.boundWidgetIdsForTest().length);
        assertEquals("unbound", host.diagnosticsForTest().getString("binding"));
        assertNull(host.wrapperForTest(403));
        assertEquals(0, activity.getSharedPreferences("lumen.widgets.v1", Context.MODE_PRIVATE)
                .getStringSet("cover.ids", java.util.Collections.emptySet()).size());
        host.destroy();
    }

    private LumenWidgetHost newHost(boolean main, int allocatedId, int width, int height) {
        WebView web = new WebView(activity);
        web.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY));
        web.layout(0, 0, width, height);
        FrameLayout overlay = new FrameLayout(activity);
        overlay.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY));
        overlay.layout(0, 0, width, height);
        LumenWidgetHost host = new LumenWidgetHost(activity, overlay, web, main);
        ShadowAppWidgetHost shadowHost = shadowOf(host.hostForTest());
        shadowHost.setAppWidgetIdToAllocate(allocatedId);
        idle();
        return host;
    }

    private void bindThroughConsentAndConfiguration(LumenWidgetHost host, int id, String requestId) throws Exception {
        widgets.setAllowedToBindAppWidgets(false);
        host.bindWidget(PROVIDER.flattenToString(), 240, 120, requestId);
        idle();
        assertEquals("permission", host.diagnosticsForTest().getString("binding"));
        ShadowActivity.IntentForResult bind = shadowOf(activity).getNextStartedActivityForResult();
        assertNotNull(bind);
        assertEquals(AppWidgetManager.ACTION_APPWIDGET_BIND, bind.intent.getAction());
        assertEquals(id, bind.intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, -1));

        // Android's own permission screen performs the bind. The host must not
        // attempt a second bind, which can report false for an already-bound
        // id and used to discard the widget the user had just approved.
        widgets.setAllowedToBindAppWidgets(false);
        assertTrue(host.onActivityResult(LumenWidgetHost.REQUEST_BIND, Activity.RESULT_OK, null));
        idle();
        assertEquals("configure", host.diagnosticsForTest().getString("binding"));
        ShadowActivity.IntentForResult configure = shadowOf(activity).getNextStartedActivityForResult();
        assertNotNull(configure);
        assertEquals(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE, configure.intent.getAction());
        assertEquals(CONFIGURE, configure.intent.getComponent());
        assertEquals(id, configure.intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, -1));

        assertTrue(host.onActivityResult(LumenWidgetHost.REQUEST_CONFIGURE, Activity.RESULT_OK, null));
        idle();
        assertEquals("bound", host.diagnosticsForTest().getString("binding"));
        widgets.setAllowedToBindAppWidgets(false);
    }

    @SuppressWarnings("unchecked")
    private void clearBoundWidgetInfos() throws Exception {
        Field field = ShadowAppWidgetManager.class.getDeclaredField("widgetInfos");
        field.setAccessible(true);
        ((Map<Integer, ?>) field.get(widgets)).clear();
    }

    private void applyLayout(LumenWidgetHost host, int id, int viewportWidth, int viewportHeight,
                             int x, int y, int width, int height) {
        String json = "{\"viewportWidth\":" + viewportWidth
                + ",\"viewportHeight\":" + viewportHeight
                + ",\"widgets\":[{\"id\":" + id
                + ",\"x\":" + x + ",\"y\":" + y
                + ",\"width\":" + width + ",\"height\":" + height
                + ",\"radius\":20}]}";
        host.setWidgetLayout(json);
        idle();
    }

    private static JSONObject widgetRow(JSONObject surface, int id) throws Exception {
        JSONArray rows = surface.getJSONArray("widgets");
        for (int index = 0; index < rows.length(); index++) {
            JSONObject row = rows.getJSONObject(index);
            if (row.getInt("id") == id) return row;
        }
        throw new AssertionError("widget " + id + " is not in diagnostics");
    }

    private static JSONObject findSurface(JSONArray surfaces, String surface) throws Exception {
        for (int index = 0; index < surfaces.length(); index++) {
            JSONObject row = surfaces.getJSONObject(index);
            if (surface.equals(row.getString("surface"))) return row;
        }
        return null;
    }

    private static void idle() {
        Shadows.shadowOf(Looper.getMainLooper()).idle();
    }

    private static AppWidgetProviderInfo provider(boolean configurable) {
        AppWidgetProviderInfo info = new AppWidgetProviderInfo();
        info.provider = PROVIDER;
        info.configure = configurable ? CONFIGURE : null;
        info.minWidth = 200;
        info.minHeight = 100;
        info.minResizeWidth = 100;
        info.minResizeHeight = 100;
        return info;
    }
}
