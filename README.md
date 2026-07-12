# PulseFrame

PulseFrame is a browser-based live visuals engine for audio-reactive performances and experiments. It listens to either a live audio input or a test audio file, analyzes the signal in real time with the Web Audio API, and renders animated scenes on an HTML canvas.

The app is fully client-side: no backend and no server-side processing — all audio analysis and rendering happen in the browser. It builds with Vite and uses Three.js (with p5.js available) for the WebGL scenes, and deploys as a static site on GitHub Pages or any HTTPS static host.

> **Status:** actively iterating. The WebGL / 3D scenes in particular are a work in progress and change frequently.

## Overview

PulseFrame is structured as a single-page visual performance app with a separate guide page:

- `src/index.html`: main live performance UI
- `src/instructions.html`: usage guide for live input and visual controls
- `src/styles.css`: visual system and responsive layout
- `src/app.js`: audio engine, UI wiring, scene dispatch, and canvas renderer
- `src/scenes/`: per-scene modules (WebGL / Three.js scenes live here as `init/draw/resize/destroy` exports)

## Features

- Real-time audio-reactive visuals using microphone, line-in, interface, or loopback input
- Audio file playback mode for testing loops without external hardware
- Multiple visual scenes with manual selection, shuffle, and mood-seeded looks
- Palette switching and mood-based style seeding
- On-screen HUD for bass, mids, highs, energy, BPM, volume, flux, and latency
- Keyboard shortcuts for scene switching, fullscreen, and manual beat triggers
- Fullscreen stage mode for projection or live output

## Architecture

The app is built as four cooperating layers:

1. UI layer
   DOM elements in `index.html` expose controls for input source, scene mode, palette, sliders, file transport, and performance actions.

2. Audio analysis layer
   `app.js` creates an `AudioContext`, connects either a `MediaStreamSource` or `MediaElementSource`, and feeds the signal into an `AnalyserNode`.

3. Director/state layer
   Runtime state stores current settings, analyzed audio features, active scene selection, beat history, BPM estimate, and prompt-derived styling state.

4. Rendering layer
   A continuous `requestAnimationFrame` loop renders the selected scene onto the canvas, then applies overlays, text bursts, vignette effects, and HUD updates.

## Runtime Flow

```mermaid
flowchart LR
  A["Live input or audio file"] --> B["AudioContext"]
  B --> C["AnalyserNode"]
  C --> D["Frequency + time-domain buffers"]
  D --> E["Feature extraction<br/>bass / mid / high / energy / flux / rms"]
  E --> F["Beat detection + BPM estimate"]
  E --> H["Canvas scene renderer"]
  F --> H
  H --> I["HUD + overlays + fullscreen output"]
  J["Keyboard / UI controls"] --> H
```

## Main Code Organization

### 1. DOM and configuration

At the top of `app.js`, the app collects DOM references into a single `ui` object and defines:

- `sceneNames`: scene id to label mapping
- `scenePool`: scene ids available to shuffle
- `palettes`: reusable color systems
- `state`: all runtime state for rendering, audio, transport, BPM, and controls

This keeps the app centralized and easy to modify without introducing a framework.

### 2. Audio engine

The audio path is built around:

- `ensureAudioEngine()`
- `connectDeviceInput()`
- `connectFileInput()`
- `disconnectCurrentSource()`
- `refreshAudioDevices()`

The analyzer reads both frequency-domain and time-domain data every animation frame. From those buffers, the app calculates:

- `bass`
- `mid`
- `high`
- `energy`
- `flux`
- `rms`

Those features drive scene animation.

### 3. Beat detection and BPM estimation

Beat detection is based on dynamic energy plus spectral flux, not on track metadata. The flow is:

- energy history builds a moving baseline
- current energy is compared against a dynamic threshold
- positive spectral change (`flux`) is used as a second gate
- beat intervals are smoothed and normalized into a stable BPM estimate

This makes the visuals react to real signal changes without requiring track metadata.

### 4. Scene selection

The scene system supports:

- manual scene locking via the dropdown or number hotkeys
- shuffle mode
- prompt-based styling (mood input seeds scene + palette + sliders)

### 5. Renderer

The main render loop is `renderFrame()`. On each frame it:

