package com.astralsync.app;

import android.content.Context;
import android.graphics.Color;
import android.os.Build;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.Window;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The app's own native bridge (JS side: lib/native/astralNative.ts). Small
 * shell features live here rather than each pulling in a plugin.
 */
@CapacitorPlugin(name = "AstralNative")
public class AstralNativePlugin extends Plugin {

    /**
     * Paint the system bars to match the app's theme. Android 15+ draws the
     * page edge to edge and ignores bar colours, so this only acts below it.
     */
    @PluginMethod
    public void setBarColors(final PluginCall call) {
        final String status = call.getString("status");
        final String navigation = call.getString("navigation");
        getActivity().runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                    Window window = getActivity().getWindow();
                    if (status != null) {
                        window.setStatusBarColor(Color.parseColor(status));
                    }
                    if (navigation != null) {
                        window.setNavigationBarColor(Color.parseColor(navigation));
                    }
                }
                call.resolve();
            } catch (IllegalArgumentException e) {
                call.reject("Not a colour: " + status + " / " + navigation, e);
            }
        });
    }

    /**
     * Print the page on screen. A WebView ignores window.print(); the system
     * print service lays the page out with its print styles and offers
     * "Save as PDF" among the printers.
     */
    @PluginMethod
    public void print(final PluginCall call) {
        final String name = call.getString("name", "AstralSync");
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                if (manager == null) {
                    call.reject("Printing is not available");
                    return;
                }
                manager.print(
                    name,
                    getBridge().getWebView().createPrintDocumentAdapter(name),
                    new PrintAttributes.Builder().build()
                );
                call.resolve();
            } catch (RuntimeException e) {
                call.reject("Printing is not available", e);
            }
        });
    }
}
