package os.lumen.cover;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;

import android.app.Activity;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Release check: the README field table and the JSON the bridge actually emits
 * must stay identical. Drift in either direction fails the gate, so a new
 * diagnostic field cannot ship undocumented and a documented field cannot
 * disappear from the payload.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class SurfaceDiagnosticsContractTest {

    private static final String HEADING = "### Surface diagnostics fields";
    private static final Pattern TABLE_ROW = Pattern.compile("^\\|\\s*`([^`]+)`\\s*\\|");

    @Test
    public void documentedFieldsMatchTheJsonTheBridgeEmits() {
        Activity activity = Robolectric.buildActivity(Activity.class).setup().get();
        SurfaceResolver resolver = new SurfaceResolver(activity,
                () -> new SurfaceResolver.Inputs(null, true, 0, 948, 1048, 948, 1048));
        resolver.resolve("create");

        Set<String> emitted = new TreeSet<>();
        flatten("", resolver.diagnostics(), emitted);
        Set<String> documented = readDocumentedFields();

        assertFalse("README has no " + HEADING + " table", documented.isEmpty());
        assertFalse("diagnostics emitted no fields", emitted.isEmpty());

        Set<String> undocumented = new TreeSet<>(emitted);
        undocumented.removeAll(documented);
        Set<String> stale = new TreeSet<>(documented);
        stale.removeAll(emitted);

        assertEquals("emitted but absent from the README table: " + undocumented
                        + "; documented but absent from the payload: " + stale,
                new TreeSet<String>(), undocumented);
        assertEquals("documented but absent from the payload: " + stale,
                new TreeSet<String>(), stale);
    }

    /** Flatten nested objects to dotted paths; arrays stay one field. */
    private static void flatten(String prefix, JSONObject object, Set<String> out) {
        for (java.util.Iterator<String> keys = object.keys(); keys.hasNext(); ) {
            String key = keys.next();
            String path = prefix.isEmpty() ? key : prefix + "." + key;
            Object value = object.opt(key);
            if (value instanceof JSONObject) {
                flatten(path, (JSONObject) value, out);
            } else {
                out.add(path);
            }
        }
    }

    private static Set<String> readDocumentedFields() {
        Path dir = Paths.get("").toAbsolutePath();
        Path readme = null;
        for (int i = 0; i < 6 && dir != null; i++, dir = dir.getParent()) {
            Path candidate = dir.resolve("README.md");
            if (Files.exists(candidate)) {
                readme = candidate;
                break;
            }
        }
        assertNotNull("README.md not found above " + Paths.get("").toAbsolutePath(), readme);

        Set<String> fields = new TreeSet<>();
        boolean inSection = false;
        try {
            for (String line : Files.readAllLines(readme)) {
                String trimmed = line.trim();
                if (trimmed.equals(HEADING)) {
                    inSection = true;
                    continue;
                }
                if (!inSection) continue;
                if (trimmed.startsWith("#")) break;
                Matcher matcher = TABLE_ROW.matcher(trimmed);
                if (matcher.find()) fields.add(matcher.group(1));
            }
        } catch (IOException error) {
            throw new AssertionError("could not read " + readme + ": " + error.getMessage(), error);
        }
        return fields;
    }
}
