# Swing Check (phone app)

A web app you open on your phone at the range. Pick or film a swing video and it:

1. Tracks the golfer with an on-device pose model (MediaPipe, runs in the browser; the video never leaves the phone).
2. Finds P1-P10 automatically from the hand path (`js/events.js`).
3. Draws the plane lines measured at address: red = shaft plane, yellow = shoulder plane (ball to base of neck), cyan = hip line behind the backside.
4. Runs checks and gives plain-English feedback with a drill (`js/feedback.js`): hip line (early extension), head height, hands at the top, P6 delivery, tempo (slow-motion clips only).
5. Saves each swing (P1-P10 images, numbers, feedback) on the phone so you can look back by golfer.

## Speed

- The tracker (about 24 MB unpacked, less over the network) starts downloading the moment the app opens, with a percentage on the home screen. It is kept in the browser's Cache Storage, so later opens are instant and work offline. If the graphics chip stalls on start-up, it falls back to the processor.
- The app's own files are kept by a service worker (`sw.js`): served from the phone first, refreshed in the background.
- A video is read in one play-through at the speed this phone can keep up with, then any skipped frames between the top and the follow-through are filled in by seeking.
- Add it to the Home Screen on iPhone; Safari can clear a website's saved files after about a week without a visit.
- History lives on the phone (IndexedDB). "Export history" saves everything to one file; "Restore from backup" loads it back.

Code layout follows measure, then score, then advise: `extract.js` (video + pose), `events.js` (P1-P10), `measure.js` (lines and numbers), `feedback.js` (advice), `render.js` (images), `store.js` (history), `app.js` (screens).

## Filming

Down the line: camera at hand height, behind the hands, pointing at the target, whole body and ball in frame, one swing per clip. Slow motion gives sharper P5-P8 and enables the tempo check.

## Run locally

```sh
cd app && python3 -m http.server 8000   # then open http://localhost:8000
node app/test/events.test.mjs           # P1-P10 picks vs frames picked by eye on 3 swings
```

It is published with GitHub Pages by `.github/workflows/pages.yml` on every push to `main`.

## Third-party

`vendor/mediapipe/` holds MediaPipe Tasks Vision 1.3.0 and the pose_landmarker_full model, both Apache-2.0 (see `vendor/mediapipe/LICENSE`).
