import * as kaleidoscope from './scenes/shader-kaleidoscope.js';
import * as voxelField from './scenes/voxel-field.js';
import * as lightBeams from './scenes/light-beams.js';
import * as marchingBlob from './scenes/marching-cubes-blob.js';
import * as raymarchedTunnel from './scenes/raymarched-tunnel.js';

const canvas = document.getElementById("vjCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const layers = {
  "2d": canvas,
  webgl: document.getElementById("vjCanvasWebGL"),
  p5: document.getElementById("vjCanvasP5"),
};

let activeBackend = "2d";
let previousSceneKey = null;

function switchActiveBackend(backend) {
  if (backend === activeBackend) return;
  Object.entries(layers).forEach(([key, el]) => {
    if (!el) return;
    el.classList.toggle("stage-layer-active", key === backend);
  });
  activeBackend = backend;
}

function tearDownScene(sceneKey) {
  if (!sceneKey) return;
  const entry = sceneRegistry?.[sceneKey];
  if (!entry || !entry.initialized) return;
  if (entry.backend === "2d") return;
  if (typeof entry.destroy === "function") entry.destroy();
  entry.initialized = false;
}

const ui = {
  sourceMode: document.getElementById("sourceMode"),
  deviceSelect: document.getElementById("deviceSelect"),
  audioFile: document.getElementById("audioFile"),
  deviceField: document.getElementById("deviceField"),
  fileField: document.getElementById("fileField"),
  fileTransport: document.getElementById("fileTransport"),
  fileProgress: document.getElementById("fileProgress"),
  filePlayPause: document.getElementById("filePlayPause"),
  fileTime: document.getElementById("fileTime"),
  fileName: document.getElementById("fileName"),
  sceneSelect: document.getElementById("sceneSelect"),
  paletteSelect: document.getElementById("paletteSelect"),
  moodInput: document.getElementById("moodInput"),
  presetName: document.getElementById("presetName"),
  presetSelect: document.getElementById("presetSelect"),
  sensitivity: document.getElementById("sensitivity"),
  smoothing: document.getElementById("smoothing"),
  trail: document.getElementById("trail"),
  energyBoost: document.getElementById("energyBoost"),
  sensitivityValue: document.getElementById("sensitivityValue"),
  smoothingValue: document.getElementById("smoothingValue"),
  trailValue: document.getElementById("trailValue"),
  energyBoostValue: document.getElementById("energyBoostValue"),
  startButton: document.getElementById("startButton"),
  stopButton: document.getElementById("stopButton"),
  applyMoodButton: document.getElementById("applyMoodButton"),
  shuffleButton: document.getElementById("shuffleButton"),
  savePresetButton: document.getElementById("savePresetButton"),
  loadPresetButton: document.getElementById("loadPresetButton"),
  deletePresetButton: document.getElementById("deletePresetButton"),
  fullscreenButton: document.getElementById("fullscreenButton"),
  messageLine: document.getElementById("messageLine"),
  statusBadge: document.getElementById("statusBadge"),
  sceneBadge: document.getElementById("sceneBadge"),
  bpmReadout: document.getElementById("bpmReadout"),
  bassFill: document.getElementById("bassFill"),
  midFill: document.getElementById("midFill"),
  highFill: document.getElementById("highFill"),
  energyFill: document.getElementById("energyFill"),
  volumeValue: document.getElementById("volumeValue"),
  fluxValue: document.getElementById("fluxValue"),
  latencyValue: document.getElementById("latencyValue"),
  stageShell: document.getElementById("stageShell"),
};

const sceneNames = {
  pulse: "Pulse Tunnel",
  particles: "Particle Storm",
  ribbon: "Wave Ribbon",
  bloom: "Orbital Bloom",
  bassforge: "Bass Forge",
  spectrum: "Spectrum Flux",
  mercury: "Mercury Lattice",
  kaleidoscope: "Kaleidoscope",
  voxelfield: "Voxel Field",
  lightbeams: "Light Beams",
  marchingblob: "Marching Blob",
  raymarched: "Ray Tunnel",
};

const scenePool = [
  "pulse",
  "particles",
  "ribbon",
  "bloom",
  "bassforge",
  "spectrum",
  "mercury",
  "kaleidoscope",
  "voxelfield",
  "lightbeams",
  "marchingblob",
  "raymarched",
];

const sceneRegistry = {
  pulse:     { backend: "2d", draw: (t, palette) => drawPulseTunnel(t, palette) },
  particles: { backend: "2d", draw: (t, palette) => drawParticleStorm(t, palette) },
  ribbon:    { backend: "2d", draw: (t, palette) => drawWaveRibbon(t, palette) },
  bloom:     { backend: "2d", draw: (t, palette) => drawOrbitalBloom(t, palette) },
  bassforge: { backend: "2d", draw: (t, palette) => drawBassForge(t, palette) },
  spectrum:  { backend: "2d", draw: (t, palette) => drawSpectrumFlux(t, palette) },
  mercury:   { backend: "2d", draw: (t, palette) => drawMercuryScene(t, palette), skipBandOverlay: true },
  kaleidoscope: {
    backend: "webgl",
    init: kaleidoscope.init,
    draw: kaleidoscope.draw,
    resize: kaleidoscope.resize,
    destroy: kaleidoscope.destroy,
  },
  voxelfield: {
    backend: "webgl",
    init: voxelField.init,
    draw: voxelField.draw,
    resize: voxelField.resize,
    destroy: voxelField.destroy,
  },
  lightbeams: {
    backend: "webgl",
    init: lightBeams.init,
    draw: lightBeams.draw,
    resize: lightBeams.resize,
    destroy: lightBeams.destroy,
  },
  marchingblob: {
    backend: "webgl",
    init: marchingBlob.init,
    draw: marchingBlob.draw,
    resize: marchingBlob.resize,
    destroy: marchingBlob.destroy,
  },
  raymarched: {
    backend: "webgl",
    init: raymarchedTunnel.init,
    draw: raymarchedTunnel.draw,
    resize: raymarchedTunnel.resize,
    destroy: raymarchedTunnel.destroy,
  },
};

const PRESET_STORAGE_KEY = "aivj_visual_presets_v1";

const controlCurves = {
  sensitivity: {
    min: 0.6,
    max: 1.8,
    exponent: 0.4,
  },
  smoothing: {
    min: 0.2,
    max: 0.95,
    exponent: 0.45,
  },
};

const palettes = {
  solar: {
    bgDeep: "#09060f",
    bgMid: "#2a0f2a",
    accentA: "#ff7b00",
    accentB: "#ffd05d",
    accentC: "#66fff5",
  },
  cyan: {
    bgDeep: "#041017",
    bgMid: "#0f2747",
    accentA: "#08f7fe",
    accentB: "#19f9d8",
    accentC: "#fdff8f",
  },
  acid: {
    bgDeep: "#07090f",
    bgMid: "#1f153d",
    accentA: "#d9ff00",
    accentB: "#58ff7f",
    accentC: "#ff8df7",
  },
  ember: {
    bgDeep: "#0d0505",
    bgMid: "#391414",
    accentA: "#ff4f26",
    accentB: "#ffc04d",
    accentC: "#ff8f8f",
  },
  mono: {
    bgDeep: "#080808",
    bgMid: "#1f1f1f",
    accentA: "#f5f5f5",
    accentB: "#9fd2ff",
    accentC: "#ffd475",
  },
  titanium: {
    bgDeep: "#04060c",
    bgMid: "#1b2430",
    accentA: "#d8dee9",
    accentB: "#9ea8b8",
    accentC: "#78c6ff",
  },
  gallery: {
    bgDeep: "#05070a",
    bgMid: "#1f2938",
    accentA: "#f4f8ff",
    accentB: "#c4cedd",
    accentC: "#7ed6ff",
  },
  obsidian: {
    bgDeep: "#040302",
    bgMid: "#1f1710",
    accentA: "#f5b14a",
    accentB: "#ffe4bd",
    accentC: "#9df3ff",
  },
  aurora: {
    bgDeep: "#020812",
    bgMid: "#10324a",
    accentA: "#6ff7ff",
    accentB: "#a8ffd3",
    accentC: "#f4fbff",
  },
};

