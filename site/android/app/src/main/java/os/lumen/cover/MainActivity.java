package os.lumen.cover;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;

/**
 * Full-screen WebView host for the Lumen OS cover interface.
 *
 * The built UI is bundled in assets/www and served from a private HTTPS origin
 * through shouldInterceptRequest, so localStorage, fonts and getUserMedia all
 * behave like they do on the web without asking the device for a network.
 * Every request outside that origin is refused, so the app can never leak
 * cover data or fall back to a remote copy of the interface.
 *
 * Which surface loads is decided by {@link SurfaceResolver} from the display
 * this window actually occupies, not from its shape. The resolver runs on
 * create, configuration change, resume, new intent, display topology changes
 * and device-state (fold) changes; the WebView and widget host are rebuilt
 * with the matching {@code ?surface=} only when the answer changes.
 */
public class MainActivity extends Activity {
    private static final String HOST = "lumen.local";
    /**
     * The native shell has no network dependency: every script, style, image
     * and font must come from the packaged www assets. The policy also blocks
     * inline script, form submission and framing so a future template mistake
     * cannot turn the bridge into a remote-code path. Inline style attributes
     * remain allowed because the React UI positions widgets with them.
     */
    private static final String CONTENT_SECURITY_POLICY =
            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                    + "img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; "
                    + "connect-src 'none'; object-src 'none'; base-uri 'none'; "
                    + "form-action 'none'; frame-ancestors 'none'";
    static final int CAMERA_REQUEST = 7;
    static final int BLUETOOTH_REQUEST = 8;
    private static final int FILE_CHOOSER_REQUEST = 9;
    static final int WALLPAPER_REQUEST = 10;

