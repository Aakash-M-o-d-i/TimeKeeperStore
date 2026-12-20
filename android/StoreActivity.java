package store.timekeeper.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.IOException;

// Serve only packaged files at a private HTTPS origin. GitHub pages and
// installer downloads go to the system browser, outside the app WebView.
public final class StoreActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;

    private void external(Uri url) {
        if (!"https".equals(url.getScheme()) || !"github.com".equals(url.getHost())) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (android.content.ActivityNotFoundException e) {
            Toast.makeText(this, "Install a browser to open GitHub.", Toast.LENGTH_LONG).show();
        }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        WebSettings settings = web.getSettings();
        settings.setUserAgentString(settings.getUserAgentString() + " TimeKeeperAndroid");
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                external(request.getUrl());
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!HOST.equals(uri.getHost())) return null;
                String path = uri.getPath();
                if (path.equals("/")) path = "/index.html";
                String ext = MimeTypeMap.getFileExtensionFromUrl(path);
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                if ("js".equals(ext)) mime = "text/javascript";
                if ("css".equals(ext)) mime = "text/css";
                if ("woff2".equals(ext)) mime = "font/woff2";
                try {
                    if (path.contains("..")) throw new IOException();
                    return new WebResourceResponse(mime, null, getAssets().open(path.substring(1)));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "UTF-8", null);
                }
            }
        });
        web.loadUrl("https://" + HOST + "/");
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.storeBack?.() ?? false", result -> {
            if (!"true".equals(result)) finish();
        });
    }
}