const state = {
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  width: 0,
  height: 0,
  running: false,
  lastFrameAt: performance.now(),
  phase: 0,
  beatPulse: 0,
  bpm: 0,
  beatIntervals: [],
  loadedFileToken: "",
  lastBeatAt: 0,
  energyHistory: [],
  promptSeed: 0,
  promptWords: [],
  textBursts: [],
  particles: [],
  audioContext: null,
  analyser: null,
  sourceNode: null,
  sourceStream: null,
  mediaElement: null,
  mediaObjectUrl: "",
  freqData: null,
  timeData: null,
  prevFreqData: null,
  lastHudAt: 0,
  lastTransportUiAt: 0,
  presets: [],
  settings: {
    sensitivity: sliderProgressToValue(ui.sensitivity.value, controlCurves.sensitivity),
    smoothing: sliderProgressToValue(ui.smoothing.value, controlCurves.smoothing),
    trail: Number.parseFloat(ui.trail.value),
    energyBoost: Number.parseFloat(ui.energyBoost.value),
  },
  features: {
    bass: 0,
    mid: 0,
    high: 0,
    energy: 0,
    flux: 0,
    rms: 0,
  },
  sectionEnv: 0,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function sliderProgressToValue(rawValue, curve) {
  const progress = clamp(Number.parseFloat(rawValue) || 0, 0, 1);
  return curve.min + Math.pow(progress, curve.exponent) * (curve.max - curve.min);
}

function valueToSliderProgress(actualValue, curve) {
  const normalized = (clamp(actualValue, curve.min, curve.max) - curve.min) / (curve.max - curve.min);
  return Math.pow(normalized, 1 / curve.exponent);
}

function setCurveSliderValue(input, actualValue, curve) {
  input.value = valueToSliderProgress(actualValue, curve).toFixed(3);
}

function getBalancedBandLevels() {
  const bass = clamp(Math.pow(state.features.bass, 1.16) * 0.94, 0, 1);
  const mid = clamp(Math.pow(state.features.mid, 0.9) * 1.08, 0, 1);
  const high = clamp(Math.pow(state.features.high, 0.78) * 1.1 + state.features.flux * 0.04, 0, 1);

  return {
    bass,
    mid,
    high,
    rms: state.features.rms,
  };
}

function average(numbers) {
  if (!numbers.length) return 0;
  return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
}

function median(numbers) {
  if (!numbers.length) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }
  return sorted[middle];
}


function formatClock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
}

function normalizeBpmCandidate(bpmValue) {
  if (!Number.isFinite(bpmValue) || bpmValue <= 0) return 0;
  let bpm = bpmValue;
  while (bpm < 70) bpm *= 2;
  while (bpm > 180) bpm /= 2;
  return bpm;
}

function updateStableBpmEstimate(intervalMs) {
  if (!Number.isFinite(intervalMs) || intervalMs < 250 || intervalMs > 1500) return;

  if (state.beatIntervals.length >= 8) {
    const pivot = median(state.beatIntervals);
    if (Math.abs(intervalMs - pivot) > pivot * 0.22) return;
  }

  state.beatIntervals.push(intervalMs);
  if (state.beatIntervals.length > 48) {
    state.beatIntervals.shift();
  }

  if (state.beatIntervals.length < 6) return;

  const pivot = median(state.beatIntervals);
  const inliers = state.beatIntervals.filter((interval) => Math.abs(interval - pivot) <= pivot * 0.15);
  if (inliers.length < 4) return;

  const avgInterval = average(inliers);
  const candidate = normalizeBpmCandidate(60000 / avgInterval);
  if (!candidate) return;

  if (!state.bpm) {
    state.bpm = candidate;
    return;
  }

  const diff = Math.abs(candidate - state.bpm);
  const alpha = diff > 6 ? 0.08 : 0.04;
  state.bpm = state.bpm * (1 - alpha) + candidate * alpha;
}

function updateFileTransportUi(force = false) {
  if (!ui.fileTransport || !ui.fileProgress || !ui.filePlayPause || !ui.fileTime || !ui.fileName) return;

  const now = performance.now();
  if (!force && now - state.lastTransportUiAt < 90) return;
  state.lastTransportUiAt = now;

  const isFileMode = ui.sourceMode.value === "file";
  ui.fileTransport.hidden = !isFileMode;

  if (!isFileMode) return;

  const media = state.mediaElement;
  if (!media) {
    const selected = ui.audioFile.files?.[0];
    ui.fileName.textContent = selected ? selected.name : "No file loaded";
    ui.fileTime.textContent = "00:00 / 00:00";
    ui.fileProgress.max = "1";
    ui.fileProgress.value = "0";
    ui.fileProgress.disabled = true;
    ui.filePlayPause.disabled = true;
    ui.filePlayPause.textContent = "Play";
    return;
  }

  const duration = Number.isFinite(media.duration) ? media.duration : 0;
  ui.fileName.textContent = state.loadedFileToken ? state.loadedFileToken.split("|")[0] : "Loaded file";
  ui.fileTime.textContent = formatClock(media.currentTime) + " / " + formatClock(duration);

  ui.fileProgress.max = String(duration > 0 ? duration : 1);
  ui.fileProgress.value = String(clamp(media.currentTime, 0, duration || 1));
  ui.fileProgress.disabled = duration <= 0;

  ui.filePlayPause.disabled = false;
  ui.filePlayPause.textContent = media.paused ? "Play" : "Pause";
}

function hashString(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash +=
      (hash << 1) +
      (hash << 4) +
      (hash << 7) +
      (hash << 8) +
      (hash << 24);
  }
  return Math.abs(hash >>> 0);
}

function hexToRgb(hex) {
  const safeHex = hex.replace("#", "");
  const normalized = safeHex.length === 3
    ? safeHex
        .split("")
        .map((char) => `${char}${char}`)
        .join("")
    : safeHex;

  const intValue = Number.parseInt(normalized, 16);
  const r = (intValue >> 16) & 255;
  const g = (intValue >> 8) & 255;
  const b = intValue & 255;
  return { r, g, b };
}

