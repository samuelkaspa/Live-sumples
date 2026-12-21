package com.samuel.liveoverlay;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

public class MainActivity extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if (!Settings.canDrawOverlays(this)) {
      Toast.makeText(this, "Ative \"Exibir sobre outros apps\" e abra o app de novo", Toast.LENGTH_LONG).show();
      startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          Uri.parse("package:" + getPackageName())));
    } else if (OverlayService.running) {
      stopService(new Intent(this, OverlayService.class));
      Toast.makeText(this, "Overlay DESLIGADO", Toast.LENGTH_SHORT).show();
    } else {
      startForegroundService(new Intent(this, OverlayService.class));
      Toast.makeText(this, "Overlay LIGADO!", Toast.LENGTH_SHORT).show();
    }
    finish();
  }
}
