# 3D Engine Exploration — Research Notes

> Generated 2026-05-16 during a session where you asked me to explore Babylon.js / PlayCanvas / Three.js alternatives. Two parallel research agents + my own build pass. This is the executive summary you read first; the demos in this folder are the proof-of-concept artifacts.

---

## TL;DR

1. **Bump Three.js 0.165 → 0.184 first.** You're 19 minor versions behind. r184 ships stable `three/webgpu` + `three/tsl` (Three.js Shading Language) + ~20 new postprocessing passes (anamorphic, godrays, SSGI, SSR, motion blur, TRAA, retro/halftone…). This single dep bump covers 80% of the visual territory you'd switch engines to get.

2. **Add Babylon.js only if** you specifically want (a) turnkey `GPUParticleSystem` with built-in attractors / emit-box / sub-emitters, (b) the visual Node Material Editor (drag-and-drop shader graph), or (c) the `LensRenderingPipeline` (cinematic anamorphic / chromatic dispersion). Otherwise Three.js r184 is at rough parity.

3. **Skip PlayCanvas.** It's a full game engine (ECS, physics, asset pipeline). Importing it to use 10% of it is wrong shape for a non-game tool.

4. **Bundle size honest read:** Babylon "core" is ~3.5 MB raw / ~1 MB gzip, Three.js is ~1.2 MB raw / ~300 KB gzip. With surgical imports Babylon can be cut to ~350 KB gzip, but you give up most of the "batteries included" benefit. For PulseFrame's current "fullscreen quad with audio uniforms" base case, Three.js wins ~3× on cold load.

---

## What I built (eight standalone demos in this folder)

| # | File | Engine | Difficulty | What it shows |
|---|------|--------|------------|---------------|
| 1 | `raymarched-tunnel.html` | Three.js | 3 | SDF ray marching — camera flies forward through a procedural twisted petal-tube. **No geometry uploaded**, everything is one fragment shader. Distinct from the radial-2D kaleidoscope: real Z-depth illusion. |
| 2 | `morphing-sphere.html` | Three.js | 3 | High-poly sphere with vertex shader displacement via 3D simplex noise + audio + beat impulse. Bloom + fog. Shows the "audio-reactive 3D blob" archetype done cleanly. |
| 3 | `gpu-lattice.html` | Three.js | 2 | 50,000 GPU points in a structured lattice. Vertex shader does ALL the per-frame deformation (CPU zero work). Bass = radial pump, beat = expanding wave through the field. Shows what scale Three.js Points can hit. |
| 4 | `light-beams.html` | Three.js | 3 | **The "you can see the music" champion** per the research. 36 vertical light shafts on an arc, each one = an FFT band. Concert lighting metaphor reads as music in &lt;2 seconds. |
| 5 | `feedback-echo.html` | Three.js | 2 | Hydra-style temporal accumulator. Each frame samples the previous (zoomed + rotated) and overlays fresh audio primitives. None of PulseFrame's existing scenes do frame feedback — this is an entirely new aesthetic category. |
| 6 | `babylonjs-storm.html` | Babylon.js | 2 | Babylon's `GPUParticleSystem` at 200k particles, with `DefaultRenderingPipeline` for bloom + chromatic aberration. Side-by-side comparison with Three.js — same use case, ~10× less code. |
| 7 | `marching-cubes-blob.html` | Three.js | 2 | Mercury liquid blob (Three.js `MarchingCubes`) with 8 orbital satellites. Beats spawn expanding 6-ball rings that absorb back into the main mass. Topology changes every frame — fundamentally different from any fixed-mesh scene. |
| 8 | `ascii-overlay.html` | Three.js | 1 | Audio-reactive torus knot re-rendered through `AsciiEffect`. Acts as a "style mode" — proves any existing PulseFrame scene could be toggled into ASCII/terminal aesthetic almost for free. |

