# PulseFrame

PulseFrame is a browser-based live visuals engine for audio-reactive performances and experiments. It listens to either a live audio input or a test audio file, analyzes the signal in real time with the Web Audio API, and renders animated scenes on an HTML canvas.

The project is intentionally lightweight: no build step, no framework, and no backend. It can be deployed as a static site on GitHub Pages or any HTTPS static host.

## Overview

PulseFrame is structured as a single-page visual performance app with a separate guide page:

- `index.html`: main live performance UI
- `instructions.html`: usage guide for live input and visual controls
- `styles.css`: visual system and responsive layout
- `app.js`: audio engine, UI wiring, scene director, and canvas renderer

## Features

- Real-time audio-reactive visuals using microphone, line-in, interface, or loopback input
- Audio file playback mode for testing loops without external hardware
- Multiple visual scenes with manual selection or automatic scene switching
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
  E --> G["Auto scene director"]
  F --> G
  G --> H["Canvas scene renderer"]
  H --> I["HUD + overlays + fullscreen output"]
  J["Keyboard / UI controls"] --> G
  J --> H
```

## Main Code Organization

### 1. DOM and configuration

At the top of `app.js`, the app collects DOM references into a single `ui` object and defines:

- `sceneNames`: scene id to label mapping
- `scenePool`: scene ids available to the auto director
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

Those features drive both scene animation and scene selection.

### 3. Beat detection and BPM estimation

Beat detection is based on dynamic energy plus spectral flux, not on track metadata. The flow is:

- energy history builds a moving baseline
- current energy is compared against a dynamic threshold
- positive spectral change (`flux`) is used as a second gate
- beat intervals are smoothed and normalized into a stable BPM estimate

This makes the visuals react to real signal changes without requiring track metadata.

### 4. Scene director

The scene system supports:

- manual scene locking
- `AI Director` auto mode
- shuffle mode
- prompt-based styling

In auto mode, `chooseSceneFromFeatures()` scores scenes against current audio features. For example:

- bass-heavy material favors `Bass Forge` or `Pulse Tunnel`
- mid-heavy material favors `Wave Ribbon`
- transient/high-frequency material can favor `Particle Storm`
- mixed/high-motion passages can favor `Spectrum Flux` or `Mercury Lattice`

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

Each visual mode is implemented as its own draw function, such as:

- `drawPulseTunnel()`
- `drawParticleStorm()`
- `drawWaveRibbon()`
- `drawOrbitalBloom()`
- `drawBassForge()`
- `drawSpectrumFlux()`
- `drawMercuryLattice()`

This makes the renderer easy to extend: add a scene function, register it in `sceneNames` and `scenePool`, then route it in `drawActiveScene()`.

### 6. Interaction layer

Live interaction is handled through:

- control panel events in `bindEvents()`
- keyboard shortcuts in `handleKeydown()`
- fullscreen toggling in `toggleFullscreen()`

## Scene List

- `Pulse Tunnel`
- `Particle Storm`
- `Wave Ribbon`
- `Orbital Bloom`
- `Bass Forge`
- `Spectrum Flux`
- `Mercury Lattice`

## File Structure

```text
.
├── app.js
├── index.html
├── instructions.html
├── README.md
└── styles.css
```

## Running Locally

Because live audio permissions are more reliable on secure or local HTTP origins, use a local server instead of opening the files directly with `file://`.

Example:

```bash
python3 -m http.server 8000
```

Then open:

- `http://localhost:8000/index.html`
- `http://localhost:8000/instructions.html`

## Deployment

This project is static and can be deployed directly to:

- GitHub Pages
- Netlify
- Vercel static hosting
- any HTTPS web server

For live input mode, deploy over HTTPS so browser media permissions work correctly.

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
- Replace heuristic scene scoring with a more advanced director
- Save presets for palettes, moods, and control settings
- Add OSC, DMX, or lighting sync integrations
- Add recording/export support for rendered visuals

## Contributing

Contributions are welcome. See `CONTRIBUTING.md` for development setup, testing expectations, and pull request guidelines.

## Security

Please review `SECURITY.md` before reporting sensitive issues.

## License

This project is licensed under the MIT License. See `LICENSE` for details.