function colorWithAlpha(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function getPalette() {
  return palettes[ui.paletteSelect.value] || palettes.solar;
}

function applyPaletteToUi() {
  const palette = getPalette();
  document.documentElement.style.setProperty("--accent", palette.accentA);
  document.documentElement.style.setProperty("--accent-alt", palette.accentC);
}

function getPresetStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function setPresetControlsEnabled(enabled) {
  ui.presetName.disabled = !enabled;
  ui.presetSelect.disabled = !enabled;
  ui.savePresetButton.disabled = !enabled;
  if (!enabled) {
    ui.loadPresetButton.disabled = true;
    ui.deletePresetButton.disabled = true;
  }
}

function updatePresetActionState() {
  const hasSelection = Boolean(ui.presetSelect.value);
  ui.loadPresetButton.disabled = !hasSelection;
  ui.deletePresetButton.disabled = !hasSelection;
}

function normalizePresetEntry(entry) {
  if (!entry || typeof entry.name !== "string") return null;
  const name = entry.name.trim();
  if (!name) return null;

  const data = entry.data && typeof entry.data === "object" ? entry.data : {};
  const normalizedScene = data.scene === "mercurylab" ? "mercury" : data.scene;
  return {
    name,
    updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt : 0,
    data: {
      scene: typeof normalizedScene === "string" && sceneNames[normalizedScene] ? normalizedScene : "pulse",
      palette: typeof data.palette === "string" && palettes[data.palette] ? data.palette : "solar",
      mood: typeof data.mood === "string" ? data.mood : "",
      sensitivity: typeof data.sensitivity === "string" ? data.sensitivity : ui.sensitivity.value,
      smoothing: typeof data.smoothing === "string" ? data.smoothing : ui.smoothing.value,
      trail: typeof data.trail === "string" ? data.trail : ui.trail.value,
      energyBoost: typeof data.energyBoost === "string" ? data.energyBoost : ui.energyBoost.value,
    },
  };
}

function renderPresetOptions(selectedName = "") {
  ui.presetSelect.innerHTML = "";

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = state.presets.length ? "Select saved preset" : "No presets saved";
  ui.presetSelect.appendChild(placeholder);

  state.presets.forEach((preset) => {
    const option = document.createElement("option");
    option.value = preset.name;
    option.textContent = preset.name;
    ui.presetSelect.appendChild(option);
  });

  if (state.presets.some((preset) => preset.name === selectedName)) {
    ui.presetSelect.value = selectedName;
  } else {
    ui.presetSelect.value = "";
  }

  updatePresetActionState();
}

function persistPresets() {
  const storage = getPresetStorage();
  if (!storage) return false;

  try {
    storage.setItem(PRESET_STORAGE_KEY, JSON.stringify(state.presets));
    return true;
  } catch {
    return false;
  }
}

function loadPresetsFromStorage() {
  const storage = getPresetStorage();
  if (!storage) {
    setPresetControlsEnabled(false);
    ui.presetSelect.innerHTML = '<option value="">Presets unavailable</option>';
    return;
  }

  setPresetControlsEnabled(true);

  try {
    const parsed = JSON.parse(storage.getItem(PRESET_STORAGE_KEY) || "[]");
    const entries = Array.isArray(parsed) ? parsed : [];
    state.presets = entries
      .map(normalizePresetEntry)
      .filter(Boolean)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    state.presets = [];
  }

  renderPresetOptions();
}

function captureCurrentPresetData() {
  return {
    scene: ui.sceneSelect.value,
    palette: ui.paletteSelect.value,
    mood: ui.moodInput.value.trim(),
    sensitivity: ui.sensitivity.value,
    smoothing: ui.smoothing.value,
    trail: ui.trail.value,
    energyBoost: ui.energyBoost.value,
  };
}

function applyPresetData(data) {
  if (typeof data.scene === "string" && sceneNames[data.scene]) {
    ui.sceneSelect.value = data.scene;
  }
  if (typeof data.palette === "string" && palettes[data.palette]) {
    ui.paletteSelect.value = data.palette;
  }
  if (typeof data.mood === "string") {
    ui.moodInput.value = data.mood;
  }
  if (typeof data.sensitivity === "string") {
    ui.sensitivity.value = data.sensitivity;
  }
  if (typeof data.smoothing === "string") {
    ui.smoothing.value = data.smoothing;
  }
  if (typeof data.trail === "string") {
    ui.trail.value = data.trail;
  }
  if (typeof data.energyBoost === "string") {
    ui.energyBoost.value = data.energyBoost;
  }

  syncSettingsFromSliders();
  applyPaletteToUi();
  updateSceneBadge();
}

function saveCurrentPreset() {
  if (!getPresetStorage()) {
    setMessage("Presets are unavailable in this browser.", "error");
    return;
  }

  const name = ui.presetName.value.trim();
  if (!name) {
    setMessage("Enter a preset name first.", "error");
    return;
  }

  const nextEntry = {
    name,
    updatedAt: Date.now(),
    data: captureCurrentPresetData(),
  };

  const existingIndex = state.presets.findIndex((preset) => preset.name.toLowerCase() === name.toLowerCase());
  if (existingIndex !== -1) {
    state.presets.splice(existingIndex, 1);
  }
  state.presets.unshift(nextEntry);

  if (!persistPresets()) {
    setMessage("Unable to save the preset to local storage.", "error");
    return;
  }

  renderPresetOptions(name);
  ui.presetName.value = name;
  setMessage('Preset saved: "' + name + '"', "success");
}

function loadSelectedPreset() {
  const name = ui.presetSelect.value;
  if (!name) {
    setMessage("Choose a preset to load.", "error");
    return;
  }

  const preset = state.presets.find((entry) => entry.name === name);
  if (!preset) {
    setMessage("Preset not found.", "error");
    return;
  }

  applyPresetData(preset.data);
  ui.presetName.value = preset.name;
  renderPresetOptions(preset.name);
  setMessage('Preset loaded: "' + preset.name + '"', "success");
}

function deleteSelectedPreset() {
  if (!getPresetStorage()) {
    setMessage("Presets are unavailable in this browser.", "error");
    return;
  }

  const name = ui.presetSelect.value || ui.presetName.value.trim();
  if (!name) {
    setMessage("Choose a preset to delete.", "error");
    return;
  }

  const nextPresets = state.presets.filter((preset) => preset.name !== name);
  if (nextPresets.length === state.presets.length) {
    setMessage("Preset not found.", "error");
    return;
  }

  state.presets = nextPresets;
  if (!persistPresets()) {
    setMessage("Unable to delete the preset from local storage.", "error");
    return;
  }

  if (ui.presetName.value.trim().toLowerCase() === name.toLowerCase()) {
    ui.presetName.value = "";
  }
  renderPresetOptions();
  setMessage('Preset deleted: "' + name + '"', "success");
}

function setMessage(message, tone = "neutral") {
  ui.messageLine.textContent = message;
  ui.messageLine.classList.toggle("message-error", tone === "error");
  ui.messageLine.classList.toggle("message-success", tone === "success");
}

function setBadgeState(mode) {
  ui.statusBadge.classList.remove("badge-idle", "badge-live", "badge-warn");
  if (mode === "live") {
    ui.statusBadge.textContent = "Live";
    ui.statusBadge.classList.add("badge-live");
    return;
  }
  if (mode === "warn") {
    ui.statusBadge.textContent = "Waiting";
    ui.statusBadge.classList.add("badge-warn");
    return;
  }
  ui.statusBadge.textContent = "Idle";
  ui.statusBadge.classList.add("badge-idle");
}

function updateSceneBadge() {
  const scene = ui.sceneSelect.value;
  ui.sceneBadge.textContent = `Scene: ${sceneNames[scene] || "Unknown"}`;
}

function setMeter(fillElement, value) {
  fillElement.style.transform = `scaleX(${clamp(value, 0, 1).toFixed(3)})`;
}

function resizeCanvas() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);

  const fullscreenTarget = document.fullscreenElement || document.webkitFullscreenElement;
  const isStageFullscreen = fullscreenTarget === ui.stageShell;

  if (isStageFullscreen) {
    state.width = Math.max(1, Math.floor(window.innerWidth));
    state.height = Math.max(1, Math.floor(window.innerHeight));
  } else {
    const rect = ui.stageShell.getBoundingClientRect();
    state.width = Math.max(1, Math.floor(rect.width));
    state.height = Math.max(1, Math.floor(rect.height));
  }

  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  Object.values(sceneRegistry).forEach((entry) => {
    if (entry.initialized && typeof entry.resize === "function") {
      entry.resize({ width: state.width, height: state.height, dpr: state.dpr });
    }
  });
}

function updateSourceFields() {
  const isDeviceMode = ui.sourceMode.value === "device";
  ui.deviceField.hidden = !isDeviceMode;
  ui.fileField.hidden = isDeviceMode;
  updateFileTransportUi(true);
}

function setSliderOutputs() {
  ui.sensitivityValue.value = state.settings.sensitivity.toFixed(3);
  ui.smoothingValue.value = state.settings.smoothing.toFixed(3);
  ui.trailValue.value = state.settings.trail.toFixed(2);
  ui.energyBoostValue.value = state.settings.energyBoost.toFixed(2);
}

function syncSettingsFromSliders() {
  state.settings.sensitivity = sliderProgressToValue(ui.sensitivity.value, controlCurves.sensitivity);
  state.settings.smoothing = sliderProgressToValue(ui.smoothing.value, controlCurves.smoothing);
  state.settings.trail = Number.parseFloat(ui.trail.value);
  state.settings.energyBoost = Number.parseFloat(ui.energyBoost.value);
  if (state.analyser) {
    state.analyser.smoothingTimeConstant = state.settings.smoothing;
  }
  setSliderOutputs();
}

function pushTextBurst() {
  if (!state.promptWords.length) return;

  const word = state.promptWords[Math.floor(Math.random() * state.promptWords.length)];
  state.textBursts.push({
    word,
    x: randomBetween(state.width * 0.22, state.width * 0.78),
    y: randomBetween(state.height * 0.24, state.height * 0.72),
    life: 1,
    size: randomBetween(16, 34),
  });

  if (state.textBursts.length > 22) {
    state.textBursts.shift();
  }
}

function registerBeat(timeStamp, strength) {
  if (state.lastBeatAt > 0) {
    const interval = timeStamp - state.lastBeatAt;
    updateStableBpmEstimate(interval);
  }

  state.lastBeatAt = timeStamp;
  state.beatPulse = clamp(0.45 + strength * 1.5, 0.45, 1.75);

  pushTextBurst();
}

function clearAudioData() {
  state.features.bass = 0;
  state.features.mid = 0;
  state.features.high = 0;
  state.features.energy = 0;
  state.features.flux = 0;
  state.features.rms = 0;
  state.sectionEnv = 0;
}

