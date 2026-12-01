package os.lumen.cover;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.StatusBarManager;
import android.app.WallpaperManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.StatusBarNotification;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The real device boundary for the native cover launcher.
 *
 * Every method here is backed by an Android API. The web layer receives only
 * live apps, live notification entries, live media metadata and live device
 * state; it has no seeded fallback on the Android path.
 */
public final class LumenBridge {
    private final Activity activity;
    /** True once Android has been asked for the legacy wallpaper permission this session. */
    private boolean wallpaperPermissionAsked;
    private final WebView web;
    private final PackageManager pm;
    private final NotificationManager notificationManager;
    private final AudioManager audioManager;
    private final CameraManager cameraManager;
    private final ConnectivityManager connectivityManager;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, String> iconCache = new HashMap<>();
    private final BroadcastReceiver receiver;
    private MediaSessionManager mediaManager;
    private MediaController mediaController;
    private final List<MediaController> mediaControllers = new ArrayList<>();
    private String selectedPackage;
    private MediaSessionManager.OnActiveSessionsChangedListener sessionsListener;
    private String torchCameraId;
    private boolean torchOn;
    private boolean destroyed;

    private final CameraManager.TorchCallback torchCallback = new CameraManager.TorchCallback() {
        @Override
        public void onTorchModeChanged(String cameraId, boolean enabled) {
            if (cameraId != null && cameraId.equals(torchCameraId)) {
                torchOn = enabled;
                sendStatus();
            }
        }

        @Override
        public void onTorchModeUnavailable(String cameraId) {
            if (cameraId != null && cameraId.equals(torchCameraId)) {
                torchOn = false;
                sendStatus();
            }
        }
    };

    private final MediaController.Callback mediaCallback = new MediaController.Callback() {
        @Override
        public void onMetadataChanged(MediaMetadata metadata) {
            sendMedia();
        }

        @Override
        public void onPlaybackStateChanged(PlaybackState state) {
            sendMedia();
        }

        @Override
        public void onSessionDestroyed() {
            refreshMedia();
        }
    };

    public LumenBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        this.pm = activity.getPackageManager();
        this.notificationManager = (NotificationManager) activity.getSystemService(Context.NOTIFICATION_SERVICE);
        this.audioManager = (AudioManager) activity.getSystemService(Context.AUDIO_SERVICE);
        this.cameraManager = (CameraManager) activity.getSystemService(Context.CAMERA_SERVICE);
        this.connectivityManager = (ConnectivityManager) activity.getSystemService(Context.CONNECTIVITY_SERVICE);

