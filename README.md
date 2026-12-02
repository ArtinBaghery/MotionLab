# MotionLab

[Crystal Orbit](https://artinbaghery.github.io/MotionLab/) · [Jet Run](https://artinbaghery.github.io/MotionLab/flight.html)

MotionLab is a pair of webcam-controlled browser experiences by Artin Bagheri, a software engineering student at Cyprus International University.

## Motion camera

Open the page directly in a modern browser, choose **Enable camera** and allow access. Start with one open palm near the middle of the preview. The mirrored skeleton and **Hand tracked** status confirm detection. Hands mode uses a dedicated MediaPipe Hand Landmarker with CPU inference and does not require your face or shoulders in frame. Crystal Orbit starts in **Full body + face** mode. Look toward the camera with relaxed features for twelve tracked frames. The readout can combine smiles, pursed lips, an open mouth, raised brows, closed eyes and left or right winks. Use **Recalibrate neutral face** after changing your position.

The browser downloads pinned MediaPipe runtimes and model files on first use. First use can take a moment. Video inference runs locally. Stop camera releases the camera. If a browser embedded in another app blocks access, open the page directly in Chrome, Edge, Firefox or Safari.

## Jet Run

Move one palm left, right, up or down to steer a three-dimensional jet between skyscrapers with a centered chase camera. Cruise speed rises with flight time, and each ring is farther from the previous one. Five seconds without hand movement end a camera-controlled flight. The next ring glows mint. Later rings glow pink. Your first palm position sets your steering center. Missed rings cost the bonus but let you keep flying.

Close your hand briefly and open it to ignite nitro for 4.5 seconds. Nitro recharges nine seconds after ignition. Each gate earns 100 points, plus one point for every five units flown. The browser remembers the best completed run. Use the arrow keys, WASD, or drag to steer without a camera. Space or the Nitro button boosts.

## Crystal Orbit

Move an open palm to position the diamond. Pinch your thumb and index finger and trace an arc to rotate it. In full body mode, raise both hands above your shoulders to brighten the orbital rings. Drag to rotate or focus the canvas and use the arrow keys to move.

## Run locally

From the repository root, run `python -m http.server 8000` and open http://localhost:8000. Camera access requires HTTPS or localhost.

The flight renderer uses a projected 3D aircraft mesh and depth-sorted rock geometry on Canvas 2D. Tracking dependencies are Google's MediaPipe Tasks Vision 0.10.22-rc.20250304, Hand Landmarker (float16, v1), and MediaPipe Holistic 0.5.1675471629.
