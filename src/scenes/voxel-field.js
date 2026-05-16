import * as THREE from 'three';

const GRID = 16;
const COUNT = GRID * GRID;
const SPACING = 0.7;

let renderer = null;
let scene = null;
let camera = null;
let instancedMesh = null;
let geometry = null;
let material = null;
let dummy = null;
let tmpColor = null;
let cA = null;
let cB = null;
let cC = null;
let heights = null;
let cameraAngle = 0;

export function init({ layers }) {
  const canvasEl = layers.webgl;
  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x05070a, 1);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05070a, 0.042);

  camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  camera.position.set(0, 6, 12);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.0);
  key.position.set(5, 10, 7);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x88aaff, 0.32);
  fill.position.set(-6, 5, -4);
  scene.add(fill);

  geometry = new THREE.BoxGeometry(0.46, 1, 0.46);
  material = new THREE.MeshPhongMaterial({ shininess: 28, specular: 0x222222 });

  instancedMesh = new THREE.InstancedMesh(geometry, material, COUNT);
  instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const initialColor = new THREE.Color(0x224466);
  for (let i = 0; i < COUNT; i += 1) {
    instancedMesh.setColorAt(i, initialColor);
  }
  scene.add(instancedMesh);

  dummy = new THREE.Object3D();
  tmpColor = new THREE.Color();
  cA = new THREE.Color();
  cB = new THREE.Color();
  cC = new THREE.Color();
  heights = new Float32Array(COUNT);
}

export function resize({ width, height }) {
  if (!renderer) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(1, height);
  camera.updateProjectionMatrix();
}

export function draw(timeStamp, palette, state, deltaMs) {
  if (!renderer) return;

  // calm camera orbit — independent of audio for stable viewpoint
  cameraAngle += (deltaMs || 16) * 0.00022;
  const orbitRadius = 12;
  camera.position.x = Math.sin(cameraAngle) * orbitRadius;
  camera.position.z = Math.cos(cameraAngle) * orbitRadius;
  camera.position.y = 6 + Math.sin(cameraAngle * 0.6) * 0.8;
  camera.lookAt(0, 0.5, 0);

  // refresh palette colors once per frame
  cA.set(palette.accentA);
  cB.set(palette.accentB);
  cC.set(palette.accentC);

  // single global beat pulse — image breathes uniformly on kick
  const beatNorm = Math.min(state.beatPulse, 1.5) / 1.5;
  const beatBoost = 1.0 + beatNorm * 0.22;

  const freq = state.freqData;
  const bins = freq ? freq.length : 0;
  // lower 60% of spectrum carries musical info; skip mostly-empty highs
  const usableBins = (bins * 0.6) | 0;

  for (let i = 0; i < COUNT; i += 1) {
    const gx = i % GRID;
    const gz = (i / GRID) | 0;

    let amp = 0;
    if (usableBins > 0) {
      const binIdx = ((i / COUNT) * usableBins) | 0;
      amp = freq[binIdx] / 255;
    }

    // power curve emphasizes loud bins, smooth interp prevents jitter
    const target = Math.pow(amp, 1.3) * 3.5;
    heights[i] += (target - heights[i]) * 0.20;

    const x = (gx - (GRID - 1) * 0.5) * SPACING;
    const z = (gz - (GRID - 1) * 0.5) * SPACING;
    const h = Math.max(0.08, heights[i] * beatBoost);

    dummy.position.set(x, h * 0.5, z);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    instancedMesh.setMatrixAt(i, dummy.matrix);

    // color: low voxels = accentB, tall voxels = accentA, corners tint toward accentC
    const amplitudeMix = Math.min(1, heights[i] / 2.5);
    tmpColor.copy(cB).lerp(cA, amplitudeMix);
    const cornerTint = (gx + gz) / (GRID * 2 - 2);
    tmpColor.lerp(cC, cornerTint * 0.35);
    instancedMesh.setColorAt(i, tmpColor);
  }

  instancedMesh.instanceMatrix.needsUpdate = true;
  if (instancedMesh.instanceColor) {
    instancedMesh.instanceColor.needsUpdate = true;
  }

  renderer.render(scene, camera);
}

export function destroy() {
  if (!renderer) return;
  scene.remove(instancedMesh);
  instancedMesh.dispose();
  geometry.dispose();
  material.dispose();
  renderer.dispose();
  renderer = null;
  scene = null;
  camera = null;
  instancedMesh = null;
  geometry = null;
  material = null;
  dummy = null;
  tmpColor = null;
  cA = cB = cC = null;
  heights = null;
}
