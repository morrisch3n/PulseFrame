import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const BEAM_COUNT = 36;

let renderer = null;
let scene = null;
let camera = null;
let composer = null;
let bloom = null;
let beamGeo = null;
let beamMat = null;
let beams = null;
let aIntensity = null;
let aHeight = null;
let intensities = null;
let heights = null;
let basePositions = null;     // {x, y, z, angle} per beam, kept stable
let swayPhases = null;        // random phase offset per beam for wave sway
let floor = null;
let strobeAmount = 0;         // brief flash on beat, decays
let lastBeatSeen = 0;
let camStartTime = 0;

export function init({ layers }) {
  const canvasEl = layers.webgl;
  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 1);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.04);

  camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
  camera.position.set(0, 2, 16);
  camera.lookAt(0, 2, 0);

  beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      u_time: { value: 0 },
      u_palA: { value: new THREE.Color() },
      u_palB: { value: new THREE.Color() },
      u_palC: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `
      attribute float aId;
      attribute float aIntensity;
      attribute float aHeight;
      varying vec2 vUv;
      varying float vId;
      varying float vIntensity;
      void main() {
        vUv = uv;
        vId = aId;
        vIntensity = aIntensity;
        vec3 p = position;
        p.y *= aHeight;
        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float u_time;
      uniform vec3 u_palA, u_palB, u_palC;
      varying vec2 vUv;
      varying float vId;
      varying float vIntensity;
      void main() {
        // horizontal radial falloff
        float dx = abs(vUv.x - 0.5) * 2.0;
        float xFalloff = pow(max(0.0, 1.0 - dx), 2.0);
        // vertical taper at top + bottom
        float vT = smoothstep(0.0, 0.20, vUv.y) * smoothstep(1.0, 0.80, vUv.y);

        // color across band: A (warm low) → B (mid) → C (cool high)
        vec3 col;
        if (vId < 0.5) col = mix(u_palA, u_palB, vId * 2.0);
        else            col = mix(u_palB, u_palC, (vId - 0.5) * 2.0);

        float a = xFalloff * vT * vIntensity * 0.95;
        col *= 0.55 + vIntensity * 1.5;
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  beamGeo = new THREE.PlaneGeometry(0.45, 6, 1, 1);
  beams = new THREE.InstancedMesh(beamGeo, beamMat, BEAM_COUNT);

  const aId = new Float32Array(BEAM_COUNT);
  aIntensity = new Float32Array(BEAM_COUNT);
  aHeight = new Float32Array(BEAM_COUNT);
  for (let i = 0; i < BEAM_COUNT; i += 1) {
    aId[i] = i / (BEAM_COUNT - 1);
    aIntensity[i] = 0;
    aHeight[i] = 1;
  }
  beamGeo.setAttribute('aId', new THREE.InstancedBufferAttribute(aId, 1));
  beamGeo.setAttribute('aIntensity', new THREE.InstancedBufferAttribute(aIntensity, 1));
  beamGeo.setAttribute('aHeight', new THREE.InstancedBufferAttribute(aHeight, 1));

  // arc layout — beams face inward toward camera
  const ARC_RADIUS = 9;
  const ARC_SPAN = Math.PI * 0.95;
  basePositions = new Array(BEAM_COUNT);
  swayPhases = new Float32Array(BEAM_COUNT);
  for (let i = 0; i < BEAM_COUNT; i += 1) {
    const t = i / (BEAM_COUNT - 1);
    const angle = -ARC_SPAN * 0.5 + ARC_SPAN * t;
    const x = Math.sin(angle) * ARC_RADIUS;
    const z = -Math.cos(angle) * ARC_RADIUS + ARC_RADIUS;
    basePositions[i] = { x, y: 3, z, angle };
    // mexican-wave phase: position-based so adjacent beams sway in sync
    swayPhases[i] = t * Math.PI * 2;
  }

  // dark reflective stage floor — anchors beams and adds subtle bounce
  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshStandardMaterial({
      color: 0x050507,
      roughness: 0.6,
      metalness: 0.25,
    }),
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.y = 0;
  scene.add(floor);

  // dim ambient light for floor visibility, key from above
  scene.add(new THREE.AmbientLight(0xffffff, 0.05));
  const stageLight = new THREE.DirectionalLight(0xffffff, 0.4);
  stageLight.position.set(0, 8, 0);
  scene.add(stageLight);

  scene.add(beams);

  // composer with bloom for the volumetric glow
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 1.4, 0.85, 0.15);
  composer.addPass(bloom);

  intensities = new Float32Array(BEAM_COUNT);
  heights = new Float32Array(BEAM_COUNT);
  strobeAmount = 0;
  lastBeatSeen = 0;
  camStartTime = performance.now();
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

  const tSec = timeStamp * 0.001;
  const beatNorm = Math.min(state.beatPulse, 1.5) / 1.5;

  // ---- strobe: each beat fires a brief brightness pop that decays ----
  if (state.lastBeatAt && state.lastBeatAt !== lastBeatSeen) {
    strobeAmount = 1.0;
    lastBeatSeen = state.lastBeatAt;
  }
  strobeAmount = Math.max(0, strobeAmount - 0.045);

  // ---- per-beam FFT response (same as before) ----
  const freq = state.freqData;
  if (freq) {
    const usable = (freq.length * 0.5) | 0;
    for (let i = 0; i < BEAM_COUNT; i += 1) {
      const binIdx = ((i / BEAM_COUNT) * usable) | 0;
      const target = freq[binIdx] / 255;
      const rate = target > intensities[i] ? 0.5 : 0.08;
      intensities[i] += (target - intensities[i]) * rate;
      const targetH = 0.4 + Math.pow(intensities[i], 1.2) * 2.5;
      heights[i] += (targetH - heights[i]) * 0.18;
      // strobe adds a uniform brightness floor across all beams
      aIntensity[i] = Math.min(1, intensities[i] + strobeAmount * 0.5);
      aHeight[i] = heights[i] * (1 + strobeAmount * 0.18);
    }
    beamGeo.attributes.aIntensity.needsUpdate = true;
    beamGeo.attributes.aHeight.needsUpdate = true;
  }

  // ---- mexican-wave sway: rebuild instance matrices each frame ----
  const dummy = new THREE.Object3D();
  const f = state.features;
  // sway speed responds to mid, amplitude responds to bass
  const swayTime = tSec * (0.6 + f.mid * 0.5);
  const swayAmp = 0.05 + f.bass * 0.10;
  for (let i = 0; i < BEAM_COUNT; i += 1) {
    const base = basePositions[i];
    const swayAngle = Math.sin(swayTime + swayPhases[i]) * swayAmp;
    dummy.position.set(base.x, base.y, base.z);
    dummy.rotation.set(0, -base.angle, swayAngle);
    dummy.updateMatrix();
    beams.setMatrixAt(i, dummy.matrix);
  }
  beams.instanceMatrix.needsUpdate = true;

  // ---- bloom strength: baseline + beat surge + strobe pop + section lift ----
  bloom.strength = 1.0 + beatNorm * 0.9 + strobeAmount * 1.6 + state.sectionEnv * 0.6;

  // ---- camera: slow arc + bass-driven dolly-in ----
  const cT = (timeStamp - camStartTime) * 0.00007;
  camera.position.x = Math.sin(cT) * 2.5;
  camera.position.y = 2 + Math.cos(cT * 1.3) * 0.6;
  // bass kicks pull camera closer; section ramps base distance
  camera.position.z = 16 + Math.cos(cT * 0.7) * 1.4 - f.bass * 1.2 - state.sectionEnv * 0.8;
  camera.lookAt(0, 2.5, 0);

  beamMat.uniforms.u_time.value = tSec;
  beamMat.uniforms.u_palA.value.set(palette.accentA);
  beamMat.uniforms.u_palB.value.set(palette.accentB);
  beamMat.uniforms.u_palC.value.set(palette.accentC);

  composer.render();
}

export function destroy() {
  if (!renderer) return;
  scene.remove(beams);
  if (floor) {
    scene.remove(floor);
    floor.geometry.dispose();
    floor.material.dispose();
  }
  beams.dispose();
  beamGeo.dispose();
  beamMat.dispose();
  composer.dispose();
  renderer.dispose();
  renderer = null;
  scene = null;
  camera = null;
  composer = null;
  bloom = null;
  beams = null;
  beamGeo = null;
  beamMat = null;
  aIntensity = null;
  aHeight = null;
  intensities = null;
  heights = null;
  basePositions = null;
  swayPhases = null;
  floor = null;
  strobeAmount = 0;
  lastBeatSeen = 0;
}
