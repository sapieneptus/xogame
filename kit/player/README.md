# Player: the offline Android app that plays one game

A thin shell around Android's built-in web view. It carries one game inside itself and plays it full screen with no network at all. Kids never see a browser, address bar or links.

## Get the APK (no computer tools needed, works from an iPad)
1. On GitHub open **Actions → Player APK**, pick the newest green run (or press **Run workflow** to build a different game folder).
2. Under **Artifacts** download `player-game-debug-apk` (the starter game) or `player-perf-lab-debug-apk` (the speed test). It is a zip with one `.apk` inside.

## Put it on a Fire tablet
1. Fire tablet: **Settings → Security & Privacy → Apps from Unknown Sources**, allow your file app or Silk (menu names vary by Fire OS version).
2. Get the `.apk` onto the tablet: open the GitHub download link in Silk, or email it to yourself, or use a USB cable. Unzip first if it is still a zip.
3. Open the `.apk` and tap **Install**, then **Open**.
4. **Updating:** uninstall the old copy first. Each CI run signs with a fresh throwaway debug key, so Android refuses to install over an older build.

## What to expect
- Landscape, full screen, screen stays on. Swipe from a screen edge shows the system bars for a moment; they hide again.
- Back button and Back gesture do nothing.
- **Grown-up exit: press and hold the top-left corner (a square about 1 cm / 96 dp) for 2 seconds.** The app closes. Touches in that corner still reach the game.
- The Perf Lab build has its own icon name ("Perf Lab") and app id, so it installs next to the game.
- The app has no icon artwork yet (default Android icon).

## Build inputs
| Input | Default | Meaning |
|---|---|---|
| `game_dir` / `-PgameDir` | `kit/web/starter` | Game folder to bundle. `kit/web/kit/kit.js` is added if the folder has no `kit/kit.js`. Tests are left out. |
| `-Pperf=true` | off | Also vendors PixiJS 7.4.2 (from npm) as `vendor/pixi.min.js`. The CI "perf-lab" build uses this with `spike/web_perf`. |
| `-PplayerLabel`, `-PappId` | Game, `io.xogame.player` | Name under the icon, Android package id. |
| `pin_screen` / `-PpinScreen=true` | off | Experimental screen pinning, see below. |

Local build (needs the Android SDK, JDK 17, Gradle 8.9): `gradle -p kit/player assembleDebug -PgameDir=kit/web/starter`. Staging alone: `kit/player/tools/stage-game.sh <game_dir> <out_dir> [--perf]`.

## Fire perf numbers
Install the **Perf Lab** APK, open it, tap Sprite storm → "Auto test: all renderers" (about 2 minutes), then Drag board with 2-3 fingers, then Platformer with "Spawn 50 enemies" once or twice. Press **Copy results** and paste it back, with the Fire model and Fire OS version. Repeat plugged in and on battery. PixiJS rows work offline because it is bundled; the page's two web fonts do not load (system fonts are used), which does not affect the numbers. More in `spike/web_perf/README.md`.

## How it locks things down
- **No INTERNET permission** in the manifest (CI fails if it ever appears).
- The game loads from the app's own files through `WebViewAssetLoader`, at the fake address `https://appassets.androidplatform.net/assets/game/`, so `fetch`, audio and modules work.
- `UrlPolicy` allows only that address (plus `data:` and `blob:` made by the page). Everything else, navigation or sub-resource, is cancelled or answered with an empty 403. Unit tests in `app/src/test` cover look-alike hosts, `user@host` tricks, other ports, `file:`, `intent:` and so on.
- No file chooser, downloads, popups, permission prompts (camera, microphone, location), long-press menu, text selection, zoom or overscroll pull. Audio autoplay is allowed (games still need one touch before browsers unlock Web Audio, which the kit already handles).

## Choices made (change if you disagree)
- **Plain WebView, not a Trusted Web Activity.** A Trusted Web Activity opens a hosted web page in Chrome, which needs a network and a browser; the point here is neither.
- **Screen pinning is off by default.** Without device-owner setup Android can only *pin* (the user confirms a prompt, and Back + Overview held together unpins), not fully lock. Turn on with the `pin_screen` input to try it.
- Java, not Kotlin, and no AndroidX beyond `webkit` 1.12.1. Android Gradle Plugin 8.7.3, Gradle 8.9, compile/target SDK 34, minimum SDK 22 (Fire OS 5).

## Verified vs unverified
Verified: the URL allow-list logic (runs as a plain Java check and as unit tests in CI); the staging script; see the pull request for CI results.
**Unverified (no device was available):** that the app installs and runs on any Fire tablet; WebView version and ES-module support on older Fire OS; immersive mode and the system-bar swipe on Fire OS; Back gesture interception on Fire OS 8; screen pinning on Fire OS; whether Amazon Kids profiles can add or launch a sideloaded app (they may only show apps a parent adds in the Parent Dashboard); multi-touch and audio behaviour on the Fire's WebView.
