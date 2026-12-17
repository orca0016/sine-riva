package app.cineriva.mobile;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativePlayerPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        NativePlayerPlugin plugin = (NativePlayerPlugin) getBridge().getPlugin("NativePlayer").getInstance();
        if (plugin != null) plugin.handleIncoming(intent);
    }
}
