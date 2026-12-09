package io.xogame.player;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.DownloadListener;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;

/** Plays the one game bundled in assets/game/, offline, locked to its own origin. */
public class PlayerActivity extends Activity {
    // Grown-up exit: hold a finger in the top-left corner for this long.
    private static final long EXIT_HOLD_MS = 2000;
    private static final float EXIT_CORNER_DP = 96;

    private WebView web;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable exitRunnable = this::exitPlayer;
    private int exitPointerId = -1;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);   // no long-press menu, no text selection

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);            // the game is JavaScript
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);            // belt and braces; there is no INTERNET permission either
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setGeolocationEnabled(false);
        s.setSaveFormData(false);

        web.setDownloadListener(new DownloadListener() {
            @Override public void onDownloadStart(String url, String ua, String cd, String mime, long len) { /* ignore */ }
        });

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Returning true cancels the navigation. Staying on our own origin is fine.
                return !UrlPolicy.isAllowed(request.getUrl().toString());
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!UrlPolicy.isAllowed(uri.toString())) {
                    return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", null,
                            new ByteArrayInputStream(new byte[0]));
                }
                return loader.shouldInterceptRequest(uri);
            }

            @Override public void onPageFinished(WebView view, String url) {
                // Belt and braces for games that forgot these in their CSS.
                view.evaluateJavascript("(function(){var s=document.createElement('style');"
                        + "s.textContent='*{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;"
                        + "-webkit-tap-highlight-color:transparent}';document.head.appendChild(s);})()", null);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                cb.onReceiveValue(null);          // no file chooser
                return true;
            }
            @Override public boolean onCreateWindow(WebView w, boolean dialog, boolean user, android.os.Message m) { return false; }
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
        });

        setContentView(web);
        web.loadUrl(UrlPolicy.START_URL);
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        hideSystemBars();
        if (BuildConfig.PIN_SCREEN) {
            try { startLockTask(); } catch (RuntimeException ignored) { /* not allowed here: carry on unpinned */ }
        }
    }

    @Override protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override protected void onDestroy() {
        handler.removeCallbacks(exitRunnable);
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Hardware Back and Back gesture do nothing. (enableOnBackInvokedCallback is off, so this is called on all versions.) */
    @Override @SuppressWarnings("deprecation")
    public void onBackPressed() { /* intentionally empty */ }

    /** Watches touches for the grown-up exit without taking them away from the game. */
    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        float corner = EXIT_CORNER_DP * getResources().getDisplayMetrics().density;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
            case MotionEvent.ACTION_POINTER_DOWN: {
                int i = e.getActionIndex();
                if (exitPointerId == -1 && e.getX(i) < corner && e.getY(i) < corner) {
                    exitPointerId = e.getPointerId(i);
                    handler.postDelayed(exitRunnable, EXIT_HOLD_MS);
                }
                break;
            }
            case MotionEvent.ACTION_MOVE: {
                int i = exitPointerId == -1 ? -1 : e.findPointerIndex(exitPointerId);
                if (i >= 0 && (e.getX(i) >= corner || e.getY(i) >= corner)) cancelExit();
                break;
            }
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                cancelExit();
                break;
            case MotionEvent.ACTION_POINTER_UP:
                if (e.getPointerId(e.getActionIndex()) == exitPointerId) cancelExit();
                break;
            default:
                break;
        }
        return super.dispatchTouchEvent(e);
    }

    private void cancelExit() {
        handler.removeCallbacks(exitRunnable);
        exitPointerId = -1;
    }

    private void exitPlayer() {
        if (BuildConfig.PIN_SCREEN) {
            try { stopLockTask(); } catch (RuntimeException ignored) { /* was not pinned */ }
        }
        finishAndRemoveTask();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }
}
