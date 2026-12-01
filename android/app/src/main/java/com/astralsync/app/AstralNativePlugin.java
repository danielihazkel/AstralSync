package com.astralsync.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.Window;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * The app's own native bridge (JS side: lib/native/astralNative.ts). Small
 * shell features live here rather than each pulling in a plugin.
 */
@CapacitorPlugin(name = "AstralNative")
public class AstralNativePlugin extends Plugin {

    /** SharedPreferences file holding encrypted secrets. Excluded from
     *  backup in res/xml/data_extraction_rules.xml and backup_rules.xml —
     *  keep the three in step. */
    private static final String SECRETS_FILE = "astral_secrets";
    private static final String KEY_ALIAS = "astralsync.secrets.v1";
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";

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

    // --- secrets -----------------------------------------------------------
    // Values are encrypted with an AES-256-GCM key that is generated inside,
    // and never leaves, the Android Keystore. What reaches disk is
    // "<iv>:<ciphertext>", both base64.

    private SharedPreferences secrets() {
        return getContext().getSharedPreferences(SECRETS_FILE, Context.MODE_PRIVATE);
    }

    private SecretKey secretKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return ((KeyStore.SecretKeyEntry) keyStore.getEntry(KEY_ALIAS, null)).getSecretKey();
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        generator.init(
            new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return generator.generateKey();
    }

    @PluginMethod
    public void secretSet(final PluginCall call) {
        final String name = call.getString("name");
        final String value = call.getString("value");
        if (name == null || value == null) {
            call.reject("name and value are required");
            return;
        }
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, secretKey());
            String stored =
                Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) +
                ":" +
                Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
            if (!secrets().edit().putString(name, stored).commit()) {
                call.reject("The secret could not be written");
                return;
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("The secret could not be encrypted", e);
        }
    }

    @PluginMethod
    public void secretGet(final PluginCall call) {
        final String name = call.getString("name");
        if (name == null) {
            call.reject("name is required");
            return;
        }
        JSObject result = new JSObject();
        String stored = secrets().getString(name, null);
        if (stored == null) {
            call.resolve(result);
            return;
        }
        try {
            int split = stored.indexOf(':');
            byte[] iv = Base64.decode(stored.substring(0, split), Base64.NO_WRAP);
            byte[] encrypted = Base64.decode(stored.substring(split + 1), Base64.NO_WRAP);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(128, iv));
            result.put("value", new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8));
            call.resolve(result);
        } catch (Exception e) {
            // The Keystore key is gone (data restored onto another phone,
            // say): the value is unrecoverable, so forget it and let the
            // secret be entered again.
            secrets().edit().remove(name).apply();
            call.resolve(result);
        }
    }

    @PluginMethod
    public void secretRemove(final PluginCall call) {
        final String name = call.getString("name");
        if (name == null) {
            call.reject("name is required");
            return;
        }
        secrets().edit().remove(name).apply();
        call.resolve();
    }
}