function bandEnergy(startHz, endHz) {
  if (!state.audioContext || !state.freqData?.length) return 0;

  const nyquist = state.audioContext.sampleRate / 2;
  const start = clamp(Math.floor((startHz / nyquist) * state.freqData.length), 0, state.freqData.length - 1);
  const end = clamp(Math.ceil((endHz / nyquist) * state.freqData.length), start, state.freqData.length - 1);

  let sum = 0;
  for (let i = start; i <= end; i += 1) {
    sum += state.freqData[i];
  }

  return (sum / (end - start + 1)) / 255;
}

function updateAudioFeatures(timeStamp) {
  if (!state.analyser || !state.running) {
    clearAudioData();
    return;
  }

  state.analyser.getByteFrequencyData(state.freqData);
  state.analyser.getByteTimeDomainData(state.timeData);

  const rawBass = bandEnergy(20, 180);
  const rawMid = bandEnergy(180, 2200);
  const rawHigh = bandEnergy(2200, 12000);

  const boostedBass = clamp(rawBass * state.settings.energyBoost, 0, 1.4);
  const boostedMid = clamp(rawMid * state.settings.energyBoost, 0, 1.4);
  const boostedHigh = clamp(rawHigh * state.settings.energyBoost, 0, 1.4);

  let rmsAccumulator = 0;
  for (let i = 0; i < state.timeData.length; i += 1) {
    const centered = (state.timeData[i] - 128) / 128;
    rmsAccumulator += centered * centered;
  }
  const rms = Math.sqrt(rmsAccumulator / state.timeData.length);

  let fluxAccumulator = 0;
  for (let i = 0; i < state.freqData.length; i += 1) {
    const delta = state.freqData[i] - state.prevFreqData[i];
    if (delta > 0) {
      fluxAccumulator += delta;
    }
    state.prevFreqData[i] = state.freqData[i];
  }
  const flux = fluxAccumulator / (state.freqData.length * 255);

  const energy = clamp(boostedBass * 0.62 + boostedMid * 0.27 + boostedHigh * 0.11, 0, 1.6);

  state.features.bass = clamp(boostedBass, 0, 1);
  state.features.mid = clamp(boostedMid, 0, 1);
  state.features.high = clamp(boostedHigh, 0, 1);
  state.features.energy = clamp(energy, 0, 1);
  state.features.flux = clamp(flux * 3.8, 0, 1);
  state.features.rms = clamp(rms * 2.2, 0, 1);

  // section envelope — slow energy follower (~1s attack, ~3s decay)
  // tracks phrase-level intensity for verse/chorus differentiation
  const sectionTarget = state.features.energy;
  const sectionRate = sectionTarget > state.sectionEnv ? 0.020 : 0.0055;
  state.sectionEnv += (sectionTarget - state.sectionEnv) * sectionRate;

  state.energyHistory.push(state.features.energy);
  if (state.energyHistory.length > 120) {
    state.energyHistory.shift();
  }

  const baseline = average(state.energyHistory);
  const dynamicThreshold = baseline * (1.12 / state.settings.sensitivity) + 0.017;
  const minGapMs = 220;
  const strongFlux = state.features.flux > 0.055;

  if (
    state.features.energy > dynamicThreshold &&
    strongFlux &&
    timeStamp - state.lastBeatAt > minGapMs
  ) {
    registerBeat(timeStamp, state.features.energy);
  }

  if (timeStamp - state.lastBeatAt > 12000) {
    state.bpm = 0;
    state.beatIntervals = [];
  }
}

function disconnectCurrentSource() {
  if (state.sourceNode) {
    try {
      state.sourceNode.disconnect();
    } catch {
      // ignore disconnect errors from already released nodes
    }
    state.sourceNode = null;
  }

  if (state.sourceStream) {
    state.sourceStream.getTracks().forEach((track) => track.stop());
    state.sourceStream = null;
  }

  if (state.mediaElement) {
    state.mediaElement.pause();
    state.mediaElement.removeAttribute("src");
    state.mediaElement.load();
    state.mediaElement = null;
  }

  if (state.mediaObjectUrl) {
    URL.revokeObjectURL(state.mediaObjectUrl);
    state.mediaObjectUrl = "";
  }

  state.loadedFileToken = "";
  updateFileTransportUi(true);
}

async function ensureAudioEngine() {
  if (!window.AudioContext && !window.webkitAudioContext) {
    throw new Error("Web Audio API is not supported in this browser.");
  }

  if (!state.audioContext) {
    const AudioConstructor = window.AudioContext || window.webkitAudioContext;
    state.audioContext = new AudioConstructor({ latencyHint: "interactive" });
    state.analyser = state.audioContext.createAnalyser();
    state.analyser.fftSize = 2048;
    state.analyser.minDecibels = -95;
    state.analyser.maxDecibels = -10;
    state.analyser.smoothingTimeConstant = state.settings.smoothing;

    state.freqData = new Uint8Array(state.analyser.frequencyBinCount);
    state.timeData = new Uint8Array(state.analyser.fftSize);
    state.prevFreqData = new Uint8Array(state.analyser.frequencyBinCount);
  }

  if (state.audioContext.state === "suspended") {
    await state.audioContext.resume();
  }

  ui.latencyValue.textContent = `Latency ${Math.round(state.audioContext.baseLatency * 1000)} ms`;
}

async function connectDeviceInput() {
  const selectedDevice = ui.deviceSelect.value || undefined;
  const constraints = {
    audio: {
      deviceId: selectedDevice ? { exact: selectedDevice } : undefined,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 2,
    },
    video: false,
  };

  disconnectCurrentSource();
  const stream = await navigator.mediaDevices.getUserMedia(constraints);
  const node = state.audioContext.createMediaStreamSource(stream);
  node.connect(state.analyser);

  state.sourceStream = stream;
  state.sourceNode = node;
  state.beatIntervals = [];
  state.bpm = 0;

  setMessage("Live input connected.", "success");
}

async function connectFileInput() {
  const file = ui.audioFile.files?.[0];
  if (!file) {
    throw new Error("Choose an audio file first.");
  }

  disconnectCurrentSource();

  const fileToken = file.name + "|" + file.size + "|" + file.lastModified;
  state.loadedFileToken = fileToken;

  state.mediaObjectUrl = URL.createObjectURL(file);
  const audio = new Audio(state.mediaObjectUrl);
  audio.loop = true;
  audio.crossOrigin = "anonymous";

  const node = state.audioContext.createMediaElementSource(audio);
  node.connect(state.analyser);
  node.connect(state.audioContext.destination);

  await audio.play();

  state.mediaElement = audio;
  state.sourceNode = node;
  state.beatIntervals = [];
  state.bpm = 0;

  audio.addEventListener("loadedmetadata", () => {
    updateFileTransportUi(true);
  });

  audio.addEventListener("play", () => {
    updateFileTransportUi(true);
  });

  audio.addEventListener("pause", () => {
    updateFileTransportUi(true);
  });

  updateFileTransportUi(true);
  setMessage(`Playing ${file.name} in loop mode.`, "success");
}

async function refreshAudioDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) {
    ui.deviceSelect.innerHTML = "<option>Audio input unavailable</option>";
    return;
  }

  const devices = await navigator.mediaDevices.enumerateDevices();
  const inputs = devices.filter((device) => device.kind === "audioinput");

  if (!inputs.length) {
    ui.deviceSelect.innerHTML = "<option value=''>No audio input devices found</option>";
    return;
  }

  const priorValue = ui.deviceSelect.value;
  ui.deviceSelect.innerHTML = inputs
    .map((device, index) => {
      const label = device.label || `Input ${index + 1}`;
      return `<option value="${device.deviceId}">${label}</option>`;
    })
    .join("");

  if (priorValue && inputs.some((device) => device.deviceId === priorValue)) {
    ui.deviceSelect.value = priorValue;
  }
}

function spawnParticlesIfNeeded() {
  if (state.particles.length >= 170) return;

  const targetCount = 170;
  for (let i = state.particles.length; i < targetCount; i += 1) {
    state.particles.push({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      vx: randomBetween(-1.2, 1.2),
      vy: randomBetween(-1.2, 1.2),
      drift: randomBetween(0.4, 2.2),
      radius: randomBetween(0.8, 2.8),
      glow: Math.random(),
    });
  }
}

