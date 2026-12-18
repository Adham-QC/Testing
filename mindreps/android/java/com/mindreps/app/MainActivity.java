package com.mindreps.app;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * MindReps is a web app shipped inside the APK (assets/index.html).
 * This activity is only the frame around it: a WebView with local storage
 * switched on, the back button handed to the page, and the system bars
 * coloured to match the page's light or dark theme.
 */
public class MainActivity extends Activity {
    private static final String START = "file:///android_asset/index.html";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(13, 16, 22));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { return true; }   // no text-selection popups mid-round
        });
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // progress lives in localStorage
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);                    // layouts are sized in px; ignore the system font scale
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);

        web.addJavascriptInterface(new Bridge(), "MRNative");
        web.setWebViewClient(new WebViewClient());

        // match the bars to the system theme straight away; the page corrects this once it has loaded
        new Bridge().setBars(new Bridge().isNight());

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(START);
    }

    /** Small, read-mostly bridge. The page works the same without it (in a browser). */
    private class Bridge {
        @JavascriptInterface
        public boolean isNight() {
            int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
            return mode == Configuration.UI_MODE_NIGHT_YES;
        }

        /** Colour the status and navigation bars to match the page theme. */
        @JavascriptInterface
        public void setBars(final boolean dark) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    int bg = dark ? Color.rgb(13, 16, 22) : Color.rgb(244, 243, 238);
                    getWindow().setStatusBarColor(bg);
                    getWindow().setNavigationBarColor(bg);
                    int flags = 0;
                    if (!dark) {
                        flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;                    // dark icons on a light bar
                        if (Build.VERSION.SDK_INT >= 26) flags |= 0x00000010;            // SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                    }
                    getWindow().getDecorView().setSystemUiVisibility(flags);
                    web.setBackgroundColor(bg);
                }
            });
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // the system switched between light and dark while the app was open
        web.evaluateJavascript("window.MR&&MR.app&&MR.app.applyTheme&&MR.app.applyTheme()", null);
    }

    @Override
    public void onBackPressed() {
        // The page decides: close a dialog, ask before leaving a round, go up a screen.
        // It answers false only on the home screen, and then the app steps into the background.
        web.evaluateJavascript("(window.MR&&MR.app&&MR.app.back)?MR.app.back():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) moveTaskToBack(true);
            }
        });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
