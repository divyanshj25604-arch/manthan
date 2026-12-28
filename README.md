# Manthan

A finite, learning-first alternative to the scroll, for Android. Pick your subjects and how many minutes you have. Each day it chooses a few pieces from 86 hand-picked sources and a library of 77 timeless ones, fills only that time, and stops.

<p><img src="docs/screens/offline-dark.png" width="200" alt="Today, dark"> <img src="docs/screens/time.png" width="200" alt="Choosing daily minutes"> <img src="docs/screens/tracks.png" width="200" alt="Tracks"> <img src="docs/screens/track.png" width="200" alt="One track"></p>

## How the ranking works
1. **Score.** Weighted geometric mean of interest (0.36), trust in the source (0.24), freshness (0.18), time fit (0.14) and depth (0.08). Interest and trust are Beta distributions with a 45-day evidence half-life, sampled once a day (Thompson sampling), so exploration follows uncertainty.
2. **Compose.** Greedy maximal marginal relevance under a time budget: never the same source twice, a cap per subject, one fresh and one timeless piece, unfinished work first, one neglected subject.
3. **Order.** A quick win first, longer pieces in the middle, a strong one last.

It learns from finishing, notes, saves, recall and rejection. Opens and time spent count for nothing.

In a synthetic test (`npm run sim`: 60 simulated people, 45 days), 47% of its picks were finished, against 37% for newest-first and 29% for random. These are simulated tastes, not real users.

## Reminders
The page works out every message and the time window in which it is true (`core/notify.js`); Android only wakes up, shows the message that is true now, or stays silent (`ReminderReceiver.java`). So a reminder names your real next piece without the app running, and never arrives after you have finished.

## Motion and speed
Movement uses transform and opacity, and respects Android's reduced-motion setting. On a CPU slowed six times, the median frame on every measured screen is 16.7 ms (60 fps) and a cold start takes about half a second (`python3 tests/perf.py`, desktop Chromium, not a phone).

## Also inside
In-app YouTube without suggestions or Shorts, podcasts with lock-screen controls, notes brought back at 1, 3, 7, 16, 35 and 90 days, 11 ordered tracks, a share target, backup and restore. No account, tracking or ads; data stays on the phone.

## Build
`bash scripts/setup.sh && npm test && npm run apk`. Pushing a tag such as `v1.1.0` builds, tests and attaches the APK to a GitHub release. There is no server to deploy.

Preact, htm and Motion (MIT), Lucide (ISC), Anek Latin and Mukta by Ek Type (OFL). Colours start from the Pinterest Palette 2026. All content belongs to its publishers and is read from their public feeds and pages.