function drawBackdrop(timeStamp, palette) {
  const radial = ctx.createRadialGradient(
    state.width * (0.35 + Math.sin(timeStamp * 0.00015) * 0.08),
    state.height * (0.35 + Math.cos(timeStamp * 0.00013) * 0.07),
    state.width * 0.08,
    state.width * 0.5,
    state.height * 0.52,
    state.width * 0.8,
  );

  radial.addColorStop(0, colorWithAlpha(palette.bgMid, 0.6));
  radial.addColorStop(1, colorWithAlpha(palette.bgDeep, 0.95));

  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, state.width, state.height);

  ctx.fillStyle = colorWithAlpha(palette.bgDeep, state.settings.trail);
  ctx.fillRect(0, 0, state.width, state.height);
}

function drawPulseTunnel(timeStamp, palette) {
  const centerX = state.width / 2;
  const centerY = state.height / 2;
  const maxRadius = Math.min(state.width, state.height) * 0.46;
  const ringCount = 13;

  ctx.save();
  ctx.translate(centerX, centerY);

  for (let i = 0; i < ringCount; i += 1) {
    const motion = (timeStamp * (0.00008 + state.features.bass * 0.00016) + i / ringCount) % 1;
    const radius = 22 + motion * maxRadius;
    const alpha = (1 - motion) * (0.2 + state.features.energy * 0.58 + state.beatPulse * 0.3);

    ctx.beginPath();
    ctx.lineWidth = 1 + (1 - motion) * (3 + state.features.bass * 8);
    ctx.strokeStyle = colorWithAlpha(i % 2 === 0 ? palette.accentA : palette.accentB, alpha);
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  const points = 132;
  const baseRadius = 56 + state.features.bass * 30;
  let smoothBand = 0;
  ctx.beginPath();
  for (let i = 0; i <= points; i += 1) {
    const pct = i / points;
    const angle = pct * Math.PI * 2;
    const dataIndex = Math.floor(pct * (state.freqData.length - 1));
    const raw = state.freqData[dataIndex] / 255;
    smoothBand = smoothBand * 0.66 + raw * 0.34;

    const shimmer = Math.sin(timeStamp * 0.0024 + pct * 26) * state.features.high * 6;
    const radius = baseRadius + smoothBand * (maxRadius * 0.23 + state.features.rms * 56) + shimmer;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();

  const shell = ctx.createRadialGradient(0, 0, baseRadius * 0.45, 0, 0, baseRadius * 1.45);
  shell.addColorStop(0, colorWithAlpha("#ffffff", clamp(0.08 + state.features.rms * 0.24, 0, 0.36)));
  shell.addColorStop(1, colorWithAlpha(palette.bgDeep, 0));
  ctx.fillStyle = shell;
  ctx.fill();

  ctx.lineWidth = 2 + state.features.energy * 4.8;
  ctx.strokeStyle = colorWithAlpha(palette.accentC, 0.78);
  ctx.stroke();

  ctx.lineWidth = 0.95 + state.features.high * 1.8;
  ctx.strokeStyle = colorWithAlpha("#eef5ff", 0.42 + state.features.high * 0.26);
  ctx.stroke();


  ctx.restore();
}

function drawParticleStorm(timeStamp, palette) {
  spawnParticlesIfNeeded();

  const speedScale = 0.5 + state.features.high * 2.8 + state.beatPulse * 1.5;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (let i = 0; i < state.particles.length; i += 1) {
    const particle = state.particles[i];

    particle.x += particle.vx * speedScale + Math.sin(timeStamp * 0.0012 + particle.drift) * 0.3;
    particle.y += particle.vy * speedScale + Math.cos(timeStamp * 0.0014 + particle.drift) * 0.3;

    if (particle.x < -30) particle.x = state.width + 30;
    if (particle.x > state.width + 30) particle.x = -30;
    if (particle.y < -30) particle.y = state.height + 30;
    if (particle.y > state.height + 30) particle.y = -30;

    const radius = particle.radius + state.features.bass * 3.6 + particle.glow * 1.2;
    const alpha = clamp(0.18 + state.features.high * 0.48, 0, 0.92);

    ctx.beginPath();
    ctx.fillStyle = colorWithAlpha(
      i % 3 === 0 ? palette.accentA : i % 3 === 1 ? palette.accentB : palette.accentC,
      alpha,
    );
    ctx.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawWaveRibbon(timeStamp, palette) {
  const centerY = state.height / 2;
  const sampleCount = 164;
  const smoothed = new Array(sampleCount + 1).fill(0);
  const midAmp = state.height * (0.08 + state.features.mid * 0.16 + state.features.rms * 0.08);

  let running = 0;
  for (let i = 0; i <= sampleCount; i += 1) {
    const pct = i / sampleCount;
    const idx = Math.floor(pct * (state.timeData.length - 1));
    const raw = (state.timeData[idx] - 128) / 128;
    running = running * 0.84 + raw * 0.16;
    smoothed[i] = running;
  }

  const gradient = ctx.createLinearGradient(0, centerY - midAmp, state.width, centerY + midAmp);
  gradient.addColorStop(0, colorWithAlpha(palette.accentA, 0.88));
  gradient.addColorStop(0.5, colorWithAlpha(palette.accentC, 0.82));
  gradient.addColorStop(1, colorWithAlpha(palette.accentB, 0.86));

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const layers = 3;
  for (let layer = 0; layer < layers; layer += 1) {
    const spread = layer - 1;
    const drift = Math.sin(timeStamp * 0.0012 + layer * 1.2) * (8 + state.features.bass * 20);
    const micro = 0.45 + layer * 0.32;

    ctx.beginPath();
    for (let i = 0; i <= sampleCount; i += 1) {
      const pct = i / sampleCount;
      const x = pct * state.width;
      const wave = smoothed[i];
      const envelope = Math.sin(pct * Math.PI);
      const shimmer = Math.sin(timeStamp * 0.0023 + pct * 14 + layer) * state.features.high * 5 * micro;

      const y =
        centerY +
        spread * (20 + state.features.mid * 28) +
        wave * midAmp * (0.78 + state.features.mid * 0.42) * envelope +
        drift +
        shimmer;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.lineWidth = layer === 1
      ? 5 + state.features.energy * 4.2
      : 1.3 + state.features.high * 1.8;
    ctx.strokeStyle = layer === 1
      ? gradient
      : colorWithAlpha(layer === 0 ? palette.accentC : palette.accentB, 0.34 + state.features.rms * 0.26);
    ctx.stroke();
  }

  const underGlow = ctx.createLinearGradient(0, centerY - midAmp * 0.2, 0, centerY + midAmp * 1.4);
  underGlow.addColorStop(0, colorWithAlpha(palette.accentC, 0.15 + state.features.mid * 0.12));
  underGlow.addColorStop(1, colorWithAlpha(palette.bgDeep, 0));
  ctx.fillStyle = underGlow;
  ctx.fillRect(0, centerY - midAmp * 0.2, state.width, midAmp * 1.6);

  ctx.restore();
}

function drawOrbitalBloom(timeStamp, palette) {
  const centerX = state.width / 2;
  const centerY = state.height / 2;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const petals = 9;
  for (let i = 0; i < petals; i += 1) {
    const angle = timeStamp * 0.00026 + i * ((Math.PI * 2) / petals);
    const radius = state.height * (0.2 + state.features.mid * 0.2) + Math.sin(timeStamp * 0.001 + i) * 22;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    const blobRadius = 56 + state.features.bass * 70 + Math.sin(timeStamp * 0.0018 + i) * 10;

    const glow = ctx.createRadialGradient(x, y, 0, x, y, blobRadius);
    glow.addColorStop(0, colorWithAlpha(i % 2 ? palette.accentA : palette.accentC, 0.58));
    glow.addColorStop(1, colorWithAlpha(palette.bgDeep, 0));

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, blobRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}



function drawBassForge(timeStamp, palette) {
  const barCount = 92;
  const lowBandLimit = Math.max(1, Math.floor(state.freqData.length * 0.26));
  const barWidth = state.width / barCount;

  ctx.save();
  ctx.translate(0, state.height);

  for (let i = 0; i < barCount; i += 1) {
    const index = Math.floor((i / Math.max(1, barCount - 1)) * (lowBandLimit - 1));
    const level = state.freqData[index] / 255;
    const height = 4 + level * (state.height * 0.54) * (0.68 + state.features.bass * 1.05);
    const x = i * barWidth;
    const alpha = clamp(0.16 + level * 0.78 + state.beatPulse * 0.08, 0, 0.95);

    const barInner = barWidth * 0.44;
    const barOffset = (barWidth - barInner) * 0.5;
    ctx.fillStyle = colorWithAlpha(i % 2 === 0 ? palette.accentA : palette.accentB, alpha);
    ctx.fillRect(x + barOffset, -height, barInner, height);
  }

  ctx.restore();

  const centerX = state.width / 2;
  const centerY = state.height * 0.72;
  const ringCount = 6;

  ctx.save();
  for (let i = 0; i < ringCount; i += 1) {
    const spread = i / Math.max(1, ringCount - 1);
    const radius = 24 + spread * state.width * 0.34 + state.features.bass * 128;
    const alpha = clamp((1 - spread) * (0.24 + state.beatPulse * 0.24), 0, 0.62);

    ctx.beginPath();
    ctx.lineWidth = 0.9 + (1 - spread) * (2.8 + state.features.bass * 4.8);
    ctx.strokeStyle = colorWithAlpha(palette.accentC, alpha);
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpectrumFlux(timeStamp, palette) {
  const bars = 84;
  const barWidth = state.width / bars;
  const binsPerBar = Math.max(1, Math.floor(state.freqData.length / bars));
  const floorY = state.height * 0.9;

  const floorGlow = ctx.createLinearGradient(0, floorY - state.height * 0.42, 0, state.height);
  floorGlow.addColorStop(0, colorWithAlpha(palette.bgDeep, 0));
  floorGlow.addColorStop(1, colorWithAlpha(palette.bgMid, 0.55));
  ctx.fillStyle = floorGlow;
  ctx.fillRect(0, floorY - state.height * 0.42, state.width, state.height * 0.46);

  let smoothed = 0;
  ctx.save();

  for (let i = 0; i < bars; i += 1) {
    const start = i * binsPerBar;
    const end = Math.min(state.freqData.length - 1, start + binsPerBar - 1);

    let sum = 0;
    for (let j = start; j <= end; j += 1) {
      sum += state.freqData[j];
    }

    const raw = (sum / Math.max(1, end - start + 1)) / 255;
    smoothed = smoothed * 0.64 + raw * 0.36;
    const level = Math.pow(smoothed, 0.9);

    const height = 10 + level * state.height * (0.48 + state.features.rms * 0.46);
    const x = i * barWidth + barWidth * 0.14;
    const width = barWidth * 0.72;

    let color = palette.accentA;
    const ratio = i / Math.max(1, bars - 1);
    if (ratio > 0.33 && ratio <= 0.66) {
      color = palette.accentB;
    } else if (ratio > 0.66) {
      color = palette.accentC;
    }

    const body = ctx.createLinearGradient(0, floorY - height, 0, floorY);
    body.addColorStop(0, colorWithAlpha(color, clamp(0.42 + level * 0.56, 0, 0.95)));
    body.addColorStop(1, colorWithAlpha(palette.bgDeep, 0.08));
    ctx.fillStyle = body;
    ctx.fillRect(x, floorY - height, width, height);

    ctx.fillStyle = colorWithAlpha(color, clamp(0.18 + level * 0.24, 0, 0.5));
    ctx.fillRect(x - width * 0.14, floorY - height - 1, width * 1.28, 2);

    ctx.fillStyle = colorWithAlpha("#eef6ff", clamp(0.1 + level * 0.35, 0, 0.5));
    ctx.fillRect(x, floorY - height - 1, width, 1);
  }

  ctx.restore();

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < bars; i += 1) {
    const start = i * binsPerBar;
    const end = Math.min(state.freqData.length - 1, start + binsPerBar - 1);
    let sum = 0;
    for (let j = start; j <= end; j += 1) {
      sum += state.freqData[j];
    }
    const level = (sum / Math.max(1, end - start + 1)) / 255;
    const y = floorY - (10 + Math.pow(level, 0.9) * state.height * (0.48 + state.features.rms * 0.46));
    const x = i * barWidth + barWidth * 0.5;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.lineWidth = 1.2 + state.features.high * 1.8;
  ctx.strokeStyle = colorWithAlpha(palette.accentC, 0.2 + state.features.high * 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawBandReactOverlay(timeStamp, palette, levels = state.features, options = {}) {
  const centerX = state.width / 2;
  const centerY = state.height / 2;
  const {
    bassBaseRadius = 40,
    midBaseRadius = 50,
    highBaseRadius = 60,
    bassRadiusScale = 230,
    midRadiusScale = 250,
    highRadiusScale = 280,
    bassLineBase = 1.4,
    bassLineScale = 5,
    midLineBase = 1.2,
    midLineScale = 4,
    highLineBase = 1,
    highLineScale = 3.8,
    midWave = 12,
    highWave = 16,
    showFlash = true,
  } = options;

  const bassRadius = bassBaseRadius + levels.bass * bassRadiusScale;
  const midRadius = midBaseRadius + levels.mid * midRadiusScale;
  const highRadius = highBaseRadius + levels.high * highRadiusScale;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  ctx.beginPath();
  ctx.arc(centerX, centerY, bassRadius, 0, Math.PI * 2);
  ctx.lineWidth = bassLineBase + levels.bass * bassLineScale;
  ctx.strokeStyle = colorWithAlpha(palette.accentA, clamp(0.12 + levels.bass * 0.42, 0, 0.75));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX, centerY, midRadius + Math.sin(timeStamp * 0.0018) * midWave, 0, Math.PI * 2);
  ctx.lineWidth = midLineBase + levels.mid * midLineScale;
  ctx.strokeStyle = colorWithAlpha(palette.accentB, clamp(0.12 + levels.mid * 0.42, 0, 0.75));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX, centerY, highRadius + Math.cos(timeStamp * 0.0024) * highWave, 0, Math.PI * 2);
  ctx.lineWidth = highLineBase + levels.high * highLineScale;
  ctx.strokeStyle = colorWithAlpha(palette.accentC, clamp(0.12 + levels.high * 0.42, 0, 0.75));
  ctx.stroke();

  const flash = clamp((levels.rms || state.features.rms) * 0.1 + state.beatPulse * 0.08, 0, 0.24);
  if (showFlash && flash > 0.01) {
    ctx.fillStyle = colorWithAlpha(palette.accentB, flash * 0.9);
    ctx.fillRect(0, 0, state.width, state.height);
  }

  ctx.restore();
}

function drawMercuryLattice(timeStamp, palette, levels = state.features) {
  const cols = 18;
  const rows = 14;
  const colStep = state.width / cols;
  const rowStep = state.height / rows;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (let r = 0; r <= rows; r += 1) {
    const y = r * rowStep;
    ctx.beginPath();
    for (let c = 0; c <= cols; c += 1) {
      const x = c * colStep;
      const warp = Math.sin(timeStamp * 0.0016 + c * 0.45 + r * 0.3) * 16 * levels.mid;
      const bassLift = Math.cos(timeStamp * 0.001 + r) * 12 * levels.bass;
      const px = x + warp;
      const py = y + bassLift;
      if (c === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }

    const alpha = clamp(0.1 + levels.rms * 0.42, 0, 0.7);
    ctx.strokeStyle = colorWithAlpha(r % 2 === 0 ? "#dde3ee" : palette.accentB, alpha);
    ctx.lineWidth = 0.7 + levels.high * 1.6;
    ctx.stroke();
  }

  for (let c = 0; c <= cols; c += 1) {
    const x = c * colStep;
    ctx.beginPath();
    for (let r = 0; r <= rows; r += 1) {
      const y = r * rowStep;
      const warp = Math.cos(timeStamp * 0.0014 + r * 0.5 + c * 0.25) * 14 * levels.mid;
      const highShimmer = Math.sin(timeStamp * 0.003 + c * 0.8 + r) * 6 * levels.high;
      const px = x + warp;
      const py = y + highShimmer;
      if (r === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }

    const alpha = clamp(0.08 + levels.high * 0.5, 0, 0.72);
    ctx.strokeStyle = colorWithAlpha(c % 2 === 0 ? palette.accentC : "#f7fbff", alpha);
    ctx.lineWidth = 0.7 + levels.mid * 1.2;
    ctx.stroke();
  }

  const fullscreenTarget = document.fullscreenElement || document.webkitFullscreenElement;
  const orbViewportScale = fullscreenTarget === ui.stageShell
    ? clamp(Math.min(state.width, state.height) / 760, 1.2, 1.42)
    : 1;
  const orbCount = 5;
  for (let i = 0; i < orbCount; i += 1) {
    const angle = timeStamp * 0.0009 + i * ((Math.PI * 2) / orbCount);
    const orbit = 80 + levels.bass * 190;
    const x = state.width / 2 + Math.cos(angle) * orbit;
    const y = state.height / 2 + Math.sin(angle * 1.3) * orbit * 0.42;
    const rmsLift = Math.pow(levels.rms, 0.92);
    const radius = (12 + rmsLift * 9.5) * orbViewportScale;
    const haloRadius = radius * (1.34 + rmsLift * 0.66 + levels.high * 0.1);

    const halo = ctx.createRadialGradient(x, y, radius * 0.34, x, y, haloRadius);
    halo.addColorStop(0, colorWithAlpha("#ffffff", 0.035 + rmsLift * 0.035));
    halo.addColorStop(0.2, colorWithAlpha(palette.accentB, 0.09 + rmsLift * 0.05));
    halo.addColorStop(0.5, colorWithAlpha(palette.accentC, 0.07 + rmsLift * 0.14));
    halo.addColorStop(0.82, colorWithAlpha(palette.accentC, 0.018 + rmsLift * 0.05));
    halo.addColorStop(1, colorWithAlpha(palette.bgDeep, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    const orb = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.14, x, y, radius);
    orb.addColorStop(0, colorWithAlpha("#ffffff", 0.84 + rmsLift * 0.07));
    orb.addColorStop(0.3, colorWithAlpha("#f7fbff", 0.38 + rmsLift * 0.08));
    orb.addColorStop(0.68, colorWithAlpha(palette.accentB, 0.28 + rmsLift * 0.16));
    orb.addColorStop(1, colorWithAlpha(palette.bgDeep, 0.03));
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMercuryScene(timeStamp, palette) {
  const levels = getBalancedBandLevels();

  drawMercuryLattice(timeStamp, palette, levels);

  const centerX = state.width / 2;
  const centerY = state.height / 2;
  const coreGlow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.min(state.width, state.height) * 0.22);
  coreGlow.addColorStop(0, colorWithAlpha("#f6fbff", 0.1 + levels.rms * 0.08));
  coreGlow.addColorStop(0.45, colorWithAlpha(palette.accentC, 0.08 + levels.high * 0.12));
  coreGlow.addColorStop(1, colorWithAlpha(palette.bgDeep, 0));
  ctx.fillStyle = coreGlow;
  ctx.fillRect(0, 0, state.width, state.height);

  drawBandReactOverlay(timeStamp, palette, levels, {
    bassBaseRadius: 41,
    midBaseRadius: 102,
    highBaseRadius: 164,
    bassRadiusScale: 164,
    midRadiusScale: 150,
    highRadiusScale: 136,
    bassLineScale: 4.7,
    midLineScale: 3.7,
    highLineScale: 3.2,
    midWave: 8,
    highWave: 11,
    showFlash: false,
  });
}

function drawTextBursts(deltaMs, palette) {
  if (!state.textBursts.length) return;

  ctx.save();
  ctx.font = "700 24px Syne, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = state.textBursts.length - 1; i >= 0; i -= 1) {
    const burst = state.textBursts[i];
    burst.life -= deltaMs * 0.00105;
    burst.y -= deltaMs * 0.035;

    if (burst.life <= 0) {
      state.textBursts.splice(i, 1);
      continue;
    }

    ctx.fillStyle = colorWithAlpha(palette.accentB, burst.life * 0.75);
    ctx.font = `700 ${Math.max(14, burst.size * burst.life)}px Syne, sans-serif`;
    ctx.fillText(burst.word, burst.x, burst.y);
  }

  ctx.restore();
}

function drawVignette(palette) {
  const vignette = ctx.createRadialGradient(
    state.width / 2,
    state.height / 2,
    state.width * 0.14,
    state.width / 2,
    state.height / 2,
    state.width * 0.7,
  );

  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, colorWithAlpha(palette.bgDeep, 0.68));

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, state.width, state.height);
}

function drawIdleScreen(timeStamp, palette) {
  drawBackdrop(timeStamp, palette);
  drawOrbitalBloom(timeStamp, palette);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = colorWithAlpha(palette.accentB, 0.9);
  ctx.font = "700 34px Syne, sans-serif";
  ctx.fillText("Press Start Visuals", state.width / 2, state.height / 2 - 10);

  ctx.fillStyle = "rgba(235, 241, 255, 0.72)";
  ctx.font = "500 14px IBM Plex Mono, monospace";
  ctx.fillText("Choose a live input or audio file, then start the visual engine.", state.width / 2, state.height / 2 + 24);
  ctx.restore();
}

function drawActiveScene(timeStamp, deltaMs) {
  const palette = getPalette();
  const sceneKey = ui.sceneSelect.value;
  const entry = sceneRegistry[sceneKey] || sceneRegistry.pulse;

  if (previousSceneKey && previousSceneKey !== sceneKey) {
    tearDownScene(previousSceneKey);
  }
  previousSceneKey = sceneKey;

  switchActiveBackend(entry.backend);

  if (entry.backend === "2d") {
    drawBackdrop(timeStamp, palette);
    entry.draw(timeStamp, palette, state, deltaMs);
    if (!entry.skipBandOverlay) {
      drawBandReactOverlay(timeStamp, palette);
    }
    drawTextBursts(deltaMs, palette);
    drawVignette(palette);
    return;
  }

  if (!entry.initialized && typeof entry.init === "function") {
    entry.init({ layers, state, palette });
    entry.initialized = true;
    if (typeof entry.resize === "function") {
      entry.resize({ width: state.width, height: state.height, dpr: state.dpr });
    }
  }
  entry.draw(timeStamp, palette, state, deltaMs);
}

function updateHud() {
  setMeter(ui.bassFill, state.features.bass);
  setMeter(ui.midFill, state.features.mid);
  setMeter(ui.highFill, state.features.high);
  setMeter(ui.energyFill, state.features.energy);

  ui.bpmReadout.textContent = state.bpm ? `${Math.round(state.bpm)} BPM` : "-- BPM";
  ui.volumeValue.textContent = `Volume ${state.features.rms.toFixed(2)}`;
  ui.fluxValue.textContent = `Flux ${state.features.flux.toFixed(2)}`;

  updateSceneBadge();
  updateFileTransportUi();
}

function renderFrame(timeStamp) {
  const deltaMs = clamp(timeStamp - state.lastFrameAt, 0, 120);
  state.lastFrameAt = timeStamp;
  state.phase += deltaMs * 0.001;

  if (state.running) {
    updateAudioFeatures(timeStamp);
  } else {
    state.beatPulse = clamp(state.beatPulse - deltaMs * 0.0032, 0, 1.5);
    clearAudioData();
  }

  state.beatPulse = clamp(state.beatPulse - deltaMs * 0.0044, 0, 1.7);

  const palette = getPalette();

  if (!state.running) {
    switchActiveBackend("2d");
    drawIdleScreen(timeStamp, palette);
  } else {
    drawActiveScene(timeStamp, deltaMs);
  }

  if (timeStamp - state.lastHudAt > 75) {
    updateHud();
    state.lastHudAt = timeStamp;
  }

  requestAnimationFrame(renderFrame);
}

async function startVisuals() {
  try {
    await ensureAudioEngine();

    if (ui.sourceMode.value === "device") {
      await connectDeviceInput();
      await refreshAudioDevices();
    } else {
      const selectedFile = ui.audioFile.files?.[0];
      const nextToken = selectedFile
        ? selectedFile.name + "|" + selectedFile.size + "|" + selectedFile.lastModified
        : "";
      const canReuse = state.mediaElement && nextToken && nextToken === state.loadedFileToken;

      if (canReuse) {
        await state.mediaElement.play();
        updateFileTransportUi(true);
        setMessage(`Resumed ${selectedFile.name}.`, "success");
      } else {
        await connectFileInput();
      }
    }

    state.running = true;
    state.energyHistory = [];
    state.lastBeatAt = 0;
    setBadgeState("live");
  } catch (error) {
    state.running = false;
    setBadgeState("warn");
    setMessage(error.message || "Unable to start visuals.", "error");
  }
}

function stopVisuals() {
  if (ui.sourceMode.value === "file" && state.mediaElement) {
    state.mediaElement.pause();
  } else {
    disconnectCurrentSource();
  }

  state.running = false;
  setBadgeState("idle");
  setMessage("Visual engine stopped.");
  updateFileTransportUi(true);

  if (state.audioContext?.state === "running") {
    state.audioContext.suspend().catch(() => {
      // ignore suspend errors
    });
  }
}

function shuffleLook() {
  const paletteKeys = Object.keys(palettes);
  const paletteIndex = Math.floor(Math.random() * paletteKeys.length);
  const sceneIndex = Math.floor(Math.random() * scenePool.length);

  ui.paletteSelect.value = paletteKeys[paletteIndex];
  ui.sceneSelect.value = scenePool[sceneIndex];

  applyPaletteToUi();
  updateSceneBadge();
  setMessage("Look shuffled.", "success");
}

function applyMoodPrompt() {
  const prompt = ui.moodInput.value.trim();
  if (!prompt) {
    setMessage("Enter a mood prompt first.", "error");
    return;
  }

  const seed = hashString(prompt.toLowerCase());
  state.promptSeed = seed;
  state.promptWords = prompt
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z0-9-]/gi, ""))
    .filter(Boolean)
    .slice(0, 8);

  const paletteKeys = Object.keys(palettes);
  ui.paletteSelect.value = paletteKeys[seed % paletteKeys.length];

  const forcedScene = scenePool[(seed >> 3) % scenePool.length];
  ui.sceneSelect.value = forcedScene;

  const mappedSensitivity = 0.75 + ((seed % 100) / 100) * 0.9;
  const mappedBoost = 0.75 + (((seed >> 5) % 100) / 100) * 1.35;
  const mappedTrail = 0.06 + (((seed >> 8) % 100) / 100) * 0.18;

  setCurveSliderValue(ui.sensitivity, clamp(mappedSensitivity, 0.6, 1.8), controlCurves.sensitivity);
  ui.energyBoost.value = clamp(mappedBoost, 0.5, 2.3).toFixed(2);
  ui.trail.value = clamp(mappedTrail, 0.03, 0.35).toFixed(2);

  syncSettingsFromSliders();
  applyPaletteToUi();
  updateSceneBadge();

  setMessage(`Mood applied: "${prompt}"`, "success");
}

async function toggleFullscreen() {
  const fullscreenTarget = document.fullscreenElement || document.webkitFullscreenElement;

  if (fullscreenTarget === ui.stageShell) {
    if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
    return;
  }

  if (fullscreenTarget && fullscreenTarget !== ui.stageShell) {
    if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  }

  const requestFullscreen = ui.stageShell.requestFullscreen || ui.stageShell.webkitRequestFullscreen;
  if (!requestFullscreen) {
    throw new Error("Fullscreen is not supported in this browser.");
  }

  if (requestFullscreen === ui.stageShell.requestFullscreen) {
    try {
      await ui.stageShell.requestFullscreen({ navigationUI: "hide" });
    } catch {
      await ui.stageShell.requestFullscreen();
    }
  } else {
    requestFullscreen.call(ui.stageShell);
  }

  resizeCanvas();
  window.setTimeout(resizeCanvas, 80);
}

function handleSceneHotkey(key) {
  const sceneMap = {
    "1": "pulse",
    "2": "particles",
    "3": "ribbon",
    "4": "bloom",
    "5": "bassforge",
    "6": "spectrum",
    "7": "mercury",
  };

  const mapped = sceneMap[key];
  if (!mapped) return;

  ui.sceneSelect.value = mapped;
  updateSceneBadge();
  setMessage("Scene set: " + sceneNames[mapped] + ".");
}

function handleKeydown(event) {
  const activeTag = document.activeElement?.tagName?.toLowerCase();
  if (activeTag === "input" || activeTag === "select" || activeTag === "textarea") {
    return;
  }

  if (event.key === " " || event.code === "Space") {
    event.preventDefault();
    registerBeat(performance.now(), Math.max(0.5, state.features.energy));
    return;
  }

  if (event.key.toLowerCase() === "f") {
    toggleFullscreen().catch(() => {
      setMessage("Fullscreen was blocked by the browser.", "error");
    });
    return;
  }

  handleSceneHotkey(event.key.toLowerCase());
}

function bindEvents() {
  ui.sourceMode.addEventListener("change", () => {
    updateSourceFields();
  });

  ui.sceneSelect.addEventListener("change", () => {
    updateSceneBadge();
  });

  ui.paletteSelect.addEventListener("change", () => {
    applyPaletteToUi();
  });

  [ui.sensitivity, ui.smoothing, ui.trail, ui.energyBoost].forEach((input) => {
    input.addEventListener("input", syncSettingsFromSliders);
  });

  ui.startButton.addEventListener("click", () => {
    startVisuals();
  });

  ui.stopButton.addEventListener("click", () => {
    stopVisuals();
  });

  ui.applyMoodButton.addEventListener("click", () => {
    applyMoodPrompt();
  });

  ui.shuffleButton.addEventListener("click", () => {
    shuffleLook();
  });

  ui.savePresetButton.addEventListener("click", () => {
    saveCurrentPreset();
  });

  ui.loadPresetButton.addEventListener("click", () => {
    loadSelectedPreset();
  });

  ui.deletePresetButton.addEventListener("click", () => {
    deleteSelectedPreset();
  });

  ui.presetSelect.addEventListener("change", () => {
    if (ui.presetSelect.value) {
      ui.presetName.value = ui.presetSelect.value;
    }
    updatePresetActionState();
  });

  ui.presetName.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    saveCurrentPreset();
  });

  ui.fullscreenButton.addEventListener("click", () => {
    toggleFullscreen().catch(() => {
      setMessage("Fullscreen was blocked by the browser.", "error");
    });
  });

  ui.audioFile.addEventListener("change", () => {
    updateFileTransportUi(true);
    if (state.running && ui.sourceMode.value === "file") {
      startVisuals();
    }
  });

  ui.deviceSelect.addEventListener("change", () => {
    if (state.running && ui.sourceMode.value === "device") {
      startVisuals();
    }
  });

  ui.filePlayPause.addEventListener("click", () => {
    if (!state.mediaElement) {
      startVisuals();
      return;
    }

    if (state.mediaElement.paused) {
      state.mediaElement.play().then(() => {
        state.running = true;
        setBadgeState("live");
        updateFileTransportUi(true);
      }).catch(() => {
        setMessage("Unable to resume file playback.", "error");
      });
    } else {
      state.mediaElement.pause();
      state.running = false;
      setBadgeState("idle");
      updateFileTransportUi(true);
    }
  });

  ui.fileProgress.addEventListener("input", () => {
    if (!state.mediaElement) return;
    const nextTime = Number.parseFloat(ui.fileProgress.value);
    if (!Number.isFinite(nextTime)) return;
    state.mediaElement.currentTime = nextTime;
    updateFileTransportUi(true);
  });

  window.addEventListener("resize", resizeCanvas);
  const refreshAfterFullscreen = () => {
    resizeCanvas();
    window.setTimeout(resizeCanvas, 60);
  };
  document.addEventListener("fullscreenchange", refreshAfterFullscreen);
  document.addEventListener("webkitfullscreenchange", refreshAfterFullscreen);
  window.addEventListener("keydown", handleKeydown);

  if (navigator.mediaDevices?.addEventListener) {
    navigator.mediaDevices.addEventListener("devicechange", () => {
      refreshAudioDevices().catch(() => {
        setMessage("Input device list could not be refreshed.", "error");
      });
    });
  }
}

function init() {
  resizeCanvas();

  if (window.ResizeObserver) {
    const stageResizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    stageResizeObserver.observe(ui.stageShell);
  }
  syncSettingsFromSliders();
  updateSourceFields();
  updateSceneBadge();
  applyPaletteToUi();
  loadPresetsFromStorage();
  setBadgeState("idle");
  setMessage("Choose a live input or audio file, then press Start Visuals.");

  refreshAudioDevices().catch(() => {
    setMessage("Could not read audio devices yet. Press Start to request permission.", "error");
  });

  bindEvents();
  requestAnimationFrame(renderFrame);
}

init();
