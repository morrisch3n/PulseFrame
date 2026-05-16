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
  scene.fog = new THREE.FogExp2(0x000000, 0.07);

  // camera way back — guarantees no part of mc bounding box ever reaches it
  camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 30);
  camera.position.set(0, 0, 8);

  scene.add(new THREE.AmbientLight(0xffffff, 0.2));
  keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(2, 3, 4);
  scene.add(keyLight);
  fillLight = new THREE.DirectionalLight(0xaaccff, 0.55);
  fillLight.position.set(-3, -1, 2);
  scene.add(fillLight);

  // resolution 32 — 32³ = 32,768 cells. Middle ground: smooth silhouette
  // (no visible polygonal edges) while still ~3.4x cheaper than the original 48³.
  // Lower than 28 starts to show facets on the blob outline.
  const resolution = 32;

  // MeshPhongMaterial: specular highlights without PBR cost — bloom picks up
  // the specular pop to create the halo. Sweet spot for quality vs perf.
  material = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    emissive: 0x000000,
    specular: 0xaaaaaa,
    shininess: 70,
  });

  mc = new MarchingCubes(resolution, material, false, false, 100000);
  mc.scale.set(2.0, 2.0, 2.0);
  mc.isolation = 80;
  scene.add(mc);

  // bring bloom back — sharp radius (0.40) avoids the black-border artifact,
  // and at resolution 22 the underlying scene is cheap enough that the bloom
  // multi-pass blur is now the dominant cost (but acceptable).
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // radius 0.50 — softer bloom helps blur the silhouette edge a touch,
  // hides any residual faceting at resolution 32. Still narrower than the
  // original 0.7 so the dark-border artifact stays away.
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.50, 0.55);
  composer.addPass(bloom);

  // 5 orbital satellites (was 8) — fewer addBall calls per frame
  satellites = [];
  for (let i = 0; i < 5; i += 1) {
    satellites.push({
      phase: (i / 5) * Math.PI * 2,
      speed: 0.6 + Math.random() * 0.9,
      radius: 0.30 + Math.random() * 0.10,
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

  // detect new beat — spawn ring of expanding satellite blobs
  if (state.lastBeatAt && state.lastBeatAt !== lastBeatSeen) {
    beatRings.push({ spawnAt: tSec, strength: 0.7 });
    lastBeatSeen = state.lastBeatAt;
    if (beatRings.length > 4) beatRings.shift();
  }
  for (let i = beatRings.length - 1; i >= 0; i -= 1) {
    if (tSec - beatRings[i].spawnAt > 1.4) beatRings.splice(i, 1);
  }

  mc.reset();

  // central blob
  const breath = 1.0 + Math.sin(tSec * 1.2) * 0.05;
  const beatNorm = Math.min(state.beatPulse, 1.5) / 1.5;
  const centerStrength = 0.95 + f.bass * 0.6 - beatNorm * 0.2;
  mc.addBall(0.5, 0.5, 0.5, centerStrength * breath, 1.2, 0xffffff);

  // orbital satellites — clamp orbit radius generously inside [0,1] domain
  for (let i = 0; i < satellites.length; i += 1) {
    const sat = satellites[i];
    const phase = sat.phase + tSec * sat.speed * (1.0 + f.mid * 0.8);
    const radius = Math.min(0.36, sat.radius * (1.0 + f.bass * 0.4));
    const cx = 0.5 + Math.cos(phase) * radius;
    const cy = 0.5 + Math.sin(phase) * radius * Math.cos(sat.tilt);
    const cz = 0.5 + Math.sin(phase) * radius * Math.sin(sat.tilt);
    const strength = sat.strength * (0.7 + f.high * 0.6);
    mc.addBall(cx, cy, cz, strength, 1.1, 0xffffff);
  }

  // beat rings — 4 balls per ring (was 6), tighter expansion
  for (let r = 0; r < beatRings.length; r += 1) {
    const ring = beatRings[r];
    const age = tSec - ring.spawnAt;
    const ringR = 0.05 + age * 0.14;
    const fade = Math.max(0, 1 - age / 1.4);
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + age * 0.6;
      const cx = 0.5 + Math.cos(a) * ringR;
      const cy = 0.5;
      const cz = 0.5 + Math.sin(a) * ringR;
      if (cx > 0.1 && cx < 0.9 && cz > 0.1 && cz < 0.9) {
        mc.addBall(cx, cy, cz, ring.strength * fade, 1.0, 0xffffff);
      }
    }
  }

  mc.update();

  // ---- color from palette ----
  const colA = new THREE.Color(palette.accentA);
  const colB = new THREE.Color(palette.accentB);
  const colC = new THREE.Color(palette.accentC);
  material.color.copy(colB).lerp(colA, f.bass * 0.6 + beatNorm * 0.4);
  // emissive lift gives bloom more signal to pick up on beat/high
  const emisStrength = f.high * 0.25 + beatNorm * 0.20 + state.sectionEnv * 0.15;
  material.emissive.copy(colC).multiplyScalar(emisStrength);

  // bloom strength tracks beat + section — chorus = brighter halo
  bloom.strength = 0.55 + beatNorm * 0.55 + state.sectionEnv * 0.45;

  // rotation
  mc.rotation.y = tSec * 0.18;
  mc.rotation.x = Math.sin(tSec * 0.3) * 0.15;

  // camera drift — no bass dolly to keep clipping margin
  camera.position.x = Math.sin(tSec * 0.22) * 0.5;
  camera.position.y = Math.cos(tSec * 0.18) * 0.3;
  camera.position.z = 8;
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
