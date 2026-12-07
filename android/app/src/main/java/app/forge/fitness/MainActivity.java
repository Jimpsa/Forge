package app.forge.fitness;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LiveActivityPlugin.class); // live workout notification
        registerPlugin(BarcodeScannerPlugin.class); // food barcode scanner
        super.onCreate(savedInstanceState);
    }
}
