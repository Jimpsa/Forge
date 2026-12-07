package app.forge.fitness;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanner;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

/**
 * Barcode scanner for food packages on Android, using Google's code scanner (Play services).
 * Google shows its own camera screen, so the app needs no camera permission for it.
 * JS: BarcodeScanner.scan() → { value } or { cancelled: true }; errors carry a code (unsupported / failed).
 */
@CapacitorPlugin(name = "BarcodeScanner")
public class BarcodeScannerPlugin extends Plugin {

    @PluginMethod
    public void isSupported(PluginCall call) {
        JSObject r = new JSObject();
        r.put("supported", true);
        call.resolve(r);
    }

    @PluginMethod
    public void scan(PluginCall call) {
        GmsBarcodeScannerOptions options = new GmsBarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E)
            .enableAutoZoom()
            .build();
        GmsBarcodeScanner scanner = GmsBarcodeScanning.getClient(getActivity(), options);
        scanner.startScan()
            .addOnSuccessListener(barcode -> {
                JSObject r = new JSObject();
                String value = barcode.getRawValue();
                if (value == null || value.isEmpty()) r.put("cancelled", true); else r.put("value", value);
                call.resolve(r);
            })
            .addOnCanceledListener(() -> {
                JSObject r = new JSObject();
                r.put("cancelled", true);
                call.resolve(r);
            })
            .addOnFailureListener(e -> {
                String m = e.getMessage() != null ? e.getMessage() : "Scan failed";
                // The scanner module is downloaded by Play services; until then the scan fails with a "download" message.
                call.reject(m, m.toLowerCase().contains("download") ? "unavailable" : "failed");
            });
    }
}
