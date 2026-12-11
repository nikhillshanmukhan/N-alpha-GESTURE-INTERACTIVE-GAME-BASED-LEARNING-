# N-Alpha 2.0 — Learn by Moving

N-Alpha is a browser-based number-learning game built around short, playful challenges. Learners practise recognising numbers, counting forward and backward, simple addition and number patterns.

The application is a complete static web app: no build step, package installation or backend server is required.

## Learning activities

### 1. Number Safari
Recognise numbers from 1 to 5 through simple identification challenges.

### 2. Number Builder
Practise number order and early arithmetic, including what comes before or after a number and simple addition.

### 3. Pattern Party
Complete ascending, descending and skip-counting sequences.

Each activity contains five rounds, gives immediate feedback and awards a star for each correct answer.

## Ways to play

- **Mouse:** click a number tile, then click the answer area; or drag a tile into the answer area.
- **Touch:** tap a number tile and then tap the answer area.
- **Hand gestures (optional):** enable the camera, pinch your thumb and index finger over a number tile to pick it up, then release over the answer area. The hand cursor maps to the game panel, uses smoothing to reduce jitter, and uses palm-relative pinch detection with separate pinch/release thresholds. Choose Precise, Balanced or Fast cursor response in the camera controls.

Gesture play uses MediaPipe Tasks Vision loaded from jsDelivr and a hand-landmarker model hosted by Google. It requires a modern browser, internet access, camera permission and a secure context (HTTPS or localhost). If the camera or model cannot load, mouse and touch controls remain available.

## Other features

- Responsive dashboard for desktop, tablet and mobile.
- Three learning paths with five questions each.
- Spoken instructions using the browser Speech Synthesis API.
- Optional hints and speech settings.
- Stars, correct-answer count, accuracy and a daily streak.
- Progress saved locally in the browser using `localStorage`.
- No account, analytics service or external database required.

## Run locally

The camera requires HTTPS or localhost. Do not open the page using a `file://` URL if you want to use gesture mode.

### Option A — Python

From the repository directory, run:

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

### Option B — Node.js

```bash
npx serve .
```

Open the local URL printed by the command.

## Deploy

This is a static website and can be hosted with GitHub Pages:

1. Open the repository's **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select the `main` branch and `/ (root)` folder.
4. Save and wait for the Pages deployment to finish.
5. Open the published HTTPS address and allow camera access if you want to use gesture play.

## Project structure

- `index.html` — application layout and dialogs.
- `styles.css` — responsive interface and visual design.
- `app.js` — activity logic, progress, speech, pointer/touch controls and optional hand tracking.
- `favicon.svg` — application icon.

## Browser support and privacy

Use a recent version of Chrome, Edge, Firefox or Safari. Camera gesture support depends on browser compatibility with WebAssembly, WebGL and MediaDevices.

Camera frames are processed in the browser by the hand-landmark model; this app does not upload or record video. Progress and settings are stored in the current browser's local storage. Clearing browser site data will clear that saved progress.

## Validation

The project is intentionally dependency-light and uses native browser APIs. Test all three activities with mouse/touch first. Then test camera access over HTTPS or localhost on a device with a webcam. Network restrictions, browser permissions or GPU/WebGL support may prevent the optional gesture model from loading.

## License

No license is currently specified. Check the terms for the externally loaded MediaPipe library and hand-landmarker model before redistribution.
