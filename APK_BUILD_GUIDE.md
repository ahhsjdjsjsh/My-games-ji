# Hollow Manor — Android APK Build Guide (SL Developers)

This repository includes Capacitor + Android Gradle configuration pre-configured for **landscape orientation** (`sensorLandscape`), immersive fullscreen, and package ID `com.sldevelopers.hollowmanor`.

## Prerequisites (Local / CI Machine with Android SDK)
- Node.js 20+
- JDK 17+
- Android Studio / Android SDK (Compile & Target SDK 35, Min SDK 24)

## Step 1: Point Android WebView to Your Live Server (for Multiplayer)
Because multiplayer uses the Node.js + WebSocket backend (`server.ts`), deploy your server first (e.g., Cloud Run / Render / Railway) and set `server.url` in `capacitor.config.ts` to your HTTPS deployment URL—or bundle offline assets with `npm run build`.

## Step 2: Install Capacitor Android Runtime
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap sync android
```

## Step 3: Build the Android APK
Using Gradle Wrapper (or Android Studio -> **Build > Build Bundle(s) / APK(s) > Build APK(s)**):
```bash
cd android
./gradlew assembleDebug
```
The debug APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`

For a signed Play Store / Release APK:
```bash
./gradlew assembleRelease
```

## Firebase Auth Note for Native Android
Download `google-services.json` from your Firebase Console (`idyllic-antler-33x0l`) for package `com.sldevelopers.hollowmanor` and place it at `android/app/google-services.json` before building if using native Google Sign-In on Android.