        LumenNotificationService.setBridge(this);
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                sendStatus();
                String action = intent.getAction();
                if (NotificationManager.ACTION_INTERRUPTION_FILTER_CHANGED.equals(action)
                        || NotificationManager.ACTION_NOTIFICATION_POLICY_ACCESS_GRANTED_CHANGED.equals(action)) {
                    refreshMedia();
                    refreshNotifications();
                }
            }
        };
        registerReceivers();
        registerConnectivity();
        registerTorch();
        registerMedia();
    }

    private void registerTorch() {
        if (cameraManager == null) return;
        try {
            for (String id : cameraManager.getCameraIdList()) {
                CameraCharacteristics characteristics = cameraManager.getCameraCharacteristics(id);
                Boolean flash = characteristics.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (flash == null || !flash) continue;
                Integer facing = characteristics.get(CameraCharacteristics.LENS_FACING);
                if (torchCameraId == null || (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK)) {
                    torchCameraId = id;
                }
            }
            if (torchCameraId != null) cameraManager.registerTorchCallback(torchCallback, main);
        } catch (CameraAccessException | RuntimeException unavailable) {
            torchCameraId = null;
        }
    }

    private void registerReceivers() {
        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_BATTERY_CHANGED);
        filter.addAction(Intent.ACTION_POWER_CONNECTED);
        filter.addAction(Intent.ACTION_POWER_DISCONNECTED);
        filter.addAction(Intent.ACTION_AIRPLANE_MODE_CHANGED);
        filter.addAction(Intent.ACTION_TIME_TICK);
        filter.addAction(Intent.ACTION_TIME_CHANGED);
        filter.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        filter.addAction(ConnectivityManager.CONNECTIVITY_ACTION);
        filter.addAction(BluetoothAdapter.ACTION_STATE_CHANGED);
        filter.addAction(NotificationManager.ACTION_INTERRUPTION_FILTER_CHANGED);
        filter.addAction(NotificationManager.ACTION_NOTIFICATION_POLICY_ACCESS_GRANTED_CHANGED);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            activity.registerReceiver(receiver, filter);
        }
    }

    private void registerConnectivity() {
        if (connectivityManager == null) return;
        try {
            connectivityManager.registerDefaultNetworkCallback(new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    sendStatus();
                }

                @Override
                public void onLost(Network network) {
                    sendStatus();
                }

                @Override
                public void onCapabilitiesChanged(Network network, NetworkCapabilities capabilities) {
                    sendStatus();
                }
            });
        } catch (RuntimeException ignored) {
            // The broadcast receiver above still covers connectivity changes.
        }
    }

    private void registerMedia() {
        mediaManager = (MediaSessionManager) activity.getSystemService(Context.MEDIA_SESSION_SERVICE);
        if (mediaManager == null) return;
        try {
            sessionsListener = controllers -> updateMediaController();
            mediaManager.addOnActiveSessionsChangedListener(
                    sessionsListener, new ComponentName(activity, LumenNotificationService.class));
            updateMediaController();
        } catch (SecurityException ignored) {
            sendMedia();
        }
    }

    private void refreshMedia() {
        updateMediaController();
    }

    private void updateMediaController() {
        if (mediaManager == null) {
            sendMedia();
            return;
        }
        try {
            List<MediaController> sessions = mediaManager.getActiveSessions(
                    new ComponentName(activity, LumenNotificationService.class));
            // Keep a callback on every session so the source list and the
            // selected session both update without reopening the shade.
            for (MediaController existing : mediaControllers) {
                if (!containsController(sessions, existing.getPackageName())) {
                    existing.unregisterCallback(mediaCallback);
                }
            }
            for (MediaController next : sessions) {
                if (!containsController(mediaControllers, next.getPackageName())) {
                    next.registerCallback(mediaCallback, main);
                }
            }
            mediaControllers.clear();
            mediaControllers.addAll(sessions);
            MediaController selected = selectedPackage == null
                    ? null
                    : controllerFor(selectedPackage);
            if (selected == null && !mediaControllers.isEmpty()) {
                selected = mediaControllers.get(0);
                selectedPackage = selected.getPackageName();
            }
            mediaController = selected;
            sendMedia();
        } catch (SecurityException ignored) {
            mediaControllers.clear();
            mediaController = null;
            sendMedia();
        }
    }

    private static boolean containsController(List<MediaController> controllers, String packageName) {
        if (packageName == null) return false;
        for (MediaController controller : controllers) {
            if (packageName.equals(controller.getPackageName())) return true;
        }
        return false;
    }

    private MediaController controllerFor(String packageName) {
        if (packageName == null) return null;
        for (MediaController controller : mediaControllers) {
            if (packageName.equals(controller.getPackageName())) return controller;
        }
        return null;
    }

    /** Select which real MediaSession the transport controls target. */
    @JavascriptInterface
    public boolean selectMediaSession(String packageName) {
        MediaController next = controllerFor(packageName);
        if (next == null) return false;
        selectedPackage = packageName;
        mediaController = next;
        sendMedia();
        return true;
    }

    @JavascriptInterface
    public String getApps() {
        return appsJson().toString();
    }

    @JavascriptInterface
    public String getStatus() {
        return statusJson().toString();
    }

    @JavascriptInterface
    public String getNotifications() {
        return notificationsJson().toString();
    }

    @JavascriptInterface
    public String getMedia() {
        return mediaJson().toString();
    }

    /**
     * Which display this window is on, which signal decided the surface and
     * the fold/device state behind it. Produced by SurfaceResolver from
     * platform display APIs; the browser build has no such bridge and says so.
     */
    @JavascriptInterface
    public String getSurfaceDiagnostics() {
        if (activity instanceof MainActivity) {
            return ((MainActivity) activity).surfaceDiagnosticsJson();
        }
        return surfaceDiagnosticsUnavailable("This activity has no display resolver.");
    }

    private static String surfaceDiagnosticsUnavailable(String reason) {
        try {
            JSONObject out = new JSONObject();
            out.put("available", false);
            out.put("error", reason);
            return out.toString();
        } catch (JSONException ignored) {
            return "{\"available\":false}";
        }
    }

    /** Push a fresh diagnostic snapshot whenever the resolver re-evaluates. */
    void sendSurfaceDiagnostics() {
        if (destroyed) return;
        if (!(activity instanceof MainActivity)) return;
        try {
            send("surface", new JSONObject(((MainActivity) activity).surfaceDiagnosticsJson()));
        } catch (JSONException ignored) {
            // A failed parse must not stop the launcher from re-resolving.
        }
    }

    /**
     * Android 13+ no longer lets third-party apps read the real wallpaper:
     * getDrawable()/getWallpaperFile() return the default or throw. The cover
     * reports that honestly and the web layer offers the no-permission image
     * picker. Android 12 and older still use WallpaperManager here.
     */
    @JavascriptInterface
    public String getWallpaper() {
        JSONObject out = new JSONObject();
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                out.put("available", false);
                out.put("reason", "android_restricted");
                out.put("detail", "Android 13+ blocks apps from reading the current wallpaper image.");
                return out.toString();
            }
            // Up to Android 12 getDrawable() requires READ_EXTERNAL_STORAGE. Ask
            // once, then read the wallpaper as soon as Android grants it.
            if (activity.checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                if (!wallpaperPermissionAsked) {
                    wallpaperPermissionAsked = true;
                    activity.requestPermissions(
                            new String[]{Manifest.permission.READ_EXTERNAL_STORAGE},
                            MainActivity.WALLPAPER_REQUEST);
                    out.put("available", false);
                    out.put("reason", "permission_requested");
                    out.put("detail", "Android is asking for photo access. Allow it and Lumen will apply the wallpaper.");
                } else {
                    out.put("available", false);
                    out.put("reason", "permission_required");
                    out.put("detail", "Allow Photos and media access for Lumen in Android app settings, then tap Use current wallpaper again.");
                }
                return out.toString();
            }
            WallpaperManager manager = WallpaperManager.getInstance(activity);
            if (manager == null || !manager.isWallpaperSupported()) {
                out.put("available", false);
                out.put("reason", "unsupported");
                out.put("detail", "This device does not expose a system wallpaper to apps.");
                return out.toString();
            }
            Drawable drawable = manager.getDrawable();
            Bitmap source = drawableToBitmap(drawable);
            if (source == null) {
                out.put("available", false);
                out.put("reason", "unavailable");
                out.put("detail", "Android returned no wallpaper image.");
                return out.toString();
            }
            Bitmap target = centreCrop(source, 1080, 1200);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            target.compress(Bitmap.CompressFormat.JPEG, 86, bytes);
            if (target != source) target.recycle();
            out.put("available", true);
            out.put("data", "data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP));
            out.put("width", 1080);
            out.put("height", 1200);
            out.put("reason", "read_from_wallpaper_manager");
        } catch (SecurityException denied) {
            try {
                out.put("available", false);
                out.put("reason", "permission_required");
                out.put("detail", "Android denied wallpaper access. Choose the image with the picker instead.");
            } catch (JSONException ignored) {
                // Out only contains primitive values.
            }
        } catch (Exception failed) {
            try {
                out.put("available", false);
                out.put("reason", "failed");
                out.put("detail", "The wallpaper could not be read from Android.");
            } catch (JSONException ignored) {
                // Out only contains primitive values.
            }
        }
        return out.toString();
    }

    private static Bitmap drawableToBitmap(Drawable drawable) {
        if (drawable == null) return null;
        if (drawable instanceof BitmapDrawable) {
            Bitmap bitmap = ((BitmapDrawable) drawable).getBitmap();
            if (bitmap != null && bitmap.getWidth() > 0 && bitmap.getHeight() > 0
                    && bitmap.getWidth() <= 8192 && bitmap.getHeight() <= 8192) return bitmap;
        }
        int intrinsicWidth = drawable.getIntrinsicWidth();
        int intrinsicHeight = drawable.getIntrinsicHeight();
        // A system drawable can advertise an arbitrary intrinsic size. Refuse
        // an allocation that could exhaust the WebView process instead of
        // letting a bad wallpaper turn into an OOM.
        if (intrinsicWidth <= 0 || intrinsicHeight <= 0
                || intrinsicWidth > 8192 || intrinsicHeight > 8192) return null;
        int width = intrinsicWidth;
        int height = intrinsicHeight;
        Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
        drawable.draw(canvas);
        return bitmap;
    }

    private static Bitmap centreCrop(Bitmap source, int width, int height) {
        float scale = Math.max(width / (float) source.getWidth(), height / (float) source.getHeight());
        int scaledWidth = Math.max(width, Math.round(source.getWidth() * scale));
        int scaledHeight = Math.max(height, Math.round(source.getHeight() * scale));
        Bitmap scaled = Bitmap.createScaledBitmap(source, scaledWidth, scaledHeight, true);
        int left = Math.max(0, (scaledWidth - width) / 2);
        int top = Math.max(0, (scaledHeight - height) / 2);
        Bitmap cropped = Bitmap.createBitmap(scaled, left, top, width, height);
        if (cropped != scaled) scaled.recycle();
        return cropped;
    }

    @JavascriptInterface
    public boolean launchApp(String packageName) {
        if (packageName == null || packageName.isEmpty() || packageName.length() > 255) return false;
        Intent launch = pm.getLaunchIntentForPackage(packageName);
        if (launch == null) return false;
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        try {
            activity.startActivity(launch);
            return true;
        } catch (RuntimeException denied) {
            return false;
        }
    }

    @JavascriptInterface
    public boolean openSettings(String panel) {
        if ("notifications".equals(panel)) return openNotificationListenerSettings();
        if ("app".equals(panel)) return openAppDetails();
        // Android 10+ exposes compact system panels. They let the user flip a
        // radio without leaving Lumen for the whole Settings app.
        if ("wifi".equals(panel) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return openCompactPanel(Settings.Panel.ACTION_INTERNET_CONNECTIVITY);
        }
        if ("sound".equals(panel) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return openCompactPanel(Settings.Panel.ACTION_VOLUME);
        }
        String action;
        if ("wifi".equals(panel)) action = Settings.ACTION_WIFI_SETTINGS;
        else if ("bluetooth".equals(panel)) action = Settings.ACTION_BLUETOOTH_SETTINGS;
        else if ("display".equals(panel)) action = Settings.ACTION_DISPLAY_SETTINGS;
        else if ("dnd".equals(panel)) action = Settings.ACTION_ZEN_MODE_PRIORITY_SETTINGS;
        else if ("sound".equals(panel)) action = Settings.ACTION_SOUND_SETTINGS;
        else if ("airplane".equals(panel)) action = Settings.ACTION_AIRPLANE_MODE_SETTINGS;
        else if ("battery".equals(panel)) action = Settings.ACTION_BATTERY_SAVER_SETTINGS;
        // Coexistence with another launcher (for example Smart Launcher): open
        // Android's Home-app chooser instead of trying to absorb its private data.
        else if ("home".equals(panel)) action = Settings.ACTION_HOME_SETTINGS;
        else action = Settings.ACTION_SETTINGS;
        try {
            activity.startActivity(new Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (RuntimeException missing) {
            return false;
        }
    }

    private boolean openCompactPanel(String panelAction) {
        try {
            activity.startActivity(new Intent(panelAction).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (RuntimeException unavailable) {
            return false;
        }
    }

    private boolean openNotificationListenerSettings() {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
                intent.putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                        new ComponentName(activity, LumenNotificationService.class).flattenToString());
            } else {
                intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            }
            activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (RuntimeException missing) {
            return false;
        }
    }

    private boolean openAppDetails() {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", activity.getPackageName(), null));
            activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (RuntimeException missing) {
            return false;
        }
    }

    @JavascriptInterface
    public void requestNotificationAccess() {
        openSettings("notifications");
    }

    @JavascriptInterface
    public void requestBluetoothAccess() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                && activity.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            activity.requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, MainActivity.BLUETOOTH_REQUEST);
        }
    }

    @JavascriptInterface
    public void requestDndAccess() {
        try {
            activity.startActivity(new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException missing) {
            // The Settings app is absent or restricted; the status stays honest.
        }
    }

    @JavascriptInterface
    public void requestWriteSettings() {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS,
                    Uri.parse("package:" + activity.getPackageName()));
            activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException missing) {
            // Some OEMs hide this screen; the action remains disabled and explained.
        }
    }

    @JavascriptInterface
    public void requestCameraAccess() {
        if (activity.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            activity.requestPermissions(new String[]{Manifest.permission.CAMERA}, MainActivity.CAMERA_REQUEST);
        }
    }

    /** Notification policy access is the only public way a launcher can change DND. */
    @JavascriptInterface
    public boolean setDnd(boolean on) {
        if (notificationManager == null || !notificationManager.isNotificationPolicyAccessGranted()) {
            sendStatus();
            return false;
        }
        try {
            notificationManager.setInterruptionFilter(on
                    ? NotificationManager.INTERRUPTION_FILTER_PRIORITY
                    : NotificationManager.INTERRUPTION_FILTER_ALL);
        } catch (SecurityException denied) {
            sendStatus();
            return false;
        }
        main.postDelayed(this::sendStatus, 120);
        Boolean actual = isDnd();
        return actual != null && actual == on;
    }

    /** Torch is a camera API, not a Settings shortcut. */
    @JavascriptInterface
    public boolean setFlashlight(boolean on) {
        if (torchCameraId == null || cameraManager == null) {
            sendStatus();
            return false;
        }
        if (activity.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            sendStatus();
            return false;
        }
        try {
            cameraManager.setTorchMode(torchCameraId, on);
        } catch (CameraAccessException | SecurityException | IllegalArgumentException unavailable) {
            sendStatus();
            return false;
        }
        // The TorchCallback is authoritative and sends the re-read state.
        main.postDelayed(this::sendStatus, 120);
        return true;
    }

    @JavascriptInterface
    public boolean setBrightness(int percent) {
        if (!Settings.System.canWrite(activity)) {
            sendStatus();
            return false;
        }
        int bounded = Math.max(1, Math.min(100, percent));
        try {
            Settings.System.putInt(activity.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS_MODE, 0);
            Settings.System.putInt(activity.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS,
                    Math.round(bounded * 255f / 100f));
        } catch (SecurityException denied) {
            sendStatus();
            return false;
        }
        main.postDelayed(this::sendStatus, 120);
        return true;
    }

    @JavascriptInterface
    public boolean setVolume(int percent) {
        if (audioManager == null) return false;
        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        if (max <= 0) return false;
        int bounded = Math.max(0, Math.min(100, percent));
        try {
            audioManager.setStreamVolume(AudioManager.STREAM_MUSIC,
                    Math.round(bounded * max / 100f), 0);
        } catch (SecurityException denied) {
            return false;
        }
        sendStatus();
        return true;
    }

    @JavascriptInterface
    public boolean adjustVolume(int direction) {
        if (audioManager == null || direction == 0) return false;
        try {
            audioManager.adjustStreamVolume(AudioManager.STREAM_MUSIC,
                    direction > 0 ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER, 0);
        } catch (SecurityException denied) {
            return false;
        }
        sendStatus();
        return true;
    }

    @JavascriptInterface
    public boolean setRotationLock(boolean locked) {
        if (!Settings.System.canWrite(activity)) {
            sendStatus();
            return false;
        }
        try {
            Settings.System.putInt(activity.getContentResolver(), Settings.System.ACCELEROMETER_ROTATION,
                    locked ? 0 : 1);
        } catch (SecurityException denied) {
            sendStatus();
            return false;
        }
        main.postDelayed(this::sendStatus, 120);
        return true;
    }

    @JavascriptInterface
    public boolean dismissNotification(String key) {
        boolean dismissed = LumenNotificationService.dismiss(key);
        refreshNotifications();
        return dismissed;
    }

    @JavascriptInterface
    public boolean clearNotifications() {
        boolean cleared = LumenNotificationService.clear();
        refreshNotifications();
        return cleared;
    }

    /**
     * The web shell owns the lock state, so it decides when the window must not
     * be captured. Native only applies the flag; a page can turn it on or off
     * but cannot make the lock screen appear capturable, because the shell
     * re-asserts it on every lock change and on resume.
     */
    @JavascriptInterface
    public void setPrivacyMode(boolean on) {
        Activity host = activity;
        if (host instanceof MainActivity) {
            ((MainActivity) host).setPrivacyMode(on);
        }
    }

    @JavascriptInterface
    public boolean mediaAction(String action, long positionMs, String packageName) {
        MediaController target = packageName == null ? mediaController : controllerFor(packageName);
        if (target == null) target = mediaController;
        if (target == null) return false;
        try {
            PlaybackState state = target.getPlaybackState();
            MediaController.TransportControls controls = target.getTransportControls();
            long actions = state == null ? 0 : state.getActions();
            boolean isPlaying = state != null && state.getState() == PlaybackState.STATE_PLAYING;
            if ("play".equals(action)) {
                if ((actions & PlaybackState.ACTION_PLAY) == 0) return false;
                controls.play();
            } else if ("pause".equals(action)) {
                if ((actions & PlaybackState.ACTION_PAUSE) == 0) return false;
                controls.pause();
            } else if ("toggle".equals(action)) {
                long needed = isPlaying ? PlaybackState.ACTION_PAUSE : PlaybackState.ACTION_PLAY;
                if ((actions & needed) == 0) return false;
                if (isPlaying) controls.pause();
                else controls.play();
            } else if ("next".equals(action)) {
                if ((actions & PlaybackState.ACTION_SKIP_TO_NEXT) == 0) return false;
                controls.skipToNext();
            } else if ("prev".equals(action)) {
                if ((actions & PlaybackState.ACTION_SKIP_TO_PREVIOUS) == 0) return false;
                controls.skipToPrevious();
            } else if ("seek".equals(action)) {
                if ((actions & PlaybackState.ACTION_SEEK_TO) == 0) return false;
                // A media position is a non-negative offset. Bound a hostile or
                // stale bridge value before handing it to another app's player.
                controls.seekTo(Math.max(0, Math.min(positionMs, 24L * 60 * 60 * 1000)));
            } else {
                return false;
            }
            // Ask Android for the post-command session snapshot so the cover
            // never displays an optimistic play/next state.
            main.postDelayed(this::sendMedia, 150);
            return true;
        } catch (RuntimeException denied) {
            return false;
        }
    }

    public void refreshAll() {
        sendStatus();
        send("apps", appsJson());
        refreshNotifications();
        updateMediaController();
    }

    public void refreshNotifications() {
        send("notifications", notificationsJson());
    }

    private JSONArray appsJson() {
        JSONArray out = new JSONArray();
        Intent intent = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<android.content.pm.ResolveInfo> resolved = pm.queryIntentActivities(intent, 0);
        Map<String, android.content.pm.ResolveInfo> unique = new HashMap<>();
        for (android.content.pm.ResolveInfo info : resolved) {
            if (info.activityInfo == null || info.activityInfo.applicationInfo == null) continue;
            String pkg = info.activityInfo.applicationInfo.packageName;
            if (activity.getPackageName().equals(pkg)) continue;
            unique.putIfAbsent(pkg, info);
        }
        List<android.content.pm.ResolveInfo> apps = new ArrayList<>(unique.values());
        apps.sort(Comparator.comparing(info -> info.loadLabel(pm).toString().toLowerCase()));
        for (android.content.pm.ResolveInfo info : apps) {
            ApplicationInfo appInfo = info.activityInfo.applicationInfo;
            JSONObject row = new JSONObject();
            try {
                row.put("packageName", appInfo.packageName);
                row.put("label", info.loadLabel(pm).toString());
                row.put("icon", iconForPackage(appInfo.packageName));
                row.put("launchable", pm.getLaunchIntentForPackage(appInfo.packageName) != null);
                out.put(row);
            } catch (JSONException ignored) {
                // Skip a malformed package row rather than fabricate one.
            }
        }
        return out;
    }

    private JSONObject statusJson() {
        JSONObject out = new JSONObject();
        try {
            Integer level = batteryLevel();
            Boolean charging = isCharging();
            Boolean wifi = isWifiConnected();
            Boolean dnd = isDnd();
            Integer brightness = systemBrightness();
            Integer volume = mediaVolume();
            Boolean rotationLocked = rotationLocked();
            boolean cameraPermission = activity.checkSelfPermission(Manifest.permission.CAMERA)
                    == PackageManager.PERMISSION_GRANTED;
            Object bt = bluetoothState();
            out.put("battery", level == null ? JSONObject.NULL : level);
            out.put("charging", charging == null ? JSONObject.NULL : charging);
            out.put("wifi", wifi == null ? JSONObject.NULL : wifi);
            out.put("bluetooth", bt == null ? JSONObject.NULL : bt);
            out.put("bluetoothPermission", hasBluetoothPermission());
            out.put("dnd", dnd == null ? JSONObject.NULL : dnd);
            out.put("dndAccess", notificationManager != null
                    && notificationManager.isNotificationPolicyAccessGranted());
            out.put("writeSettings", Settings.System.canWrite(activity));
            out.put("rotationLocked", rotationLocked == null ? JSONObject.NULL : rotationLocked);
            out.put("airplane", isAirplane());
            out.put("brightness", brightness == null ? JSONObject.NULL : brightness);
            out.put("volume", volume == null ? JSONObject.NULL : volume);
            out.put("flashlight", torchOn);
            out.put("flashlightAvailable", torchCameraId != null);
            out.put("cameraPermission", cameraPermission);
            out.put("now", System.currentTimeMillis());
            out.put("timeZone", java.util.TimeZone.getDefault().getID());
            out.put("notificationAccess", hasNotificationAccess());
            out.put("listenerConnected", LumenNotificationService.isConnected());
            out.put("mediaAccess", hasNotificationAccess());
            out.put("deviceName", Build.MANUFACTURER + " " + Build.MODEL);
            out.put("androidVersion", Build.VERSION.RELEASE);
        } catch (JSONException ignored) {
            // All keys are primitive and cannot fail in practice.
        }
        return out;
    }

    private JSONArray notificationsJson() {
        JSONArray out = new JSONArray();
        if (!hasNotificationAccess()) return out;
        StatusBarNotification[] active = LumenNotificationService.active();
        if (active == null) return out;
        for (StatusBarNotification sbn : active) {
            if (sbn == null) continue;
            Notification n = sbn.getNotification();
            if (n == null) continue;
            Bundle extras = n.extras;
            String title = text(extras.getCharSequence(Notification.EXTRA_TITLE), 300);
            String body = text(extras.getCharSequence(Notification.EXTRA_TEXT), 1200);
            if (title.isEmpty() && body.isEmpty()) continue;
            if (title.isEmpty()) title = text(n.tickerText);
            if (title.isEmpty()) title = appLabel(sbn.getPackageName());
            JSONObject row = new JSONObject();
            try {
                row.put("key", sbn.getKey());
                row.put("packageName", sbn.getPackageName());
                row.put("appLabel", appLabel(sbn.getPackageName()));
                row.put("title", title);
                row.put("body", body);
                row.put("at", sbn.getPostTime());
                row.put("icon", notificationIcon(sbn));
                out.put(row);
            } catch (JSONException ignored) {
                // Skip malformed notification rows.
            }
        }
        return out;
    }

    private JSONObject mediaJson() {
        JSONObject out = new JSONObject();
        boolean access = hasNotificationAccess();
        try {
            out.put("access", access);
            out.put("available", false);
            out.put("outputs", audioOutputsJson());
            JSONArray sessions = new JSONArray();
            for (MediaController controller : mediaControllers) {
                JSONObject row = mediaSessionJson(controller);
                if (row != null) sessions.put(row);
            }
            out.put("sessions", sessions);
            if (!access || mediaController == null) return out;
            JSONObject selected = mediaSessionJson(mediaController);
            if (selected == null) return out;
            JSONArray names = selected.names();
            if (names != null) {
                for (int index = 0; index < names.length(); index++) {
                    String key = names.getString(index);
                    out.put(key, selected.get(key));
                }
            }
            out.put("available", true);
        } catch (JSONException ignored) {
            // All values above are supported JSON primitives.
        }
        return out;
    }

    /** One real MediaSession row. Artwork is only attached to the selected
     *  session so multiple sources cannot bloat every bridge event. */
    private JSONObject mediaSessionJson(MediaController controller) {
        try {
            MediaMetadata metadata = controller.getMetadata();
            PlaybackState state = controller.getPlaybackState();
            if (metadata == null && state == null) return null;
            JSONObject row = new JSONObject();
            row.put("packageName", controller.getPackageName());
            row.put("appLabel", appLabel(controller.getPackageName()));
            row.put("title", metadata == null ? "" : text(metadata.getText(MediaMetadata.METADATA_KEY_TITLE)));
            row.put("artist", metadata == null ? "" : text(metadata.getText(MediaMetadata.METADATA_KEY_ARTIST)));
            row.put("album", metadata == null ? "" : text(metadata.getText(MediaMetadata.METADATA_KEY_ALBUM)));
            row.put("playing", state != null && state.getState() == PlaybackState.STATE_PLAYING);
            row.put("position", state == null ? 0 : Math.max(0, state.getPosition()));
            row.put("duration", metadata == null ? 0 : metadata.getLong(MediaMetadata.METADATA_KEY_DURATION));
            row.put("canPlay", state != null
                    && (state.getActions() & (PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE)) != 0);
            row.put("canNext", state != null && (state.getActions() & PlaybackState.ACTION_SKIP_TO_NEXT) != 0);
            row.put("canPrev", state != null && (state.getActions() & PlaybackState.ACTION_SKIP_TO_PREVIOUS) != 0);
            row.put("canSeek", state != null && (state.getActions() & PlaybackState.ACTION_SEEK_TO) != 0);
            String art = null;
            if (controller == mediaController && metadata != null) {
                Bitmap bitmap = metadata.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                if (bitmap == null) bitmap = metadata.getBitmap(MediaMetadata.METADATA_KEY_ART);
                if (bitmap == null) bitmap = metadata.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON);
                if (bitmap != null) art = bitmapData(bitmap);
            }
            row.put("art", art == null ? JSONObject.NULL : art);
            return row;
        } catch (JSONException ignored) {
            return null;
        }
    }

    /** Real output sinks reported by AudioManager. Android owns route choice;
     *  the UI lists these and opens Bluetooth & devices for switching. */
    private JSONArray audioOutputsJson() {
        JSONArray out = new JSONArray();
        if (audioManager == null) return out;
        try {
            AudioDeviceInfo[] devices = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
            for (AudioDeviceInfo device : devices) {
                if (!device.isSink()) continue;
                JSONObject row = new JSONObject();
                CharSequence product = device.getProductName();
                String name = text(product);
                row.put("id", String.valueOf(device.getId()));
                row.put("name", name.isEmpty() ? audioTypeLabel(device.getType()) : name);
                row.put("type", audioTypeLabel(device.getType()));
                row.put("connected", true);
                out.put(row);
            }
        } catch (RuntimeException | JSONException ignored) {
            // AudioManager can change under us while a device disconnects.
        }
        return out;
    }

    private static String audioTypeLabel(int type) {
        switch (type) {
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER:
                return "Phone speaker";
            case AudioDeviceInfo.TYPE_BUILTIN_EARPIECE:
                return "Earpiece";
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
                return "Wired headphones";
            case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                return "Wired headset";
            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
                return "Bluetooth audio";
            case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
                return "Bluetooth call audio";
            case AudioDeviceInfo.TYPE_USB_DEVICE:
            case AudioDeviceInfo.TYPE_USB_HEADSET:
                return "USB audio";
            case AudioDeviceInfo.TYPE_HEARING_AID:
                return "Hearing aid";
            case AudioDeviceInfo.TYPE_DOCK:
                return "Dock";
            case AudioDeviceInfo.TYPE_HDMI:
                return "HDMI";
            default:
                return "Audio output";
        }
    }

    private void sendStatus() {
        send("status", statusJson());
    }

    private void sendMedia() {
        send("media", mediaJson());
    }

    private void send(String type, Object payload) {
        if (destroyed) return;
        try {
            JSONObject event = new JSONObject();
            event.put("type", type);
            event.put("payload", payload);
            String js = "window.__lumenNativeEvent&&window.__lumenNativeEvent("
                    + JSONObject.quote(event.toString()) + ")";
            main.post(() -> {
                if (!destroyed) web.evaluateJavascript(js, null);
            });
        } catch (JSONException ignored) {
            // A failed serialization must not crash the launcher.
        }
    }

    private boolean hasNotificationAccess() {
        ComponentName listener = new ComponentName(activity, LumenNotificationService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            return notificationManager.isNotificationListenerAccessGranted(listener);
        }
        String enabled = Settings.Secure.getString(activity.getContentResolver(),
                "enabled_notification_listeners");
        return enabled != null && enabled.contains(listener.flattenToString());
    }

    private boolean hasBluetoothPermission() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || activity.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
    }

    private Object bluetoothState() {
        if (!hasBluetoothPermission()) return null;
        BluetoothManager manager = (BluetoothManager) activity.getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null) return false;
        try {
            return adapter.isEnabled();
        } catch (SecurityException denied) {
            return null;
        }
    }

    private Boolean isWifiConnected() {
        if (connectivityManager == null) return null;
        // Check every network, not only the default one: a cellular default
        // route must not make a connected Wi-Fi radio look disconnected.
        for (Network network : connectivityManager.getAllNetworks()) {
            NetworkCapabilities capabilities = connectivityManager.getNetworkCapabilities(network);
            if (capabilities != null && capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                return true;
            }
        }
        return false;
    }

    private Boolean isDnd() {
        if (notificationManager == null) return null;
        return notificationManager.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_ALL;
    }

    private boolean isAirplane() {
        return Settings.Global.getInt(activity.getContentResolver(), Settings.Global.AIRPLANE_MODE_ON, 0) == 1;
    }

    private Boolean rotationLocked() {
        try {
            return Settings.System.getInt(activity.getContentResolver(), Settings.System.ACCELEROMETER_ROTATION) == 0;
        } catch (Settings.SettingNotFoundException missing) {
            return null;
        }
    }

    private Boolean isCharging() {
        Intent intent = activity.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (intent != null) {
            int status = intent.getIntExtra(android.os.BatteryManager.EXTRA_STATUS, -1);
            if (status >= 0) {
                return status == android.os.BatteryManager.BATTERY_STATUS_CHARGING
                        || status == android.os.BatteryManager.BATTERY_STATUS_FULL;
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            android.os.BatteryManager battery = (android.os.BatteryManager) activity.getSystemService(Context.BATTERY_SERVICE);
            if (battery != null) return battery.isCharging();
        }
        return null;
    }

    private Integer batteryLevel() {
        Intent intent = activity.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (intent != null) {
            int level = intent.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1);
            int scale = intent.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, -1);
            if (level >= 0 && scale > 0) return Math.round(level * 100f / scale);
        }
        android.os.BatteryManager battery = (android.os.BatteryManager) activity.getSystemService(Context.BATTERY_SERVICE);
        if (battery != null) {
            int level = battery.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY);
            if (level >= 0 && level <= 100) return level;
        }
        return null;
    }

    private Integer systemBrightness() {
        try {
            int value = Settings.System.getInt(activity.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS);
            return Math.max(1, Math.min(100, Math.round(value * 100f / 255f)));
        } catch (Settings.SettingNotFoundException missing) {
            return null;
        }
    }

    private Integer mediaVolume() {
        if (audioManager == null) return null;
        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        if (max <= 0) return null;
        return Math.round(audioManager.getStreamVolume(AudioManager.STREAM_MUSIC) * 100f / max);
    }

    private String appLabel(String packageName) {
        try {
            return pm.getApplicationLabel(pm.getApplicationInfo(packageName, 0)).toString();
        } catch (PackageManager.NameNotFoundException missing) {
            return packageName;
        }
    }

    private String notificationIcon(StatusBarNotification sbn) {
        Drawable drawable = null;
        try {
            if (sbn.getNotification().getSmallIcon() != null) {
                drawable = sbn.getNotification().getSmallIcon().loadDrawable(activity);
            }
        } catch (RuntimeException ignored) {
            // Fall back to the app icon.
        }
        if (drawable == null) {
            try {
                drawable = pm.getApplicationIcon(sbn.getPackageName());
            } catch (PackageManager.NameNotFoundException ignored) {
                return null;
            }
        }
        return iconData(drawable);
    }

    private String iconForPackage(String packageName) {
        String cached = iconCache.get(packageName);
        if (cached != null) return cached;
        try {
            String data = iconData(pm.getApplicationIcon(packageName));
            iconCache.put(packageName, data);
            return data;
        } catch (PackageManager.NameNotFoundException missing) {
            return null;
        }
    }

    private String iconData(Drawable drawable) {
        try {
            int size = 96;
            Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, size, size);
            drawable.draw(canvas);
            return bitmapData(bitmap);
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private String bitmapData(Bitmap bitmap) {
        // Album art is displayed at cover-widget size. Downscale before PNG
        // encoding so a 50 MP artwork cannot produce a multi-megabyte bridge
        // string or hold the full bitmap in memory.
        Bitmap encoded = bitmap;
        try {
            int longest = Math.max(bitmap.getWidth(), bitmap.getHeight());
            if (longest > 512) {
                float scale = 512f / longest;
                encoded = Bitmap.createScaledBitmap(bitmap,
                        Math.max(1, Math.round(bitmap.getWidth() * scale)),
                        Math.max(1, Math.round(bitmap.getHeight() * scale)), true);
            }
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            encoded.compress(Bitmap.CompressFormat.PNG, 100, bytes);
            return "data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
        } finally {
            if (encoded != bitmap) encoded.recycle();
        }
    }

    private static String text(CharSequence value) {
        return text(value, 0);
    }

    private static String text(CharSequence value, int maxChars) {
        if (value == null) return "";
        String text = value.toString().trim();
        if (maxChars > 0 && text.length() > maxChars) return text.substring(0, maxChars).trim();
        return text;
    }

    public void destroy() {
        destroyed = true;
        LumenNotificationService.setBridge(null);
        if (cameraManager != null) {
            try {
                cameraManager.unregisterTorchCallback(torchCallback);
            } catch (RuntimeException ignored) {
                // Callback was never registered.
            }
        }
        try {
            activity.unregisterReceiver(receiver);
        } catch (IllegalArgumentException ignored) {
            // Receiver was already unregistered.
        }
        for (MediaController controller : mediaControllers) {
            controller.unregisterCallback(mediaCallback);
        }
        mediaControllers.clear();
        mediaController = null;
        if (mediaManager != null && sessionsListener != null) {
            mediaManager.removeOnActiveSessionsChangedListener(sessionsListener);
        }
    }
}
