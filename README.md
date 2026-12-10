# N-Alpha — Gesture Interactive Game-Based Learning

A browser-based educational prototype for learning numbers through hand-gesture interaction. Learners follow spoken prompts and use webcam-based hand tracking to arrange visual number objects.

## User flow
1. Open `index.html` in a modern browser (or visit the deployed site homepage).
2. Select **Start** and choose a level.
3. Activate the speak control to hear the instruction.
4. Enable gesture tracking and grant webcam permission.
5. Align the displayed numbers using hand movements.
6. Continue through the levels and view the final score.

## Technology
- HTML, CSS and JavaScript
- Three.js for 3D scene rendering
- Handtrack.js for hand detection
- Browser speech synthesis for voice instructions
- TensorFlow.js model assets and SVG digit illustrations

## Repository structure
- `index.html` — project homepage and entry point.
- `first.html` — legacy start screen (now links to the existing level menu).
- `india*.html`, `kerala*.html` — level screens.
- `india*.js` — level-specific interaction scripts.
- `js/fingerpose.js` — gesture-related JavaScript dependency.
- `js/three.js` — Three.js library.
- `image/` — interface images and illustrations.
- `style.css` — page styling.

## Run locally
Open `index.html` in a browser. If webcam access is blocked when opening a local file, serve the folder through localhost or deploy over HTTPS. Allow camera permission when prompted.

## Notes
This is an educational prototype. Camera interaction depends on browser permissions, device hardware and third-party library availability. The repository shares substantial content with the separate `Gesture-Game` repository; compare them before consolidating either project.

## License
No license is currently specified. Review third-party library and asset licenses before redistribution.
