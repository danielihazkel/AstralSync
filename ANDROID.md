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
  On the Galaxy S20 FE the USB link goes dead after the phone has sat idle
  for a few minutes: a copy then hangs and `adb devices` shows `offline`.
  Unplug and replug the cable, keep the screen on, and install straight
  away. Copying first and installing second also works and fails faster:
  `adb push <apk> /data/local/tmp/a.apk`, then
  `adb shell pm install -r /data/local/tmp/a.apk`.
- **File transfer:** copy `app-debug.apk` to the phone (cable, Drive, e-mail)
  and open it. Android asks you to allow installs from that source once.

It is a debug-signed build for personal use, so no Play Store is involved.
Installing a newer build over it keeps your data, because `-r` replaces the
app and IndexedDB is kept.

**Which build is on the phone?** The bottom of **Settings** shows the
version — `0.1.0 (412)` is package.json's version and the number of commits
the build was made from. The same number is the APK's `versionCode`, so a
newer build always installs over an older one. (Android refuses to go
*back* to an older build over a newer one; uninstalling first would delete
the data, so export before trying that.)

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

A second net: once a week the app writes a full backup by itself to
`Documents/AstralSync/` on the phone (the newest three are kept), where a
file manager or Drive's folder backup can reach it. It contains birth data,
so the switch is in **Settings → Your data** if you would rather it did not.
If the saved data ever cannot be read, the app says so on start and offers
to export what is there, restore a backup, or start empty — it never
silently replaces it.

## What the app does on a phone

- **Back** closes whatever is open (search, a sheet, a zoomed wheel), then
  walks back through the pages, then goes to Today, and only then leaves —
  to the home screen, without quitting.
- **Bottom tabs** — Today, Profiles, Calendar, Journal, More — and a search
  button in the header. Swipe sideways to move between a profile's tabs;
  pinch or double-tap the chart wheel to zoom it.
- **Today** opens on *Your day*: the transits to the chart marked as yours,
  your personal numbers, the day's AI brief (one tap, or automatically if
  you switch that on) and a note field that saves straight to the journal.
- **Notifications** (Settings → Notifications): a morning summary of the
  day's exact transits, scheduled on the phone for the next two weeks each
  time the app is opened. Nothing is sent anywhere.
- **Long-press the app icon** for three shortcuts: a new journal note,
  today's transits, the sky now.
- **Export, share and print** go through Android's own share sheet and print
  dialog.
- The **AI key** is encrypted with a key held in the Android Keystore and is
  left out of the phone's cloud backup.

The custom AI providers (an OpenAI-compatible server, Ollama) are offered in
the PC app only: the phone app cannot call plain-http addresses on the home
network.

### Checked on the phone, and not

Checked on a Galaxy S20 FE (Android 13) on 1 December 2026, build
0.1.0 (249), driven over USB: an update over the first build keeps the
data; Back closes the keyboard, then the search sheet, then walks back to
Today, then puts the app in the background without ending it; the status
and navigation bars take the theme's colours and the bottom tabs sit clear
of the system buttons; the three icon shortcuts are registered and an
`astralsync://` link opens its screen; the weekly backup file appears in
`Documents/AstralSync`; the encrypted key store file is created; the
Hebrew interface, the chart wheel, the degree block, the table of essential
dignities and the Reading render correctly.

Still not checked, because they need a person at the phone: the
notification permission prompt, a scheduled summary arriving and opening
the right page; the print dialog; whether a cancelled share is told apart
from a finished one; swiping between tabs and pinching the wheel with real
fingers; an icon shortcut from a cold start; the "Your day" card with a
chart marked as yours.

## Language

**Settings → Language → עברית** switches the whole interface to Hebrew,
right-to-left. Readings, forecasts and chat are then written in Hebrew too.
Text already generated in English stays available when you switch back.

Most of the written interpretation library is in Hebrew as well: everything
the natal Reading, the Numerology tab, the Transits tab and *Your day* show
(1,453 entries, including the decans, the fixed stars and the nakshatras).
The synastry, composite, cycles and moon-phase texts are still English and
appear in English, entry by entry, until they are translated.
