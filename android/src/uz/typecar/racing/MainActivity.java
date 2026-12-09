package uz.typecar.racing;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebSettings;
import java.io.IOException;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://typecar-racing-uz-84.sardor-normu-5803.chatgpt.site/";
    private WebView game;
    public void onCreate(Bundle saved) {
        super.onCreate(saved);
        game = new WebView(this);
        game.setBackgroundColor(0xff222426);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                String asset, mime;
                if (url.equals(ORIGIN + "app.js")) { asset = "app.js"; mime = "application/javascript"; }
                else if (url.equals(ORIGIN + "style.css")) { asset = "style.css"; mime = "text/css"; }
                else if (url.equals(ORIGIN + "coupe.webp")) { asset = "coupe.webp"; mime = "image/webp"; }
                else return null;
                try {
                    return new WebResourceResponse(mime, asset.endsWith(".webp") ? null : "utf-8", getAssets().open(asset));
                } catch (IOException e) { throw new IllegalStateException(e); }
            }
        });
        setContentView(game);
        String html = "<!doctype html><html lang='uz'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><link rel='stylesheet' href='style.css'><div id='root'></div><script src='app.js'></script></html>";
        game.loadDataWithBaseURL(ORIGIN, html, "text/html", "UTF-8", null);
    }
    @Override public void onDestroy() {
        game.destroy();
        super.onDestroy();
    }
}
