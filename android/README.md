# Reelfren Android APK Project

Native Kotlin Android WebView wrapper (`net.reelfren.app`) with built-in multi-server switching.

## Configured Servers (8)

- **Reelfren (Primary)**: https://reelfren.net
- **DramaBox**: https://dramabox.dramafren.org
- **MobiflixHub**: https://temp.mobiflixhub.workers.dev/#home
- **NetOut**: https://netout-app.pages.dev/home
- **DuloTV**: https://dulotv.online
- **GeminiFlix**: https://geminiflix.tuklasph.com/index.html
- **NetPlex**: https://netplex.fun
- **CineJoy**: https://cinejoymovies.org/home

## Included Protections & Capabilities

- **Multi-Server Switcher**: Switch between all 8 configured servers natively inside `MainActivity.kt` (`ServerRegistry.kt`), with automatic host allowlisting in `RedirectGuard.kt` and `AdDomainBlocker.kt`.
- **Push Notifications**: Firebase Cloud Messaging (`ReelfrenMessagingService.kt`) + Android 13+ `POST_NOTIFICATIONS` permission + deep-link WebView routing.
- **Pop-Up & Pop-Under Blocking**: Disabled `setSupportMultipleWindows`, hardened `onCreateWindow`, and `window.open` interception.
- **Ad Domain Blocking**: 75 known ad/tracker/popunder domains blocked at `shouldInterceptRequest` with HTTP 204 empty responses.
- **Dynamic Ad Removal**: Injected `shield_engine.js` strips ad iframes and dynamic containers in real time.
- **Redirect Guard**: Blocks off-site ad redirects, non-HTTP app hijacks (`intent://`, `market://`), and rapid automatic redirect loops while allowing all configured servers.
- **Tracking Parameter Stripper**: Strips 38 tracking keys (`utm_*`, `fbclid`, `gclid`, etc.) before loading pages.
- **Fake Notification Removal**: Blocks deceptive browser notification prompts and scareware overlays.
- **Clickjacking Detection**: Scans high `z-index` transparent overlays (`>= 60%` viewport coverage) and strips pointer hijacks.
- **Login & CAPTCHA Compatibility**: Persistent `CookieManager` + third-party cookies + 33 allowlisted auth/CAPTCHA domains (Cloudflare Turnstile, reCAPTCHA, hCaptcha, Google/Apple/Discord OAuth).
- **Performance Optimization**: `requestAnimationFrame`-batched `MutationObserver` throttled at `120ms`.

## Option 1: Build the APK in the Cloud (No Android Studio Needed)

1. Extract this ZIP and push it to a new GitHub repository.
2. Open the **Actions** tab on GitHub and run **Build Reelfren Android APK**.
3. Download the compiled `.apk` file from the workflow **Artifacts** section and install it on your Android device.

## Option 2: Build Locally in Android Studio or CLI

1. Open the extracted folder in **Android Studio (Ladybug or newer)**.
2. Wait for Gradle Sync to finish.
3. Click **Build > Build Bundle(s) / APK(s) > Build APK(s)** (or run `gradle assembleDebug` in terminal).
4. Locate your APK at `app/build/outputs/apk/debug/app-debug.apk`.

## Enabling Firebase Cloud Messaging (Push Notifications)

The project compiles out-of-the-box without Firebase credentials. To enable live remote push notifications:
1. Create a Firebase project in the Firebase Console and register Android package `net.reelfren.app`.
2. Download `google-services.json` and place it inside `app/google-services.json`.
3. Rebuild the APK — `app/build.gradle.kts` automatically applies the Google Services plugin when the file is detected.