Each demo: open in browser, click `Mic input` button OR pick an audio file, watch.

---

## Engine comparison (verified versions, 2026-05-16)

| | Three.js r184 | Babylon.js 9.6.2 | PlayCanvas 2.18.1 |
|---|---|---|---|
| WebGPU status | Stable (`three/webgpu` non-experimental in r184) | Production-ready since v6 (2023) | First-class (dedicated `webgpu/` graphics platform) |
| Compute shaders | TSL — `Fn(...).compute(N)` + `instancedArray` (auto-fallback to WebGL2 GPGPU) | `ComputeShader` class, WGSL only, no WebGL2 fallback | Yes, in `src/compute/` |
| Bundle (gzip, minimal scene) | ~300 KB | ~350 KB with surgical imports, ~1 MB with batteries | Heavy (game engine) |
| Particle system | Build from scratch (`BufferGeometry` + custom shader) or community libs | `GPUParticleSystem` — 1M+ particles, attractors, sub-emitters, mesh emission | Has one but editor-centric workflow |
| Postprocessing | r184 ships 20+ passes (bloom variants, anamorphic, SSGI, SSR, godrays, motion_blur, halftone, retro, ASCII…) | `DefaultRenderingPipeline` + `SSAO2Pipeline` + `SSRPipeline` + `LensRenderingPipeline` (api-level toggles) | Through scripts |
| Shader authoring | TSL DSL (`uniform(0).pow(2)`) + raw GLSL | GLSL/WGSL + visual Node Material Editor (NME) | WGSL/GLSL |
| DX for audio uniforms | Excellent — `const bass = uniform(0); bass.value = f.bass;` | Good — `inputBlock.value = ...` | Average |
| Best for PulseFrame | **Primary engine** | Specific use cases (GPU particles, NME workflow) | Skip |

---

## Top picks: what to pull into PulseFrame proper

Ranked by **(impact × visual distinctness from existing scenes) ÷ effort**:

### 1. Anamorphic / Godrays postprocessing as a global "Cinema Mode" toggle 🥇
- **Effort:** ~1 hour
- **Impact:** acts as a style multiplier — toggle it on any existing scene and it looks like a different scene
- **How:** bump Three.js to r184, import `WebGPUAnamorphicPass` (or its WebGL2 equivalent), add to existing EffectComposer of Kaleidoscope + Voxel Field
- **Reference:** `webgpu_postprocessing_anamorphic.html` in Three.js examples

### 2. Light Beam Forest 🥇 (demo 4)
- **Effort:** the demo file is already 80% ready — port into a scene module
- **Impact:** the research agent ranked this #1 for "you can see the music" readability. Concert-lighting metaphor is universally legible
- **How:** drop `src/demos/light-beams.html` logic into a new `src/scenes/light-beams.js` with the same registry contract as Voxel Field
- **Differentiation:** no current scene uses spatial Z-depth + per-band visualization

### 3. Feedback Echo Loop 🥈 (demo 5)
- **Effort:** demo is functional, port to scene module + tune palettes for PulseFrame aesthetic
- **Impact:** brings frame-feedback as a new aesthetic category. Different from anything in current library
- **Concern:** can look "noisy" if not tuned carefully — needs your taste for trail decay rate, hue rotation speed

### 4. Bump Three.js dep + adopt TSL for new scenes 🥈
- **Effort:** half day
- **Impact:** unlocks compute particles (200k+ via vertex shader storage buffers), cleaner uniform-binding code, native bloom variants
- **How:** `npm install three@latest`; gradually migrate one scene to use `three/webgpu` + TSL while keeping WebGL2 fallback

### 5. Babylon.js as a second backend (only if you want the particle storm) 🥉
- **Effort:** 1-2 days to integrate alongside Three.js (multi-engine `backend` field already exists in scene registry — add `"babylon"` alongside `"webgl"` and `"p5"`)
- **Concern:** +1 MB gzip permanent bundle hit if loaded on app start (could lazy-load when a Babylon scene is selected)
- **Win:** the GPUParticleSystem in demo 6 is genuinely hard to replicate at that quality + size in Three.js without significant work

