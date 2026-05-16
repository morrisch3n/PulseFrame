import * as THREE from 'three';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float u_time;
  uniform vec2  u_resolution;
  uniform float u_bass;
  uniform float u_mid;
  uniform float u_high;
  uniform float u_beat;
  uniform float u_sectionEnergy;
  uniform float u_beatPhase;
  uniform float u_bpm;
  uniform vec3  u_paletteA;
  uniform vec3  u_paletteB;
  uniform vec3  u_paletteC;

  varying vec2 vUv;

  const float TAU = 6.28318530718;

  // smooth 3-color gradient (no hard mix points)
  vec3 paletteGradient(float t, vec3 a, vec3 b, vec3 c) {
    t = clamp(t, 0.0, 1.0);
    float w0 = smoothstep(0.0, 0.6, 1.0 - t);
    float w1 = 1.0 - abs(t - 0.5) * 2.0;
    float w2 = smoothstep(0.4, 1.0, t);
    float sum = w0 + w1 + w2;
    return (a * w0 + b * w1 + c * w2) / max(sum, 0.0001);
  }

  // RGB → HSL
  vec3 rgb2hsl(vec3 c) {
    float maxC = max(max(c.r, c.g), c.b);
    float minC = min(min(c.r, c.g), c.b);
    float l = (maxC + minC) * 0.5;
    float h = 0.0;
    float s = 0.0;
    float d = maxC - minC;
    if (d > 0.00001) {
      s = (l > 0.5) ? d / (2.0 - maxC - minC) : d / (maxC + minC);
      if (maxC == c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
      else if (maxC == c.g) h = (c.b - c.r) / d + 2.0;
      else h = (c.r - c.g) / d + 4.0;
      h /= 6.0;
    }
    return vec3(h, s, l);
  }

  float hue2rgb(float p, float q, float t) {
    t = fract(t);
    if (t < 1.0/6.0) return p + (q - p) * 6.0 * t;
    if (t < 0.5)     return q;
    if (t < 2.0/3.0) return p + (q - p) * (2.0/3.0 - t) * 6.0;
    return p;
  }

  vec3 hsl2rgb(vec3 hsl) {
    float h = hsl.x;
    float s = hsl.y;
    float l = hsl.z;
    if (s < 0.00001) return vec3(l);
    float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
    float p = 2.0 * l - q;
    return vec3(
      hue2rgb(p, q, h + 1.0/3.0),
      hue2rgb(p, q, h),
      hue2rgb(p, q, h - 1.0/3.0)
    );
  }

  void main() {
    // centered uv with aspect correction
    vec2 uv = (vUv - 0.5) * 2.0;
    uv.x *= u_resolution.x / u_resolution.y;

    // BASS → continuous breathing scale.
    // BEAT phase → per-beat throb (one inhale-exhale per beat, ~4% amplitude).
    float beatThrob = sin(u_beatPhase * TAU) * 0.04;
    float scale = 1.0 - u_bass * 0.14 + beatThrob;
    uv *= scale;

    float r = length(uv);
    float theta = atan(uv.y, uv.x);

    // fixed 8 segments — stable structure so eye can track other changes
    const float SEGMENTS = 8.0;
    float segAngle = TAU / SEGMENTS;
    float folded = abs(mod(theta + segAngle * 0.5, segAngle) - segAngle * 0.5);

    // baseline rotation speed: BPM-locked when detected, fallback to constant.
    // 120 BPM → 0.18; 140 BPM → 0.21; 90 BPM → 0.135.
    float baseSpeed = u_bpm > 30.0 ? (u_bpm / 120.0) * 0.18 : 0.18;
    float t = u_time * (baseSpeed + u_mid * 0.30);

    // primary spiral pattern — 2 sine layers, smooth
    float arm1 = sin(folded * 7.0 + r * 8.0 - t * 1.7);
    float arm2 = sin(folded * 11.0 - r * 4.5 + t * 1.0) * 0.40;
    float pattern = (arm1 + arm2) * 0.5 + 0.5;

    // soft radial bands at constant frequency
    float bands = sin(r * 9.5 - t * 1.3);
    bands = smoothstep(-0.3, 0.7, bands);
    pattern = mix(pattern, bands, 0.30);

    // HIGH → fine shimmer overlay (only high-freq sounds add this fine grain)
    float shimmer = sin(folded * 32.0 + r * 24.0 + t * 4.0);
    pattern += shimmer * u_high * 0.10;

    pattern = clamp(pattern, 0.0, 1.0);

    // 3-color smooth gradient
    vec3 col = paletteGradient(pattern, u_paletteB, u_paletteA, u_paletteC);

    // BEAT → single expanding ripple (gaussian wave from center)
    float ripplePos = r - u_beat * 1.1;
    float ripple = exp(-ripplePos * ripplePos * 8.0) * u_beat * 0.45;
    col += u_paletteA * ripple;

    // saturation: section-aware base + beat lift.
    // verse (low sectionEnergy) → muted; chorus (high sectionEnergy) → vivid.
    vec3 hsl = rgb2hsl(col);
    hsl.y = clamp(hsl.y * (0.78 + u_sectionEnergy * 0.40) + u_beat * 0.10, 0.0, 1.0);
    col = hsl2rgb(hsl);

    // BASS → center glow (kick = warm center light)
    float centerGlow = (1.0 - smoothstep(0.0, 0.6, r)) * u_bass * 0.08;
    col += u_paletteA * centerGlow;

    // SECTION → overall brightness shaped by phrase-level intensity.
    // ~0.65 when section is silent / verse, ~1.25 in chorus / drop.
    col *= 0.65 + u_sectionEnergy * 0.65;

    gl_FragColor = vec4(col, 1.0);
  }
`;

let renderer = null;
let scene = null;
let camera = null;
let material = null;
let mesh = null;

export function init({ layers }) {
  const canvasEl = layers.webgl;
  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 1);

  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  material = new THREE.ShaderMaterial({
    uniforms: {
      u_time:      { value: 0 },
      u_resolution:{ value: new THREE.Vector2(1, 1) },
      u_bass:      { value: 0 },
      u_mid:       { value: 0 },
      u_high:      { value: 0 },
      u_beat:      { value: 0 },
      u_sectionEnergy: { value: 0 },
      u_beatPhase: { value: 0 },
      u_bpm:       { value: 0 },
      u_paletteA:  { value: new THREE.Color() },
      u_paletteB:  { value: new THREE.Color() },
      u_paletteC:  { value: new THREE.Color() },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });

  const geometry = new THREE.PlaneGeometry(2, 2);
  mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
}

export function resize({ width, height }) {
  if (!renderer) return;
  renderer.setSize(width, height, false);
  material.uniforms.u_resolution.value.set(width, height);
}

export function draw(timeStamp, palette, state) {
  if (!renderer) return;
  const u = material.uniforms;
  u.u_time.value = timeStamp * 0.001;
  u.u_bass.value = state.features.bass;
  u.u_mid.value  = state.features.mid;
  u.u_high.value = state.features.high;
  u.u_beat.value = Math.min(state.beatPulse, 1.5) / 1.5;
  u.u_sectionEnergy.value = state.sectionEnv;
  u.u_bpm.value = state.bpm || 0;

  // beatPhase: 0→1 across current beat period when BPM is detected
  let beatPhase = 0;
  if (state.bpm > 30 && state.lastBeatAt > 0) {
    const beatPeriod = 60000 / state.bpm;
    const elapsed = (timeStamp - state.lastBeatAt) % beatPeriod;
    beatPhase = elapsed / beatPeriod;
  }
  u.u_beatPhase.value = beatPhase;

  u.u_paletteA.value.set(palette.accentA);
  u.u_paletteB.value.set(palette.accentB);
  u.u_paletteC.value.set(palette.accentC);
  renderer.render(scene, camera);
}

export function destroy() {
  if (!renderer) return;
  scene.remove(mesh);
  mesh.geometry.dispose();
  material.dispose();
  renderer.dispose();
  renderer = null;
  scene = null;
  camera = null;
  material = null;
  mesh = null;
}
