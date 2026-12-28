package app.manthan;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Hosts the interface. The page is served from the APK under a private https origin, so it gets a
 * stable storage area and normal web security rules. Native features are reached through one bridge
 * whose calls need a per-launch token: the YouTube frame can see the bridge but never the token.
 */
public final class MainActivity extends Activity {
    static final String HOST = "app.manthan";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int ASK_NOTIFY = 1, SAVE_FILE = 2, OPEN_FILE = 3;
    private static final int MAX_BACKUP = 8_000_000;

    private static WeakReference<MainActivity> current = new WeakReference<>(null);

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService pool = Executors.newFixedThreadPool(6);
    private final Map<String, Net.Result> results = new ConcurrentHashMap<>();
    private final String token = UUID.randomUUID().toString();
    private final Runnable stopAudio = new Runnable() { @Override public void run() { stopService(new Intent(MainActivity.this, PlayerService.class)); } };
    private FrameLayout root;
    private WebView web;
    private View video;
    private WebChromeClient.CustomViewCallback videoDone;
    private boolean ready;
    private String pendingShare, pendingGo, pendingBackup;

    static void command(final String name) {
        final MainActivity a = current.get();
        if (a != null) a.ui.post(new Runnable() { @Override public void run() { a.js("window.__player&&window.__player('" + name + "')"); } });
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        current = new WeakReference<>(this);
        root = new FrameLayout(this);
        setContentView(root);
        createWeb();
        takeShare(getIntent());
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void createWeb() {
        ready = false;
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.field));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.loadUrl(HOME);
    }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }
    private boolean dark() { return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }

    // ---- lifecycle
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); takeShare(i); }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); js("window.__theme&&window.__theme(" + dark() + ")"); }
    @Override protected void onResume() { super.onResume(); js("window.__resume&&window.__resume()"); }
    @Override protected void onStop() { super.onStop(); js("window.__hide&&window.__hide()"); }
    @Override protected void onDestroy() {
        if (current.get() == this) { current = new WeakReference<>(null); stopService(new Intent(this, PlayerService.class)); }
        pool.shutdownNow();
        ui.removeCallbacksAndMessages(null);
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (video != null) { closeVideo(); return; }
        if (web == null || !ready) { super.onBackPressed(); return; }
        web.evaluateJavascript("!!(window.__back&&window.__back())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }

    private void takeShare(Intent i) {
        String go = i == null ? null : i.getStringExtra("go");
        if (go != null && go.matches("[a-z]{1,12}") && (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) { // from a notification
            i.removeExtra("go");
            pendingGo = "window.__go('" + go + "')";
            if (ready) flushShare();
            return;
        }
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return;
        String text = i.getStringExtra(Intent.EXTRA_TEXT), subject = i.getStringExtra(Intent.EXTRA_SUBJECT);
        i.setAction(Intent.ACTION_MAIN); // take it once
        if (text == null || text.length() > 4000) return;
        pendingShare = "window.__share(" + JSONObject.quote(text) + "," + JSONObject.quote(subject == null ? "" : subject) + ")";
        if (ready) flushShare();
    }
    private void flushShare() {
        if (pendingGo != null) { js(pendingGo); pendingGo = null; }
        if (pendingShare != null) { js(pendingShare); pendingShare = null; } }

    // ---- page
    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath() == null ? "/" : u.getPath();
            if (path.startsWith("/net/")) {
                Net.Result r = results.remove(path.substring(5));
                return r == null ? answer(404, "text/plain", new byte[0]) : answer(200, "text/plain", r.body);
            }
            return asset("/".equals(path) ? "index.html" : path.substring(1));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (HOST.equals(u.getHost())) return false;
            if (!q.isForMainFrame() && !q.hasGesture()) return false; // the player moving inside its own frame
            openOutside(u.toString(), "");
            return true;
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // The system reclaimed the page's process. Everything is saved, so start it again.
            if (v == web) {
                stopService(new Intent(MainActivity.this, PlayerService.class));
                closeVideo();
                root.removeView(web); web.destroy(); web = null; createWeb();
            }
            return true;
        }
    }

    private WebResourceResponse answer(int code, String mime, byte[] body) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        return new WebResourceResponse(mime, mime.startsWith("font/") || mime.startsWith("image/") ? null : "utf-8", code, code == 200 ? "OK" : "Not Found", h, new ByteArrayInputStream(body));
    }
    private WebResourceResponse asset(String name) {
        try (InputStream in = getAssets().open("www/" + name)) {
            byte[] b = all(in, Integer.MAX_VALUE);
            if (name.equals("index.html")) b = new String(b, StandardCharsets.UTF_8).replace("%TOKEN%", token).replace("%THEME%", dark() ? "dark" : "light").getBytes(StandardCharsets.UTF_8);
            return answer(200, mime(name), b);
        } catch (IOException e) {
            return answer(404, "text/plain", new byte[0]);
        }
    }
    private static String mime(String n) {
        if (n.endsWith(".html")) return "text/html";
        if (n.endsWith(".js")) return "text/javascript";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".woff2")) return "font/woff2";
        if (n.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }
    private static byte[] all(InputStream in, int max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[1 << 14];
        for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > max) throw new IOException("too large"); }
        return o.toByteArray();
    }

    private final class Chrome extends WebChromeClient {
        @Override public void onShowCustomView(View v, CustomViewCallback cb) {
            if (video != null) { cb.onCustomViewHidden(); return; }
            video = v; videoDone = cb;
            v.setBackgroundColor(Color.BLACK);
            root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            immersive(true);
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        }
        @Override public void onHideCustomView() { closeVideo(); }
    }
    private void closeVideo() {
        if (video == null) return;
        root.removeView(video); video = null;
        immersive(false);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        if (videoDone != null) { videoDone.onCustomViewHidden(); videoDone = null; }
    }
    @SuppressWarnings("deprecation")
    private void immersive(boolean on) {
        View d = getWindow().getDecorView();
        int f = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
        d.setSystemUiVisibility(on ? d.getSystemUiVisibility() | f : d.getSystemUiVisibility() & ~f);
    }

    // ---- opening things
    private void openOutside(String address, String pkg) {
        Uri u = Uri.parse(address);
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return;
        Intent i = new Intent(Intent.ACTION_VIEW, u);
        if ("tab".equals(pkg)) { // a browser tab over the app, with the person's own sign-ins
            Bundle b = new Bundle();
            b.putBinder("android.support.customtabs.extra.SESSION", null);
            i.putExtras(b);
            i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", getColor(R.color.field));
            i.putExtra("android.support.customtabs.extra.TITLE_VISIBILITY", 1);
        } else if (!pkg.isEmpty()) i.setPackage(pkg);
        try { startActivity(i); } catch (ActivityNotFoundException e) {
            if (i.getPackage() != null) { i.setPackage(null); try { startActivity(i); } catch (ActivityNotFoundException x) { toast("No app can open this link"); } }
            else toast("No app can open this link");
        }
    }
    private void toast(String s) { js("window.__toast&&window.__toast(" + JSONObject.quote(s) + ")"); }

    // ---- files and permissions
    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        Uri u = data == null ? null : data.getData();
        if (req == SAVE_FILE) {
            String body = pendingBackup; pendingBackup = null;
            if (res != RESULT_OK || u == null || body == null) return;
            try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                if (o == null) throw new IOException("no stream");
                o.write(body.getBytes(StandardCharsets.UTF_8)); toast("Backup saved");
            } catch (IOException | RuntimeException e) { toast("The backup could not be saved there"); }
        } else if (req == OPEN_FILE && res == RESULT_OK && u != null) {
            try (InputStream in = getContentResolver().openInputStream(u)) {
                if (in == null) throw new IOException("no stream");
                js("window.__import(" + JSONObject.quote(new String(all(in, MAX_BACKUP), StandardCharsets.UTF_8)) + ")");
            } catch (IOException | RuntimeException e) { toast("That file could not be read"); }
        }
    }
    @Override public void onRequestPermissionsResult(int req, String[] p, int[] r) {
        super.onRequestPermissionsResult(req, p, r);
        if (req == ASK_NOTIFY) js("window.__notify&&window.__notify(" + (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) + ")");
    }

    // ---- bridge. Called on a background thread, so everything hops to the main one.
    private final class Bridge {
        private boolean ok(String t) { return token.equals(t); }
        private void run(String t, Runnable r) { if (ok(t)) ui.post(r); }

        @JavascriptInterface public void ready(String t) { run(t, new Runnable() { @Override public void run() { ready = true; flushShare(); } }); }
        @JavascriptInterface public void get(String t, final String id, final String url, final String etag, final String since) {
            if (!ok(t) || !id.matches("[a-z0-9]{1,16}") || pool.isShutdown()) return;
            pool.execute(new Runnable() { @Override public void run() {
                final Net.Result r = Net.get(url, etag, since);
                results.put(id, r);
                final String call = "window.__net('" + id + "'," + r.status + "," + JSONObject.quote(r.etag) + "," + JSONObject.quote(r.modified) + ")";
                ui.post(new Runnable() { @Override public void run() { js(call); } });
            } });
        }
        @JavascriptInterface public void open(String t, final String url, final String how) { run(t, new Runnable() { @Override public void run() { openOutside(url, how); } }); }
        @JavascriptInterface public void share(String t, final String text) { run(t, new Runnable() { @Override public void run() {
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null));
        } }); }
        @JavascriptInterface public void tap(String t, final boolean strong) { run(t, new Runnable() { @Override public void run() {
            if (web != null) web.performHapticFeedback(strong ? HapticFeedbackConstants.LONG_PRESS : HapticFeedbackConstants.KEYBOARD_TAP);
        } }); }
        @JavascriptInterface public void bars(String t, final String top, final String bottom, final boolean darkBottom) { run(t, new Runnable() { @SuppressWarnings("deprecation") @Override public void run() {
            if (!top.matches("#[0-9a-fA-F]{6}") || !bottom.matches("#[0-9a-fA-F]{6}")) return;
            getWindow().setStatusBarColor(Color.parseColor(top)); getWindow().setNavigationBarColor(Color.parseColor(bottom));
            int light = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR, f = getWindow().getDecorView().getSystemUiVisibility();
            boolean lightTop = Color.luminance(Color.parseColor(top)) > 0.5;
            f = darkBottom ? f & ~light : f | light;
            f = lightTop ? f | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : f & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            getWindow().getDecorView().setSystemUiVisibility(f);
        } }); }
        @JavascriptInterface public void awake(String t, final boolean on) { run(t, new Runnable() { @Override public void run() {
            if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } }); }
        @JavascriptInterface public void player(String t, final String state, final String title, final String by, final double pos, final double dur) { run(t, new Runnable() { @Override public void run() {
            final Intent i = new Intent(MainActivity.this, PlayerService.class);
            ui.removeCallbacks(stopAudio);
            // Android ends the app if a service is stopped before it has shown itself, so give it a moment.
            if ("stop".equals(state)) { if (PlayerService.running) stopAudio.run(); else ui.postDelayed(stopAudio, 2000); return; }
            i.putExtra("playing", "play".equals(state)).putExtra("title", title).putExtra("by", by).putExtra("pos", (long) (pos * 1000)).putExtra("dur", (long) (dur * 1000));
            try { if (PlayerService.running) startService(i); else if ("play".equals(state)) startForegroundService(i); }
            catch (IllegalStateException e) { /* not allowed from the background: audio simply goes on without controls */ }
        } }); }
        /** Times and words for every reminder, as JSON from core/notify.js. */
        @JavascriptInterface public void reminders(String t, final String plan) { run(t, new Runnable() { @Override public void run() { ReminderReceiver.set(MainActivity.this, plan); } }); }
        @JavascriptInterface public void testReminder(String t) { run(t, new Runnable() { @Override public void run() { ReminderReceiver.test(MainActivity.this); } }); }
        /** "on", "ask" (Android will show its question) or "off" (only Android settings can change it). */
        @JavascriptInterface public String notifyState(String t) {
            if (!ok(t)) return "off";
            if (getSystemService(NotificationManager.class).areNotificationsEnabled()) return "on";
            if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return "off";
            return !getPreferences(MODE_PRIVATE).getBoolean("asked", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) ? "ask" : "off";
        }
        @JavascriptInterface public void allowNotify(String t) { run(t, new Runnable() { @Override public void run() {
            if (Build.VERSION.SDK_INT < 33) return;
            getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTIFY);
        } }); }
        @JavascriptInterface public void notifySettings(String t) { run(t, new Runnable() { @Override public void run() {
            ReminderReceiver.channels(MainActivity.this);
            try { startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); }
            catch (ActivityNotFoundException e) { toast("Open Android settings, then Apps, then Manthan"); }
        } }); }
        @JavascriptInterface public void appSettings(String t) { run(t, new Runnable() { @Override public void run() {
            try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); }
            catch (ActivityNotFoundException e) { toast("Open Android settings, then Apps, then Manthan"); }
        } }); }
        @JavascriptInterface public void saveBackup(String t, final String body, final String name) { run(t, new Runnable() { @Override public void run() {
            pendingBackup = body;
            try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE); }
            catch (ActivityNotFoundException e) { toast("This phone has no file picker"); }
        } }); }
        @JavascriptInterface public void openBackup(String t) { run(t, new Runnable() { @Override public void run() {
            try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN_FILE); }
            catch (ActivityNotFoundException e) { toast("This phone has no file picker"); }
        } }); }
    }
}
