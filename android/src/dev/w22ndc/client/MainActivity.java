package dev.w22ndc.client;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String HOST = "w22ndc.local";
    private static final String BRIDGE_NAME = "W22ndcAndroid";
    private static final int BACKGROUND = 0xff101619;
    private static final String CSP = "default-src 'self'; img-src 'self' blob:; connect-src ws: wss:; frame-src 'none'; object-src 'none'; "
        + "base-uri 'none'; form-action 'none'";

    private final ExecutorService network = Executors.newFixedThreadPool(2);
    private WebView viewer;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        var container = new FrameLayout(this);
        container.setBackgroundColor(BACKGROUND);
        if (Build.VERSION.SDK_INT >= 35) {
            container.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                Insets space = windowInsets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.ime());
                view.setPadding(space.left, space.top, space.right, space.bottom);
                return windowInsets;
            });
        }
        viewer = new WebView(this);
        viewer.setBackgroundColor(BACKGROUND);
        viewer.setWebViewClient(new LocalContent());
        WebSettings settings = viewer.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        viewer.addJavascriptInterface(new Bridge(), BRIDGE_NAME);
        container.addView(viewer);
        setContentView(container);
        viewer.loadUrl("http://" + HOST + "/");
    }

    @Override
    protected void onDestroy() {
        network.shutdownNow();
        if (viewer != null) {
            viewer.removeJavascriptInterface(BRIDGE_NAME);
            ((FrameLayout) viewer.getParent()).removeView(viewer);
            viewer.destroy();
            viewer = null;
        }
        super.onDestroy();
    }

    public final class Bridge {
        @JavascriptInterface
        public String clientVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (android.content.pm.PackageManager.NameNotFoundException impossible) {
                throw new IllegalStateException(impossible);
            }
        }

        @JavascriptInterface
        public void request(int sequence, String operation, String server, String mission, String id, String token,
                            String method, String body) {
            if (network.isShutdown()) {
                return;
            }
            network.execute(() -> {
                GameApi.Reply reply = GameApi.request(operation, server, mission, id, token, method, body);
                runOnUiThread(() -> {
                    if (viewer != null) {
                        String code = "globalThis.w22ndcAndroidResponse(" + sequence + "," + reply.status + ","
                            + JSONObject.quote(reply.body) + ")";
                        viewer.evaluateJavascript(code, null);
                    }
                });
            });
        }
    }

    private final class LocalContent extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (request.isForMainFrame() && "https://w22ndc.sknt.ru/mcp/".equals(request.getUrl().toString())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
                } catch (ActivityNotFoundException ignored) {
                    android.widget.Toast.makeText(MainActivity.this, "Браузер недоступен", android.widget.Toast.LENGTH_SHORT).show();
                }
            }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            var uri = request.getUrl();
            if (!"http".equals(uri.getScheme()) || !HOST.equals(uri.getHost()) || uri.getPort() != -1
                    || !"GET".equals(request.getMethod())) {
                return missing();
            }
            String path = uri.getPath();
            String file = path == null || path.isEmpty() || "/".equals(path) ? "index.html" : path.substring(1);
            String type = switch (file) {
                case "index.html" -> "text/html";
                case "styles.css" -> "text/css";
                case "chassis-mark.png" -> "image/png";
                case "client.js", "autoplay.js", "android-transport.js", "speedlink.js", "speedlink-codec.js", "camera.js",
                     "locator-view.js", "map-controls.js" -> "text/javascript";
                default -> null;
            };
            if (type == null) {
                return missing();
            }
            try {
                return new WebResourceResponse(type, "UTF-8", 200, "OK",
                    Collections.singletonMap("Content-Security-Policy", CSP), getAssets().open(file));
            } catch (IOException missingAsset) {
                return missing();
            }
        }

        private WebResourceResponse missing() {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }
}
