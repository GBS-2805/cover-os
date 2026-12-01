package os.lumen.cover;

import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * Exposes only live posted notifications to the bridge. It never invents a
 * notification: when listener access is absent the active list is empty, and
 * dismiss/clear report failure instead of pretending the system accepted it.
 */
public final class LumenNotificationService extends NotificationListenerService {
    private static LumenNotificationService instance;
    private static LumenBridge bridge;

    static void setBridge(LumenBridge next) {
        bridge = next;
    }

    static boolean isConnected() {
        return instance != null;
    }

    static StatusBarNotification[] active() {
        try {
            return instance == null ? null : instance.getActiveNotifications();
        } catch (RuntimeException disconnected) {
            return null;
        }
    }

    static boolean dismiss(String key) {
        if (instance == null || key == null) return false;
        try {
            instance.cancelNotification(key);
            return true;
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    static boolean clear() {
        if (instance == null) return false;
        try {
            for (StatusBarNotification notification : instance.getActiveNotifications()) {
                instance.cancelNotification(notification.getKey());
            }
            return true;
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
    }

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        if (bridge != null) bridge.refreshAll();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification notification) {
        if (bridge != null) bridge.refreshNotifications();
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification notification) {
        if (bridge != null) bridge.refreshNotifications();
    }

    @Override
    public void onListenerDisconnected() {
        if (bridge != null) bridge.refreshAll();
    }

    @Override
    public void onDestroy() {
        instance = null;
        super.onDestroy();
    }
}
