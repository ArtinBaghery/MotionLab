# MotionLab

Two motion-controlled browser experiments built with JavaScript, Canvas 2D and MediaPipe Holistic.

[Open Crystal Orbit](https://artin-orbit-hand-studio.scholarlypaper1.chatgpt.site/) · [Play Jet Run](https://artin-orbit-hand-studio.scholarlypaper1.chatgpt.site/flight.html)

## Crystal Orbit

Move an open palm to position the faceted diamond. Pinch your thumb and index finger and trace an arc to rotate it. Raise both hands above your shoulders to brighten its orbital rings. Drag to rotate without a camera, or focus the canvas and use the arrow keys to move. The camera panel shows visible mouth and body movements.

## Jet Run

Enable the camera with your shoulders and steering hand in view, then choose **Launch jet**. Move one hand sideways to bank between paired beacons. Hold a fist briefly and open it to boost. Open-water sectors have no gates. Nitro lasts 1.65 seconds and is available again five seconds after ignition.

Use the left/right arrows, A/D, or drag across the scene for manual steering. Press Space or the Nitro button to boost. Distance earns one point per five course units, and each gate adds 100 points. Missing a gate ends the flight. The best completed score is stored in this browser.

## Local setup

From the directory containing index.html, run:

```sh
python -m http.server 8000
```

Open http://localhost:8000. Camera access requires browser permission and HTTPS or localhost. The GitHub edition downloads the pinned MediaPipe Holistic 0.5.1675471629 runtime from jsDelivr when the camera is enabled. The hosted studio bundles the model locally. Frames are processed in the browser. The manual controls work without loading the tracking model.

## Source

- index.html and scene.js — crystal geometry, projection and orbital lighting
- flight.html and flight.js — course generation, flight controls, scoring and rendering
- vision.js — camera lifecycle, landmarks and hand input
- style.css and flight.css — responsive layouts and controls
