import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const GRID = 28;
const COUNT = GRID * GRID;
const SPACING = 0.42;
const TAU = Math.PI * 2;

let renderer = null;
let scene = null;
let camera = null;
let composer = null;
let bloomPass = null;
let instancedMesh = null;
let geometry = null;
let material = null;
let rimLightA = null;
let rimLightC = null;
let ambientLight = null;
let dummy = null;
let tmpColor = null;
let whiteColor = null;
let cA = null;
let cB = null;
let cC = null;
let heights = null;
let cameraAngle = 0;

// per-beat ripple state — each ripple expands outward from center
let ripples = null;
let lastBeatSeenAt = 0;

export function init({ layers }) {
  const canvasEl = layers.webgl;
  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x040508, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x040508, 0.038);

  camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  camera.position.set(0, 6, 12);
  camera.lookAt(0, 0, 0);

  ambientLight = new THREE.AmbientLight(0xffffff, 0.18);
  scene.add(ambientLight);
  // two rim lights — colored from palette accentA + accentC
  rimLightA = new THREE.DirectionalLight(0xffffff, 1.2);
  rimLightA.position.set(7, 6, 4);
  scene.add(rimLightA);
  rimLightC = new THREE.DirectionalLight(0xffffff, 0.9);
  rimLightC.position.set(-7, 5, -4);
  scene.add(rimLightC);

  // box columns — fill most of the spacing for near-solid wall feel
  geometry = new THREE.BoxGeometry(0.40, 1, 0.40);
  material = new THREE.MeshStandardMaterial({
    metalness: 0.22,
    roughness: 0.48,
  });

  instancedMesh = new THREE.InstancedMesh(geometry, material, COUNT);
  instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const initialColor = new THREE.Color(0x223344);
  for (let i = 0; i < COUNT; i += 1) {
    instancedMesh.setColorAt(i, initialColor);
  }
  scene.add(instancedMesh);

  // post-processing pipeline: render + bloom
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.55, 0.62);
  composer.addPass(bloomPass);

  dummy = new THREE.Object3D();
  tmpColor = new THREE.Color();
  whiteColor = new THREE.Color(0xffffff);
  cA = new THREE.Color();
  cB = new THREE.Color();
  cC = new THREE.Color();
  heights = new Float32Array(COUNT);
  ripples = [];
  lastBeatSeenAt = 0;
}

export function resize({ width, height }) {
  if (!renderer) return;
  renderer.setSize(width, height, false);
  composer.setSize(width, height);
  bloomPass.resolution.set(width, height);
  camera.aspect = width / Math.max(1, height);
  camera.updateProjectionMatrix();
}