    private FrameLayout shell;
    private WebView web;
    private LumenBridge bridge;
    private LumenWidgetHost widgetHost;
    private SurfaceResolver resolver;
    private DisplayManager displayManager;
    private DisplayManager.DisplayListener displayListener;
    private final Handler main = new Handler(Looper.getMainLooper());
    /** Surface this instance loaded. A fold or display move can change it. */
    private String activeSurface;
    private PermissionRequest pendingPermission;
    private ValueCallback<Uri[]> filePathCallback;
    /** Shell lifecycle counters, also exposed through the test seams below. */
    private int shellBuilds;
    private int shellTeardowns;
    private String lastLoadedUrl;
    /**
     * Set while a surface that must not be captured is in front. FLAG_SECURE
     * covers screenshots, screen recording and the Recents thumbnail in one
     * flag; there is no partial variant, which is why it is only raised for
     * the lock screen and told apart by the shell rather than guessed here.
     */
    private boolean privacyGuard;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams attributes = getWindow().getAttributes();
            attributes.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attributes);
        }

        resolver = new SurfaceResolver(this);
        resolver.setForced(getIntent().getStringExtra("lumen.surface"));
        activeSurface = resolver.resolve("create");
        buildShell(activeSurface);
        registerDisplayListeners();
    }

    /**
     * Create the WebView and widget host for a surface. Called once on create
     * and again when the resolver reports that the window moved to the other
     * display; the previous shell is torn down first so two surfaces never
     * share a settings key or a widget host.
     */
    @SuppressLint("SetJavaScriptEnabled")
    private void buildShell(String surface) {
        teardownShell();
        shellBuilds++;
        cancelPendingPermission();
        cancelFileChooser();

        web = new WebView(this);
        bridge = new LumenBridge(this, web);
        web.addJavascriptInterface(bridge, "LumenNative");

        // The native widget layer is a sibling above the WebView. With no
        // visible widget it returns false from touch dispatch, so normal web
        // gestures still reach the page; bound widgets are real Android views.
        shell = new FrameLayout(this);
        shell.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        widgetHost = new LumenWidgetHost(this, shell, web, "main".equals(surface));
        web.addJavascriptInterface(widgetHost, "LumenWidgets");
        web.setBackgroundColor(Color.parseColor("#07070B"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // Defense in depth: the page is loaded from a private HTTPS origin and
        // must never gain file, universal or mixed-content access. Safe Browsing
        // stays on even though external navigation is refused below.
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSaveFormData(false);
        settings.setGeolocationEnabled(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serveAsset(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !isAllowedOrigin(request.getUrl());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                hideSystemUi();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                // WebView does not open a picker by itself. Without this, the
                // wallpaper image and .slbk file inputs silently do nothing.
                String current = view.getUrl();
                if (current == null || !isAllowedOrigin(Uri.parse(current))) {
                    callback.onReceiveValue(null);
                    return false;
                }
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    // The native UI imports one wallpaper or backup at a time.
                    // Do not let a picker hand the page a multi-file grant it
                    // never asked for.
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false);
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (RuntimeException missingPicker) {
                    filePathCallback = null;
                    return false;
                }
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (web == null || isFinishing() || isDestroyed()
                            || !isAllowedOrigin(request.getOrigin())) {
                        request.deny();
                        return;
                    }
                    boolean wantsCamera = false;
                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                            wantsCamera = true;
                        }
                    }
                    if (!wantsCamera) {
                        request.deny();
                        return;
                    }
                    if (pendingPermission != null) {
                        // Only one runtime dialog can be active. A second page
                        // request must not replace the first without an answer.
                        request.deny();
                        return;
                    }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(cameraResources(request.getResources()));
                    } else {
                        pendingPermission = request;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_REQUEST);
                    }
                });
            }
        });

        setContentView(shell);
        hideSystemUi();
        // The native HOME path opens the launcher itself, never the Studio
        // editor. `home=1` makes that intent explicit to the web shell.
        lastLoadedUrl = "https://" + HOST + "/index.html?app=1&native=1&surface=" + surface + "&os=1&home=1";
        web.loadUrl(lastLoadedUrl);
    }

    private void teardownShell() {
        if (web != null) shellTeardowns++;
        cancelPendingPermission();
        cancelFileChooser();
        if (widgetHost != null) {
            widgetHost.destroy();
            widgetHost = null;
        }
        if (bridge != null) {
            bridge.destroy();
            bridge = null;
        }
        if (web != null) {
            if (shell != null) shell.removeAllViews();
            web.destroy();
            web = null;
        }
        shell = null;
    }

    /**
     * Re-resolve the surface. Folding, unfolding, moving the window or a
     * display topology change does not create the activity again because
     * MainActivity owns screenSize/smallestScreenSize config changes, so this
     * runs from every lifecycle hook and platform listener. The shell is
     * rebuilt only when the resolved surface actually differs.
     */
    void applySurface(String trigger) {
        if (resolver == null || isFinishing()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR1 && isDestroyed()) return;
        String next = resolver.resolve(trigger);
        if (web == null || activeSurface == null || !activeSurface.equals(next)) {
            activeSurface = next;
            resolver.recordRecreate();
            buildShell(next);
        } else if (bridge != null) {
            bridge.sendSurfaceDiagnostics();
        }
        hideSystemUi();
    }

    private void registerDisplayListeners() {
        displayManager = (DisplayManager) getSystemService(DISPLAY_SERVICE);
        if (displayManager != null) {
            displayListener = new DisplayManager.DisplayListener() {
                @Override
                public void onDisplayAdded(int displayId) {
                    applySurface("display-added");
                }

                @Override
                public void onDisplayRemoved(int displayId) {
                    applySurface("display-removed");
                }

                @Override
                public void onDisplayChanged(int displayId) {
                    applySurface("display-changed");
                }
            };
            displayManager.registerDisplayListener(displayListener, main);
        }
        // A fold transition on the Flip7 changes which display is active and
        // which display the window occupies, so the display listener above is
        // the fold-change trigger. DeviceStateManager is a @SystemApi and is
        // not available to a third-party launcher, so no raw state is shown.
    }

    private void unregisterDisplayListeners() {
        if (displayManager != null && displayListener != null) {
            displayManager.unregisterDisplayListener(displayListener);
        }
        displayListener = null;
        displayManager = null;
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applySurface("configuration");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (resolver != null) resolver.setForced(intent.getStringExtra("lumen.surface"));
        applySurface("new-intent");
    }

    WebResourceResponse serveAsset(Uri uri) {
        if (!isAllowedOrigin(uri)) {
            return blocked();
        }
        String path = uri.getPath();
        if (path == null || path.equals("/")) {
            path = "/index.html";
        }
        String decoded;
        try {
            // Uri.getPath() is normally decoded already, but decode once more so
            // a double-encoded separator cannot reach AssetManager. Reject both
            // slash styles and NUL rather than relying on one substring check.
            decoded = Uri.decode(path);
        } catch (RuntimeException malformed) {
            return blocked();
        }
        if (decoded.indexOf('\0') >= 0 || decoded.indexOf('\\') >= 0 || decoded.contains("..")) {
            return blocked();
        }
        String assetPath = "www" + (decoded.startsWith("/") ? decoded : "/" + decoded);
        try {
            InputStream stream = getAssets().open(assetPath);
            return new WebResourceResponse(mimeFor(assetPath), null, 200, "OK",
                    headersForAsset(assetPath), stream);
        } catch (IOException missing) {
            HashMap<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse("text/plain", null, 404, "Not Found", headers,
                    new ByteArrayInputStream(new byte[0]));
        }
    }

    /** The origin is exact: no other scheme, host or port may reach the bridge. */
    static boolean isAllowedOrigin(Uri uri) {
        if (uri == null) return false;
        int port = uri.getPort();
        return "https".equals(uri.getScheme())
                && HOST.equals(uri.getHost())
                && (port == -1 || port == 443);
    }

    /** Only VIDEO_CAPTURE is grantable; audio capture must stay denied. */
    static String[] cameraResources(String[] requested) {
        if (requested == null) return new String[0];
        int camera = 0;
        for (String resource : requested) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) camera++;
        }
        if (camera == 0) return new String[0];
        String[] grant = new String[camera];
        int at = 0;
        for (String resource : requested) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) grant[at++] = resource;
        }
        return grant;
    }

    static HashMap<String, String> headersForAsset(String assetPath) {
        HashMap<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        headers.put("X-Content-Type-Options", "nosniff");
        headers.put("Referrer-Policy", "no-referrer");
        headers.put("X-Frame-Options", "DENY");
        if ("text/html".equals(mimeFor(assetPath))) {
            headers.put("Content-Security-Policy", CONTENT_SECURITY_POLICY);
        }
        return headers;
    }

    private void cancelPendingPermission() {
        if (pendingPermission != null) {
            pendingPermission.deny();
            pendingPermission = null;
        }
    }

    private void cancelFileChooser() {
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
        }
    }

    private static WebResourceResponse blocked() {
        HashMap<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", null, 403, "Forbidden", headers,
                new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeFor(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".woff")) return "font/woff";
        if (path.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (widgetHost != null && widgetHost.onActivityResult(requestCode, resultCode, data)) return;
        if (requestCode != FILE_CHOOSER_REQUEST || filePathCallback == null) return;
        Uri result = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                result = data.getClipData().getItemAt(0).getUri();
            } else if (data.getData() != null) {
                result = data.getData();
            }
        }
        filePathCallback.onReceiveValue(result == null ? null : new Uri[]{result});
        filePathCallback = null;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == BLUETOOTH_REQUEST) {
            if (bridge != null) bridge.refreshAll();
            return;
        }
        if (code == CAMERA_REQUEST) {
            if (bridge != null) bridge.refreshAll();
            // The runtime camera grant only completes getUserMedia if the
            // pending WebChromeClient request is answered too. Grant just the
            // camera resource; a request that also asked for a microphone
            // must not inherit that permission.
            if (pendingPermission != null) {
                if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
                    String[] grant = cameraResources(pendingPermission.getResources());
                    if (grant.length > 0) pendingPermission.grant(grant);
                    else pendingPermission.deny();
                } else {
                    pendingPermission.deny();
                }
                pendingPermission = null;
            }
            return;
        }
        if (code == WALLPAPER_REQUEST) {
            boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            if (web != null) {
                web.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('lumen:wallpaper-permission',{detail:{granted:"
                                + granted + "}}));", null);
            }
            return;
        }
    }

    /**
     * Volume keys belong to the launcher while it is in front: change the real
     * media stream through AudioManager, then ask the web shell to show its own
     * volume/quick surface. Returning true prevents any fallback Settings screen.
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (event.getAction() == KeyEvent.ACTION_DOWN
                && (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN)) {
            int direction = code == KeyEvent.KEYCODE_VOLUME_UP ? 1 : -1;
            if (bridge != null && bridge.adjustVolume(direction)) {
                if (web != null) {
                    web.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('lumen:hardware-volume',{detail:{direction:"
                                    + direction + "}}));", null);
                }
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript(
                "(function(){var lock=document.querySelector('.lock-screen');"
                        + "if(lock){return 'exit'}"
                        + "window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));"
                        + "return 'handled'})()",
                value -> {
                    if (value != null && value.contains("exit")) {
                        finish();
                    }
                });
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUi();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (bridge != null) bridge.refreshAll();
        if (widgetHost != null) widgetHost.refreshWidgets();
        // Display moves do not always produce a configuration change on
        // Samsung's cover; re-check after the window is interactive.
        applySurface("resume");
        // A window can come back from a different focus stack; re-assert the
        // flag rather than trusting it survived.
        applyPrivacyFlag();
    }

    @Override
    protected void onDestroy() {
        unregisterDisplayListeners();
        teardownShell();
        resolver = null;
        super.onDestroy();
    }

    /* ------------------------------------------------------------------ */
    /*  Test seams: observable shell identity and deterministic resolution */
    /* ------------------------------------------------------------------ */

    void setPrivacyMode(boolean on) {
        privacyGuard = on;
        applyPrivacyFlag();
    }

    private void applyPrivacyFlag() {
        if (privacyGuard) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
    }

    boolean privacyModeForTest() {
        return privacyGuard;
    }

    boolean secureFlagForTest() {
        return (getWindow().getAttributes().flags & WindowManager.LayoutParams.FLAG_SECURE) != 0;
    }

    void setResolverForTest(SurfaceResolver replacement) {
        this.resolver = replacement;
    }

    SurfaceResolver resolverForTest() {
        return resolver;
    }

    WebView webViewForTest() {
        return web;
    }

    LumenWidgetHost widgetHostForTest() {
        return widgetHost;
    }

    int shellBuildsForTest() {
        return shellBuilds;
    }

    int shellTeardownsForTest() {
        return shellTeardowns;
    }

    String lastLoadedUrlForTest() {
        return lastLoadedUrl;
    }

    DisplayManager.DisplayListener displayListenerForTest() {
        return displayListener;
    }

    /** Diagnostics payload for LumenBridge; null-safe before create. */
    String surfaceDiagnosticsJson() {
        if (resolver == null) {
            JSONObject unavailable = new JSONObject();
            try {
                unavailable.put("available", false);
                unavailable.put("error", "The surface resolver has not run yet.");
            } catch (JSONException ignored) {
                return "{}";
            }
            return unavailable.toString();
        }
        return resolver.diagnostics().toString();
    }
}