1. updates audio features if the engine is running
2. decays the beat pulse
3. selects the active palette and scene
4. draws the background
5. renders the active scene
6. applies overlays and text bursts
7. updates the HUD
8. schedules the next frame

Scenes come in two flavors:

1. **Canvas 2D scenes** (in `app.js`): each is a `drawXxx()` function — `drawPulseTunnel`, `drawParticleStorm`, `drawWaveRibbon`, `drawOrbitalBloom`, `drawBassForge`, `drawSpectrumFlux`, `drawMercuryScene`.
2. **WebGL / Three.js scenes** (in `src/scenes/`): each is its own module with `init / draw / resize / destroy` exports — `shader-kaleidoscope.js`, `marching-cubes-blob.js`, `raymarched-tunnel.js`.

To add a new scene: drop a module under `src/scenes/`, register it in `sceneRegistry` + `sceneNames` + `scenePool` inside `app.js`, then add an `<option>` to the dropdown in `src/index.html`. Backends supported in the registry: `2d`, `webgl`, `p5` (the dispatcher in `drawActiveScene()` calls `switchActiveBackend()` to toggle layer visibility automatically).

### 6. Interaction layer

Live interaction is handled through:

- control panel events in `bindEvents()`
- keyboard shortcuts in `handleKeydown()`
- fullscreen toggling in `toggleFullscreen()`

## Scene List

**Canvas 2D**

- `Pulse Tunnel`
- `Particle Storm`
- `Wave Ribbon`
- `Orbital Bloom`
- `Bass Forge`
- `Spectrum Flux`
- `Mercury Lattice`

**WebGL / Three.js** — _work in progress, actively iterating_

- `Kaleidoscope` — 8-segment fragment-shader symmetry, section-aware brightness, BPM-locked rotation
- `Marching Blob` — mercury-liquid central isosurface with orbital satellites + beat-triggered expanding rings
- `Ray Tunnel` — raymarched shader tunnel driven by audio energy

## File Structure

```text
.
├── src/
│   ├── index.html          # main stage
│   ├── instructions.html   # usage guide
│   ├── styles.css
│   ├── app.js              # audio engine + Canvas 2D scenes + dispatcher
│   ├── scenes/             # WebGL / Three.js scene modules
│   └── demos/              # standalone exploration sketches (dev-only)
├── vite.config.js
├── package.json
├── .github/workflows/deploy.yml   # GitHub Pages auto-deploy
└── README.md
```

## Running Locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

This starts the Vite dev server. Open the URL it prints (usually `http://localhost:5173/PulseFrame/`).

For a production preview:

```bash
npm run build
npm run preview
```

## Deployment

This project is deployed to GitHub Pages via GitHub Actions. Every push to `main` triggers `.github/workflows/deploy.yml` which runs `npm run build` and uploads the `dist/` directory.

For live input mode the deploy must be over HTTPS so browser media permissions work correctly (GitHub Pages provides this by default).

## Recommended Browser Support

- Chrome / Edge: best support for Web Audio and Fullscreen API
- Safari: Web Audio works, but device enumeration behavior is more limited
- Firefox: audio and canvas should work, though device and permission behavior may vary

## Performance Notes

- Use wired audio routing for lower latency
- Disable echo cancellation, noise suppression, and AGC where possible
- Fullscreen mode helps reduce layout overhead during performance
- Closing other heavy browser tabs improves animation stability

## Audio Input Model

PulseFrame does not rely on track metadata. It reacts directly to the incoming audio signal.

Typical setup:

1. Choose `Live Input` to analyze a microphone, interface, or loopback source
2. Or choose `Audio File` to test visuals with a local sound file
3. PulseFrame analyzes frequency balance, energy, flux, and waveform changes
4. Those features drive motion, color, pulses, and scene switching

## Future Extension Points

- Add more scene functions without changing the overall architecture
- Save presets for palettes, moods, and control settings
- Add OSC, DMX, or lighting sync integrations
- Add recording/export support for rendered visuals

## Contributing

Contributions are welcome. See `CONTRIBUTING.md` for development setup, testing expectations, and pull request guidelines.

## Security

Please review `SECURITY.md` before reporting sensitive issues.

## License

This project is licensed under the MIT License. See `LICENSE` for details.