export function draw(timeStamp, palette, state, deltaMs) {
  if (!renderer) return;

  const tSec = timeStamp * 0.001;
  const dt = (deltaMs || 16) * 0.001;

  cA.set(palette.accentA);
  cB.set(palette.accentB);
  cC.set(palette.accentC);
  rimLightA.color.copy(cA);
  rimLightC.color.copy(cC);

  // ---- section + BPM integration ----
  const section = state.sectionEnv;
  // BPM-locked orbit speed: 120 BPM = baseline, slower BPM = slower orbit
  const bpmFactor = state.bpm > 30 ? state.bpm / 120 : 1;
  cameraAngle += dt * 0.18 * bpmFactor;
  const orbitRadius = 12 - state.features.bass * 0.6;
  camera.position.x = Math.sin(cameraAngle) * orbitRadius;
  camera.position.z = Math.cos(cameraAngle) * orbitRadius;
  camera.position.y = 6 + Math.sin(cameraAngle * 0.6) * 0.6;
  camera.lookAt(0, 0.4, 0);

  // section-aware ambient + fog (chorus = brighter, less fog)
  ambientLight.intensity = 0.15 + section * 0.20;
  scene.fog.density = 0.045 - section * 0.012;
  bloomPass.strength = 0.50 + section * 0.55;

  // ---- spawn new ripple when beat fires ----
  if (state.lastBeatAt > 0 && state.lastBeatAt !== lastBeatSeenAt) {
    ripples.push({ startTime: timeStamp, age: 0 });
    lastBeatSeenAt = state.lastBeatAt;
  }
  // ripples: narrower band + slower travel = single clear ring you can follow
  const RIPPLE_SPEED = 4.5;
  const RIPPLE_WIDTH = 1.5;
  const RIPPLE_MAX = (GRID * SPACING) * 0.7;
  ripples = ripples.filter((r) => {
    r.age = (timeStamp - r.startTime) * 0.001 * RIPPLE_SPEED;
    return r.age < RIPPLE_MAX + RIPPLE_WIDTH;
  });

  // beat boost — gentler than before since ripple now carries the punch
  const beatNorm = Math.min(state.beatPulse, 1.5) / 1.5;
  const beatBoost = 1.0 + beatNorm * 0.12;

  const freq = state.freqData;
  const bins = freq ? freq.length : 0;
  const usableBins = (bins * 0.6) | 0;

  for (let i = 0; i < COUNT; i += 1) {
    const gx = i % GRID;
    const gz = (i / GRID) | 0;
    const x = (gx - (GRID - 1) * 0.5) * SPACING;
    const z = (gz - (GRID - 1) * 0.5) * SPACING;

    // ---- height from FFT ----
    let amp = 0;
    if (usableBins > 0) {
      const binIdx = ((i / COUNT) * usableBins) | 0;
      amp = freq[binIdx] / 255;
    }
    const target = Math.pow(amp, 1.3) * 3.5;
    heights[i] += (target - heights[i]) * 0.20;

    // ---- ripple boost: track peak across active ripples ----
    let rippleStrength = 0;
    if (ripples.length > 0) {
      const voxelDist = Math.sqrt(x * x + z * z);
      for (let r = 0; r < ripples.length; r += 1) {
        const d = Math.abs(voxelDist - ripples[r].age);
        if (d < RIPPLE_WIDTH) {
          const w = 1 - d / RIPPLE_WIDTH;
          if (w * w > rippleStrength) rippleStrength = w * w;
        }
      }
    }

    const rippleBoost = rippleStrength * 4.0;
    const h = Math.max(0.08, (heights[i] + rippleBoost) * beatBoost);
    // ripple voxels also get much fatter (xz scale boost) to read as a thick ring
    const widthBoost = 1.0 + rippleStrength * 1.4;

    dummy.position.set(x, h * 0.5, z);
    dummy.scale.set(widthBoost, h, widthBoost);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    instancedMesh.setMatrixAt(i, dummy.matrix);

    // ---- color: low=accentB, tall=accentA, corner=accentC, tall pumps toward white for bloom ----
    const amplitudeMix = Math.min(1, heights[i] / 2.5);
    tmpColor.copy(cB).lerp(cA, amplitudeMix);
    const cornerTint = (gx + gz) / (GRID * 2 - 2);
    tmpColor.lerp(cC, cornerTint * 0.32);
    // bloom intake — tall voxels go bright white halo
    const heightBoost = Math.min(1, heights[i] / 3.0);
    tmpColor.lerp(whiteColor, heightBoost * 0.45);
    // ripple voxels punch near-pure white for unmistakable wave visibility
    if (rippleStrength > 0) {
      tmpColor.lerp(whiteColor, Math.min(0.95, rippleStrength * 0.95));
    }
    instancedMesh.setColorAt(i, tmpColor);
  }

  instancedMesh.instanceMatrix.needsUpdate = true;
  if (instancedMesh.instanceColor) {
    instancedMesh.instanceColor.needsUpdate = true;
  }

  composer.render();
}

export function destroy() {
  if (!renderer) return;
  scene.remove(instancedMesh);
  scene.remove(ambientLight);
  scene.remove(rimLightA);
  scene.remove(rimLightC);
  instancedMesh.dispose();
  geometry.dispose();
  material.dispose();
  composer.dispose();
  renderer.dispose();
  renderer = null;
  scene = null;
  camera = null;
  composer = null;
  bloomPass = null;
  instancedMesh = null;
  geometry = null;
  material = null;
  rimLightA = rimLightC = ambientLight = null;
  dummy = null;
  tmpColor = null;
  whiteColor = null;
  cA = cB = cC = null;
  heights = null;
  ripples = null;
}
