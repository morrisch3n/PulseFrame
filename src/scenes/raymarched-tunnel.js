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
  uniform float u_time, u_bass, u_mid, u_high, u_beat, u_section, u_camZ;
  uniform vec2 u_res;
  uniform vec3 u_palA, u_palB, u_palC;
  varying vec2 vUv;

  // SDF: twisted petal tunnel — you're inside, walls inward
  float sdfTunnel(vec3 p) {
    float twist = u_time * 0.4 + u_mid * 1.2;
    float c = cos(twist * 0.08 * p.z);
    float s = sin(twist * 0.08 * p.z);
    mat2 m = mat2(c, -s, s, c);
    vec2 xy = m * p.xy;

    float radius = 1.6 + u_bass * 0.5 - u_beat * 0.3;
    float petals = 6.0;
    float a = atan(xy.y, xy.x);
    float petal = abs(cos(a * petals * 0.5 + p.z * 0.4));
    float r = length(xy) - radius - petal * 0.18;

    return -r;
  }

  vec3 normal(vec3 p) {
    float e = 0.002;
    return normalize(vec3(
      sdfTunnel(p + vec3(e, 0, 0)) - sdfTunnel(p - vec3(e, 0, 0)),
      sdfTunnel(p + vec3(0, e, 0)) - sdfTunnel(p - vec3(0, e, 0)),
      sdfTunnel(p + vec3(0, 0, e)) - sdfTunnel(p - vec3(0, 0, e))
    ));
  }

  void main() {
    vec2 uv = (vUv - 0.5) * 2.0;
    uv.x *= u_res.x / u_res.y;

    vec3 ro = vec3(0.0, 0.0, u_camZ);
    vec3 rd = normalize(vec3(uv, 1.4));

    float t = 0.0;
    float hit = 0.0;
    vec3 p;
    for (int i = 0; i < 80; i += 1) {
      p = ro + rd * t;
      float d = sdfTunnel(p);
      if (d < 0.003) { hit = 1.0; break; }
      t += max(d * 0.5, 0.012);
      if (t > 24.0) break;
    }

    vec3 col = vec3(0.0);
    if (hit > 0.5) {
      vec3 n = normal(p);
      float fog = exp(-t * 0.18);
      float band = sin(p.z * 1.2 - u_time * 1.4) * 0.5 + 0.5;
      vec3 base = mix(u_palB, u_palA, band);
      base = mix(base, u_palC, smoothstep(0.4, 1.0, u_high));
      float fres = pow(1.0 - max(0.0, dot(n, -rd)), 3.0);
      col = base * (0.25 + fres * 1.6) * fog;
      col += u_palA * u_beat * 0.5 * fog;
    }

    col *= 0.55 + u_section * 0.65;
    gl_FragColor = vec4(col, 1.0);
  }
`;

let renderer = null;
let scene = null;
let camera = null;
let material = null;
let mesh = null;
let camZ = 0;
let lastTimeStamp = 0;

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
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  material = new THREE.ShaderMaterial({
    uniforms: {
      u_time:    { value: 0 },
      u_res:     { value: new THREE.Vector2(1, 1) },
      u_bass:    { value: 0 },
      u_mid:     { value: 0 },
      u_high:    { value: 0 },
      u_beat:    { value: 0 },
      u_section: { value: 0 },
      u_camZ:    { value: 0 },
      u_palA:    { value: new THREE.Color() },
      u_palB:    { value: new THREE.Color() },
      u_palC:    { value: new THREE.Color() },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });

  mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(mesh);
  camZ = 0;
  lastTimeStamp = 0;
}

export function resize({ width, height }) {
  if (!renderer) return;
  renderer.setSize(width, height, false);
  material.uniforms.u_res.value.set(width, height);
}

export function draw(timeStamp, palette, state) {
  if (!renderer) return;
  const f = state.features;
  const beatNorm = Math.min(state.beatPulse, 1.5) / 1.5;

  // camera fly-forward: baseline + beat boost + section ramp
  const dt = lastTimeStamp ? (timeStamp - lastTimeStamp) : 16;
  lastTimeStamp = timeStamp;
  const speed = 0.02 + beatNorm * 0.012 + state.sectionEnv * 0.02;
  camZ += speed * (dt / 16);

  const u = material.uniforms;
  u.u_time.value    = timeStamp * 0.001;
  u.u_bass.value    = f.bass;
  u.u_mid.value     = f.mid;
  u.u_high.value    = f.high;
  u.u_beat.value    = beatNorm;
  u.u_section.value = state.sectionEnv;
  u.u_camZ.value    = camZ;
  u.u_palA.value.set(palette.accentA);
  u.u_palB.value.set(palette.accentB);
  u.u_palC.value.set(palette.accentC);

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
