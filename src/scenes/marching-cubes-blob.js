import * as THREE from 'three';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

let renderer = null;
let scene = null;
let camera = null;
let composer = null;
let bloom = null;
let mc = null;
let material = null;
let satellites = null;
let beatRings = null;
let lastBeatSeen = 0;
let sceneStartTime = 0;
let keyLight = null;
let fillLight = null;

export function init({ layers }) {
  const canvasEl = layers.webgl;
  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 1);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.08);

  camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 30);
  camera.position.set(0, 0, 6.5);

  scene.add(new THREE.AmbientLight(0xffffff, 0.15));
  keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
  keyLight.position.set(2, 3, 4);
  scene.add(keyLight);
  fillLight = new THREE.DirectionalLight(0xaaccff, 0.5);
  fillLight.position.set(-3, -1, 2);
  scene.add(fillLight);

  // resolution 28 — 28³ = 21,952 cells (vs 36³ = 46,656, vs 48³ = 110k)
  // disable UVs and colors — we don't use them, saves attribute-buffer writes per frame
  const resolution = 28;
  material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.55,
    roughness: 0.24,
    envMapIntensity: 1.0,
  });
  mc = new MarchingCubes(resolution, material, false, false, 100000);
  mc.scale.set(2.6, 2.6, 2.6);   // smaller blob → more clearance from camera
  mc.isolation = 80;
  scene.add(mc);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // bloom radius 0.7 → 0.40: narrower blur means kernel doesn't sample as
  // many off-canvas (black) texels, removes the dark border artifact.
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.40, 0.55);
  composer.addPass(bloom);

  satellites = [];
  for (let i = 0; i < 8; i += 1) {
    satellites.push({
      phase: (i / 8) * Math.PI * 2,
      speed: 0.6 + Math.random() * 0.9,
      radius: 0.32 + Math.random() * 0.14,
      tilt: Math.random() * Math.PI,
      strength: 0.4 + Math.random() * 0.3,
    });
  }
  beatRings = [];
  lastBeatSeen = 0;
  sceneStartTime = performance.now();
}

export function resize({ width, height }) {
  if (!renderer) return;
  renderer.setSize(width, height, false);
  composer.setSize(width, height);
  camera.aspect = width / Math.max(1, height);
  camera.updateProjectionMatrix();
}

export function draw(timeStamp, palette, state) {
  if (!renderer) return;
  const f = state.features;
  const tSec = (timeStamp - sceneStartTime) * 0.001;

  // detect new beat — spawn ring of 6 expanding satellite blobs
  if (state.lastBeatAt && state.lastBeatAt !== lastBeatSeen) {
    beatRings.push({ spawnAt: tSec, strength: 0.7 });
    lastBeatSeen = state.lastBeatAt;
    if (beatRings.length > 6) beatRings.shift();
  }
  // cull expired beat rings (>1.5s old)
  for (let i = beatRings.length - 1; i >= 0; i -= 1) {
    if (tSec - beatRings[i].spawnAt > 1.5) beatRings.splice(i, 1);
  }

  // ---- build the implicit field ----
  mc.reset();

  // central blob — bass-pumped strength, breathes
  const breath = 1.0 + Math.sin(tSec * 1.2) * 0.05;
  const beatNorm = Math.min(state.beatPulse, 1.5) / 1.5;
  const centerStrength = 0.95 + f.bass * 0.6 - beatNorm * 0.2;
  mc.addBall(0.5, 0.5, 0.5, centerStrength * breath, 1.2, 0xffffff);

  // orbital satellites — bass widens orbits, mid speeds them up.
  // clamp orbit radius to 0.38 so balls stay safely inside the [0,1] mc domain
  // (otherwise scale 2.6 maps them outside the domain → blob extends toward
  // the camera and clips the near plane = 穿模 artifact).
  for (let i = 0; i < satellites.length; i += 1) {
    const sat = satellites[i];
    const phase = sat.phase + tSec * sat.speed * (1.0 + f.mid * 0.8);
    const radius = Math.min(0.38, sat.radius * (1.0 + f.bass * 0.4));
    const cx = 0.5 + Math.cos(phase) * radius;
    const cy = 0.5 + Math.sin(phase) * radius * Math.cos(sat.tilt);
    const cz = 0.5 + Math.sin(phase) * radius * Math.sin(sat.tilt);
    const strength = sat.strength * (0.7 + f.high * 0.6);
    mc.addBall(cx, cy, cz, strength, 1.1, 0xffffff);
  }

  // beat ring satellites — 6 balls per ring, expanding outward
  for (let r = 0; r < beatRings.length; r += 1) {
    const ring = beatRings[r];
    const age = tSec - ring.spawnAt;
    const ringR = 0.05 + age * 0.18;
    const fade = Math.max(0, 1 - age / 1.5);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2 + age * 0.6;
      const cx = 0.5 + Math.cos(a) * ringR;
      const cy = 0.5;
      const cz = 0.5 + Math.sin(a) * ringR;
      if (cx > 0.05 && cx < 0.95 && cz > 0.05 && cz < 0.95) {
        mc.addBall(cx, cy, cz, ring.strength * fade, 1.0, 0xffffff);
      }
    }
  }

  mc.update();

  // ---- material color follows palette ----
  const colA = new THREE.Color(palette.accentA);
  const colB = new THREE.Color(palette.accentB);
  material.color.copy(colB).lerp(colA, f.bass * 0.6 + beatNorm * 0.4);
  material.emissive = new THREE.Color(palette.accentC).multiplyScalar(f.high * 0.3 + beatNorm * 0.15);

  // section drives bloom + roughness (chorus = glossier reflections)
  bloom.strength = 0.4 + state.sectionEnv * 0.55 + beatNorm * 0.5;
  material.roughness = 0.18 + (1 - state.sectionEnv) * 0.12;

  // gentle rotation
  mc.rotation.y = tSec * 0.18;
  mc.rotation.x = Math.sin(tSec * 0.3) * 0.15;

  // camera drift + gentle bass-driven pull-in (was 0.7 → 0.3 to keep margin
  // from the blob bounding box so we never enter the mesh)
  camera.position.x = Math.sin(tSec * 0.25) * 0.6;
  camera.position.y = Math.cos(tSec * 0.2) * 0.4;
  camera.position.z = 6.5 - f.bass * 0.3;
  camera.lookAt(0, 0, 0);

  composer.render();
}

export function destroy() {
  if (!renderer) return;
  scene.remove(mc);
  mc.material.dispose();
  if (keyLight) scene.remove(keyLight);
  if (fillLight) scene.remove(fillLight);
  composer.dispose();
  renderer.dispose();
  renderer = null;
  scene = null;
  camera = null;
  composer = null;
  bloom = null;
  mc = null;
  material = null;
  satellites = null;
  beatRings = null;
  keyLight = null;
  fillLight = null;
}
