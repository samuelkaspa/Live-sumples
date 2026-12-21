package com.samuel.liveoverlay;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.IBinder;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class OverlayService extends Service {
  static boolean running = false;
  static final String URL = "http://localhost:3000/?semvoz";
  WebView web;
  WindowManager wm;

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public int onStartCommand(Intent i, int f, int id) {
    if (running) return START_STICKY;
    running = true;

    NotificationChannel ch = new NotificationChannel("ov", "Overlay", NotificationManager.IMPORTANCE_LOW);
    getSystemService(NotificationManager.class).createNotificationChannel(ch);
    Notification n = new Notification.Builder(this, "ov")
        .setContentTitle("Live Overlay ligado")
        .setSmallIcon(android.R.drawable.ic_dialog_info)
        .build();
    startForeground(1, n);

    wm = (WindowManager) getSystemService(WINDOW_SERVICE);
    web = new WebView(this);
    web.setBackgroundColor(Color.TRANSPARENT);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) {
          v.loadUrl("about:blank");
          v.postDelayed(() -> v.loadUrl(URL), 3000);
        }
      }
    });
    web.loadUrl(URL);

    WindowManager.LayoutParams p = new WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
            | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
        PixelFormat.TRANSLUCENT);
    wm.addView(web, p);
    return START_STICKY;
  }

  @Override public void onDestroy() {
    running = false;
    if (web != null) { wm.removeView(web); web.destroy(); }
    super.onDestroy();
  }
}
