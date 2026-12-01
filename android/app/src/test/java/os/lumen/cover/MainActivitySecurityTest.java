package os.lumen.cover;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.net.Uri;
import android.webkit.PermissionRequest;
import android.webkit.WebSettings;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/**
 * The WebView is the security boundary between the packaged UI and the native
 * bridge. These tests pin the origin check, the path check, the response
 * headers and the camera-only permission grant so a later refactor cannot
 * quietly widen any of them.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w411dp-h891dp-mdpi")
@SuppressWarnings("deprecation")
public class MainActivitySecurityTest {

    private MainActivity activity;

    @Before
    public void setUp() {
        activity = Robolectric.buildActivity(MainActivity.class).setup().get();
    }

    @Test
    public void onlyTheExactHttpsOriginMayReachTheAssetsAndBridge() {
        assertTrue(MainActivity.isAllowedOrigin(Uri.parse("https://lumen.local/index.html")));
        assertTrue(MainActivity.isAllowedOrigin(Uri.parse("https://lumen.local:443/index.html")));
        assertFalse(MainActivity.isAllowedOrigin(Uri.parse("http://lumen.local/index.html")));
        assertFalse(MainActivity.isAllowedOrigin(Uri.parse("https://lumen.local:444/index.html")));
        assertFalse(MainActivity.isAllowedOrigin(Uri.parse("https://lumen.local.evil.test/index.html")));
        assertFalse(MainActivity.isAllowedOrigin(Uri.parse("file:///android_asset/www/index.html")));
        assertFalse(MainActivity.isAllowedOrigin(null));

        assertEquals(403, activity.serveAsset(Uri.parse("http://lumen.local/index.html")).getStatusCode());
        assertEquals(403, activity.serveAsset(Uri.parse("https://lumen.local:444/index.html")).getStatusCode());
        assertEquals(403, activity.serveAsset(Uri.parse("https://evil.test/index.html")).getStatusCode());
    }

    @Test
    public void encodedTraversalIsRejectedBeforeAssetManagerSeesIt() {
        assertEquals(403, activity.serveAsset(
                Uri.parse("https://lumen.local/%2e%2e/AndroidManifest.xml")).getStatusCode());
        assertEquals(403, activity.serveAsset(
                Uri.parse("https://lumen.local/%252e%252e/AndroidManifest.xml")).getStatusCode());
        assertEquals(403, activity.serveAsset(
                Uri.parse("https://lumen.local/%5c..%5cAndroidManifest.xml")).getStatusCode());
    }

    @Test
    public void htmlGetsCspAndSecurityHeadersWhileScriptsDoNot() {
        String csp = MainActivity.headersForAsset("www/index.html").get("Content-Security-Policy");
        assertTrue(csp.contains("default-src 'none'"));
        assertTrue(csp.contains("script-src 'self'"));
        assertTrue(csp.contains("connect-src 'none'"));
        assertTrue(csp.contains("frame-ancestors 'none'"));
        assertEquals("nosniff", MainActivity.headersForAsset("www/index.html").get("X-Content-Type-Options"));
        assertEquals("DENY", MainActivity.headersForAsset("www/index.html").get("X-Frame-Options"));
        assertNull(MainActivity.headersForAsset("www/assets/index.js").get("Content-Security-Policy"));
    }

    @Test
    public void cameraPermissionGrantNeverIncludesTheMicrophone() {
        assertArrayEquals(
                new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE},
                MainActivity.cameraResources(new String[]{
                        PermissionRequest.RESOURCE_VIDEO_CAPTURE,
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE,
                }));
        assertEquals(0, MainActivity.cameraResources(
                new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}).length);
        assertEquals(0, MainActivity.cameraResources(null).length);
    }

    /**
     * Screenshots, screen recording and the Recents thumbnail are all covered
     * by FLAG_SECURE. The shell raises it for the lock screen and lowers it
     * again on the way out, so the flag must follow the guard exactly.
     */
    @Test
    public void theSecureFlagFollowsThePrivacyGuard() {
        assertFalse(activity.privacyModeForTest());
        assertFalse(activity.secureFlagForTest());

        activity.setPrivacyMode(true);
        assertTrue(activity.privacyModeForTest());
        assertTrue(activity.secureFlagForTest());

        activity.setPrivacyMode(false);
        assertFalse(activity.privacyModeForTest());
        assertFalse(activity.secureFlagForTest());
    }

    @Test
    public void webViewSettingsDenyFileMixedContentAndPopupPaths() {
        WebSettings settings = activity.webViewForTest().getSettings();
        assertFalse(settings.getAllowFileAccess());
        assertFalse(settings.getAllowContentAccess());
        assertFalse(settings.getAllowFileAccessFromFileURLs());
        assertFalse(settings.getAllowUniversalAccessFromFileURLs());
        assertEquals(WebSettings.MIXED_CONTENT_NEVER_ALLOW, settings.getMixedContentMode());
        assertFalse(settings.getJavaScriptCanOpenWindowsAutomatically());
        assertFalse(settings.supportMultipleWindows());
        assertFalse(settings.getSaveFormData());
    }
}
