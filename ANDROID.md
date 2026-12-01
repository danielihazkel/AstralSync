# AstralSync on Android

The Android app is the same codebase built as a fully offline app.
Capacitor wraps a static export of the Next app. The API routes run inside
the app (`lib/mobile/fetchShim.ts`), and data lives on the phone in
IndexedDB. Nothing needs a server or MySQL.

Only AI readings use the network. They go straight from the phone to the
provider you choose in **Settings → AI interpretations** (Anthropic or
OpenAI, with your own API key).

## One-time setup (already done on this PC)

- Android Studio with an SDK (platform 36) and JDK 21 (`JAVA_HOME`).
- `android/local.properties` points at the SDK (`sdk.dir=C:/Users/<you>/AppData/Local/Android/Sdk`).
  The file is not committed.

## Build the APK

```powershell
npm run mobile:data      # content + cities bundles into public/data (downloads GeoNames once)
npm run build:mobile     # static export into out/ and `cap sync android`
npm run android:apk      # debug APK
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

Re-run `node scripts/android-icons.mjs` if `app/icon.svg` changes.

## Install it on your phone

There are two ways:

- **USB:** enable *Developer options → USB debugging* on the phone, plug it
  in, then run:
  ```powershell
  & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r android\app\build\outputs\apk\debug\app-debug.apk
  ```
- **File transfer:** copy `app-debug.apk` to the phone (cable, Drive, e-mail)
  and open it. Android asks you to allow installs from that source once.

It is a debug-signed build for personal use, so no Play Store is involved.
Installing a newer build over it keeps your data, because `-r` replaces the
app and IndexedDB is kept.

## Moving your charts from the PC

1. On the PC app, go to **Settings → Your data → Export all** and save the
   JSON file.
2. Copy it to the phone.
3. In the Android app, go to **Settings → Your data → Import** (or
   **Restore a profile** on the home page) and pick the file.

AI keys are never part of an export, so enter yours in the phone's
Settings.

## Backups on the phone

Everything lives inside the app's storage. **Uninstalling the app deletes
it**, and so does "Clear storage". Export regularly: on the phone, Export
opens the share sheet, so you can save the file to Files or Google Drive.

## Language

**Settings → Language → עברית** switches the whole interface to Hebrew,
right-to-left. Readings, forecasts and chat are then written in Hebrew too.
Text already generated in English stays available when you switch back.
The written interpretation library (the per-placement texts) is still in
English for now.