---

## Demo ideas I didn't build but that ranked high

(If you want me to do more in a future session, these are next.)

| Idea | Difficulty | Why interesting |
|---|---|---|
| **Linked Particle Constellation** (Three.js r184 + TSL) | 2 | Near-clone of `webgpu_tsl_vfx_linkedparticles` example. 8k particles connected by procedural quad-strip "links" — looks like a neural net pulsing on the beat |
| **Polyhedron Subdivision Morph** | 3 | Single hero geosphere whose face subdivision level steps on bar boundaries, vertex displacement on beat. Mathematically obvious music-as-geometry mapping |
| **Marching Cubes Bass Blob** | 2 | Three.js ships `MarchingCubes` already; bass pumps central blob radius, treble spawns orbital satellites that merge back in. Mercury-liquid aesthetic |
| **SDF Cathedral / Architectural Fly-Through** | 4 | Camera flies forward through procedural cathedral interior (arches, vaulted ceilings, fractal columns). Strongest "where am I" 3D immersion |
| **ASCII / Halftone Cinematic Overlay** | 1 | Drop-in Three.js `AsciiEffect` over composer chain. Doubles perceived library size — every existing scene gets an instant "monochrome zine" mode |

---

## Practical takeaways for your taste

Looking at the iteration history this session — you reject "too jumpy", "too炸", "too random", "too uniform". The visual patterns you've gravitated to are:

- **Structured** (kaleidoscope: 8-segment radial symmetry; voxel: 28×28 grid)
- **Audio-locked** (each parameter has one obvious audio source)
- **Phrase-aware** (section envelope for verse/chorus differentiation; BPM-locked motion)
- **Single hero metaphor** ("the music is a kaleidoscope", "the music is a spectrum wall")

Based on that, the demos most worth your time when you come back:
- **Light Beam Forest** (most music-readable, structurally clear)
- **Morphing Icosphere** (single hero object, music-as-geometry)
- **Ray-marched Tunnel** (single hero metaphor: "tunnel I'm flying through")

The demos that need a "do I even like this aesthetic" gut check:
- **Feedback Echo Loop** — can feel chaotic, Hydra aesthetic is acquired taste
- **GPU Lattice Field** — risk of "I see a cloud of points moving, where is the music?"
- **Babylon.js Storm** — gorgeous but particles-rain aesthetic is closer to "Particle Storm" in feel, may overlap

---

## Action items proposed for next session

In priority order:

1. **Quick win:** Bump Three.js to r184, add anamorphic/lens-flare post-fx as a per-scene toggle on Kaleidoscope and Voxel Field (1-2 hours)
2. **New scene:** Port `light-beams.html` into `src/scenes/light-beams.js`, integrate into scene registry, tune palette to PulseFrame's existing list (2-3 hours)
3. **Decision:** Decide whether `feedback-echo.html` is your aesthetic — if yes, port; if no, skip. (15-min look)
4. **Optional:** Add Babylon as second backend if you want the 200k-particle storm specifically. Otherwise stay Three.js-only.

---

## Source references

Research agent technical findings:
- Three.js r184 examples list: https://github.com/mrdoob/three.js/tree/dev/examples
- TSL linked particles reference: https://threejs.org/examples/webgpu_tsl_vfx_linkedparticles.html
- Babylon GPUParticleSystem source: https://github.com/BabylonJS/Babylon.js/blob/master/packages/dev/core/src/Particles/gpuParticleSystem.ts
- Babylon Node Material Editor: https://nme.babylonjs.com
- Three.js compute particles example: https://threejs.org/examples/webgpu_compute_particles.html
- Three.js marching cubes example: https://threejs.org/examples/webgl_marchingcubes.html
