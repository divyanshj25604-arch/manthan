# Manthan: handoff notes

Android app (minSdk 26, targetSdk 34). A daily, finite set of learning pieces instead of an endless feed. The interface is Preact in a WebView; Java supplies networking, audio service, reminder, share target, files.

## Commands
- `bash scripts/setup.sh` once, then `npm test`, `npm run sim`, `python3 tests/e2e.py` (needs Playwright), `npm run apk`.
- Signing: `KEYSTORE=signing/release.jks npm run apk` (password in `signing/README.txt`). Updates must use the same key. Never commit `signing/`.

## Map
- `web/src/data/`: subjects, 86 sources, 77 timeless pieces, 11 tracks. Edit content here.
- `web/src/core/`: pure logic, unit tested. `rank.js` scores and composes the day; `parse.js` reads feeds that may be cut off; `sync.js` finds and refreshes them; `progress.js` handles recall and streaks.
- `core/notify.js` decides reminder times and words; `ReminderReceiver.java` only shows them.
- `web/src/ui/motion.js`: every animation. Transform and opacity only.
- `web/src/store.js`: all state and actions. `native.js`: the only file that talks to Android. `audio.js`: podcasts.
- `web/src/ui/`: screens. `styles.css`: colours are variables at the top.
- `android/app/src/main/java/app/manthan/`: MainActivity, Net, PlayerService, ReminderReceiver.

## Publishing
`gh auth login`, then `bash scripts/publish.sh public`. It creates the repo, stores the signing key as a secret, pushes and tags a release. Raise versionCode and versionName in AndroidManifest.xml for each release.

## Rules to keep
- Opening something, or time spent, must never raise a score. Only finishing, notes, saves and recall do.
- No infinite scroll, no Shorts, one extra helping a day.
- Every Native call carries the page token, because the YouTube frame can see the bridge.
- `dalvik-exchange` is the dexer: Java 8 syntax, no lambdas.

## Not verified yet
- Never run on a physical phone. Check first: YouTube playback, audio with the screen off, notification controls, reminders (Settings has a test button; also after a reboot).
- Most feed addresses were not opened from the build machine. In Settings, Sources lists any that fail.
