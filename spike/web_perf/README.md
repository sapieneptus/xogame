# Perf Lab: is web fast enough for our games?

One self-contained page (`index.html`) that measures, on a real device, how much a web game can draw and move before it stutters. The question behind it: is HTML + canvas (what `kit/web/kit/kit.js` uses today) weaker than a native engine for our kind of game, and does WebGL (PixiJS) fix that if so?

## What it measures
Every tab shows live FPS (frames per second) and **p95 frame time** (95% of frames were at least this fast; a high p95 with good FPS means visible hitches). The header shows the device line: user agent, screen size, devicePixelRatio, measured refresh rate, GPU name.

1. **Sprite storm**: 100 to 100,000 moving, rotating sprites (coloured shapes plus a small textured sprite). Three renderers: Canvas 2D (what the kit uses), PixiJS sprites (WebGL, normal scene graph), PixiJS particles (WebGL, `ParticleContainer`, the best case). "Auto test" raises N until the frame rate falls under the pass line, then narrows in twice, and reports the highest N that held it (about 5-10% resolution). The pass line is 55 FPS on a 60 Hz screen and about 92% of the refresh rate on faster screens (110 FPS on 120 Hz); it is printed with each result. "at least N" means the 100,000 cap was reached without failing.
2. **Drag board**: 200 draggable tiles with snap targets, mouse or multi-touch. Reports FPS while dragging; "Simulate 5 fingers" gives a repeatable 8 s run.
3. **Platformer**: running and jumping with arcade physics and a scrolling camera; touch buttons or keyboard; "Spawn 50 enemies" (press repeatedly) adds enemies that all run physics every frame; "Autoplay" runs the level by itself so you can watch the numbers hands-free.

"Copy results" produces a short plain-text summary to paste back. The page collects no personal data and makes no network calls except loading PixiJS 7.4.2 and two fonts from public CDNs.

## How to read the numbers
- Target is 55+ FPS on a 60 Hz screen. p95 should be under about 20 ms; over 33 ms means regular visible stutter.
- Compare **max N** between Canvas 2D and PixiJS on the same device. Our kids' games keep under about 300 moving things (see `kit/web/PLAYBOOK.md`), so if Canvas 2D holds several times that on the Fire tablet, web is enough and WebGL is optional.
- Platformer and drag numbers show whether a typical game loop (physics, input, camera) stays smooth, not just raw sprite throughput.
- The refresh rate is estimated as the best median frame time seen so far, so give the page a few seconds before the first auto test. A screen running below 50 Hz (for example in a power-saving mode) gets a pass line of 90% of its rate; turn power saving off for comparable numbers.
- Run each test for at least 10 s; the first seconds on a cold page are noisier.

## What to run
**iPad (Safari):** open the artifact link (or serve this folder, below), tap Sprite storm, then "Auto test: all renderers", wait about 2 minutes with the screen awake. Then do a real drag with 2-3 fingers on Drag board, then Platformer: Spawn 50 enemies once or twice, play for 20 s. Press Copy results and paste the text back.

**Amazon Fire tablet (Silk browser):** same steps. Note the Fire model and Fire OS version when you paste. Run it twice: once plugged in, once on battery, since throttling is the usual surprise.

**Serving locally** (only if you do not use the artifact): `cd spike/web_perf && python3 -m http.server 8000`, then open `http://<computer-ip>:8000/` on the device. PixiJS loads from cdnjs, so the device needs internet for the PixiJS rows; Canvas 2D works offline. If a Pixi row says it could not start, record that too: it is a result.

## Honesty note
Numbers measured in a headless browser in a cloud container are **meaningless**: there is no GPU (WebGL runs in a software rasteriser), the CPU is shared, and the display is virtual. The page was only checked there for "every tab runs without errors and looks right". Only runs on the real iPad and Fire tablet count.

Limits: sprites move and rotate but do not overlap-test; Canvas 2D uses one `setTransform` per sprite, the same pattern as `kit.js`; PixiJS particles do not support per-sprite scale changes at runtime. One run is one sample, so repeat before deciding anything close.

## Results so far
- iPad Pro 13" (2025), inside the Claude app WebView (WebKit, 120 Hz): Canvas 2D 66 fps, PixiJS sprites 92 fps and PixiJS particles about 104 fps at 20,000 sprites (the then-cap, never failed); drag board and platformer with 148 enemies at about 120 fps, p95 9 ms. The "~31 Hz" in that report was a bug in the first refresh-rate estimate, fixed in this version.
- Fire tablet: not yet run.
