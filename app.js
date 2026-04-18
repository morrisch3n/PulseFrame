import * as THREE from "three";

const canvas = document.getElementById("vjCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const ui = {
  sourceMode: document.getElementById("sourceMode"),
  deviceSelect: document.getElementById("deviceSelect"),
  audioFile: document.getElementById("audioFile"),
  deviceField: document.getElementById("deviceField"),
  fileField: document.getElementById("fileField"),
  youtubeField: document.getElementById("youtubeField"),
  youtubeUrl: document.getElementById("youtubeUrl"),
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
  auto: "AI Director",
  pulse: "Pulse Tunnel",
  particles: "Particle Storm",
  ribbon: "Wave Ribbon",
  bloom: "Orbital Bloom",
  bassforge: "Bass Forge",
  spectrum: "Spectrum Flux",
  mercury: "Mercury Lattice",
  nebula: "Nebula Field (3D)",
  crystalline: "Crystalline (3D)",
  terrain: "Terrain Wave (3D)",
  torus: "Torus Knot (3D)",
};

const scenePool = [
  "pulse",
  "particles",
  "ribbon",
  "bloom",
  "bassforge",
  "spectrum",
  "mercury",
  "nebula",
  "crystalline",
  "terrain",
  "torus",
];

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
  lastSceneSwitchAt: 0,
  autoScene: "pulse",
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
  youtubeUrl: "",
  youtubeAudioUrl: "",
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
};

const renderer3d = {
  renderer: null,
  activeScene: null,
  activeCamera: null,
  sceneObjects: null,
  initialized: false,
};

function initThreeJS() {
  if (renderer3d.initialized) return;
  renderer3d.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer3d.renderer.setSize(state.width, state.height);
  renderer3d.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer3d.initialized = true;
}

function disposeThreeScene() {
  if (renderer3d.activeScene) {
    renderer3d.activeScene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    renderer3d.activeScene = null;
  }
  renderer3d.sceneObjects = null;
  renderer3d.activeCamera = null;
}

function resizeThreeRenderer() {
  if (!renderer3d.initialized) return;
  renderer3d.renderer.setSize(state.width, state.height);
  if (renderer3d.activeCamera && renderer3d.activeCamera.aspect) {
    renderer3d.activeCamera.aspect = state.width / state.height;
    renderer3d.activeCamera.updateProjectionMatrix();
  }
}

function hexToThreeColor(hex) {
  return new THREE.Color(hex);
}

function paletteToThreeColors(palette) {
  return {
    bgDeep: hexToThreeColor(palette.bgDeep),
    bgMid: hexToThreeColor(palette.bgMid),
    accentA: hexToThreeColor(palette.accentA),
    accentB: hexToThreeColor(palette.accentB),
    accentC: hexToThreeColor(palette.accentC),
  };
}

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

  const mode = ui.sourceMode.value;
  const showTransport = mode === "file" || mode === "youtube";
  ui.fileTransport.hidden = !showTransport;

  if (!showTransport) return;

  const media = state.mediaElement;
  if (!media) {
    if (mode === "file") {
      const selected = ui.audioFile.files?.[0];
      ui.fileName.textContent = selected ? selected.name : "No file loaded";
    } else {
      const url = ui.youtubeUrl?.value?.trim();
      const ytId = url ? extractYouTubeId(url) : "";
      ui.fileName.textContent = url ? "YouTube: " + (ytId || "video") : "No YouTube URL";
    }
    ui.fileTime.textContent = "00:00 / 00:00";
    ui.fileProgress.max = "1";
    ui.fileProgress.value = "0";
    ui.fileProgress.disabled = true;
    ui.filePlayPause.disabled = true;
    ui.filePlayPause.textContent = "Play";
    return;
  }

  const duration = Number.isFinite(media.duration) ? media.duration : 0;
  if (mode === "youtube" && state.youtubeUrl) {
    const ytId = extractYouTubeId(state.youtubeUrl);
    ui.fileName.textContent = "YouTube: " + (ytId || "video");
  } else {
    ui.fileName.textContent = state.loadedFileToken ? state.loadedFileToken.split("|")[0] : "Loaded file";
  }
  ui.fileTime.textContent = formatClock(media.currentTime) + " / " + formatClock(duration);

  ui.fileProgress.max = String(duration > 0 ? duration : 1);
  ui.fileProgress.value = String(clamp(media.currentTime, 0, duration || 1));
  ui.fileProgress.disabled = duration <= 0;

  ui.filePlayPause.disabled = false;
  ui.filePlayPause.textContent = media.paused ? "Play" : "Pause";
}

function extractYouTubeId(url) {
  if (!url) return "";
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : "";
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
      scene: typeof normalizedScene === "string" && sceneNames[normalizedScene] ? normalizedScene : "auto",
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
  const selected = ui.sceneSelect.value;
  const activeScene = selected === "auto" ? state.autoScene : selected;
  ui.sceneBadge.textContent = `Scene: ${sceneNames[activeScene]}`;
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
  resizeThreeRenderer();
}

function updateSourceFields() {
  const mode = ui.sourceMode.value;
  ui.deviceField.hidden = mode !== "device";
  ui.fileField.hidden = mode !== "file";
  ui.youtubeField.hidden = mode !== "youtube";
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

function chooseSceneFromFeatures() {
  const { bass, mid, high, flux, rms } = state.features;
  const scores = {
    pulse: bass * 1.22 + state.beatPulse * 0.6 + rms * 0.35,
    particles: high * 1.22 + flux * 0.9 + state.beatPulse * 0.2,
    ribbon: mid * 1.25 + (1 - rms) * 0.4 + bass * 0.18,
    bloom: rms * 1.05 + mid * 0.8 + state.beatPulse * 0.45,
    bassforge: bass * 1.95 + state.beatPulse * 0.7 + rms * 0.2,
    spectrum: rms * 1.1 + flux * 1.15 + bass * 0.35 + high * 0.5,
    mercury: bass * 1.05 + mid * 1.4 + rms * 1.15 + state.beatPulse * 0.3,
    nebula: flux * 1.3 + high * 1.1 + energy * 0.9 + rms * 0.5,
    crystalline: bass * 1.4 + state.beatPulse * 0.8 + mid * 0.9,
    terrain: mid * 1.3 + rms * 1.0 + flux * 0.8 + bass * 0.6,
    torus: energy * 1.2 + bass * 1.1 + high * 0.9 + flux * 0.7,
  };

  let bestScene = "pulse";
  let bestScore = Number.NEGATIVE_INFINITY;
  Object.entries(scores).forEach(([scene, score]) => {
    if (score > bestScore) {
      bestScore = score;
      bestScene = scene;
    }
  });

  return bestScene;
}

function maybeSwitchAutoScene(timeStamp) {
  if (ui.sceneSelect.value !== "auto") return;
  if (timeStamp - state.lastSceneSwitchAt < 9000) return;

  const nextScene = chooseSceneFromFeatures();
  if (nextScene === state.autoScene) return;

  state.autoScene = nextScene;
  state.lastSceneSwitchAt = timeStamp;
  updateSceneBadge();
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
  maybeSwitchAutoScene(timeStamp);
}

function clearAudioData() {
  state.features.bass = 0;
  state.features.mid = 0;
  state.features.high = 0;
  state.features.energy = 0;
  state.features.flux = 0;
  state.features.rms = 0;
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
  state.youtubeUrl = "";
  state.youtubeAudioUrl = "";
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

async function connectYouTubeInput() {
  const url = ui.youtubeUrl?.value?.trim();
  if (!url) {
    throw new Error("Enter a YouTube URL first.");
  }
  if (!url.includes("youtube.com/") && !url.includes("youtu.be/")) {
    throw new Error("Invalid YouTube URL.");
  }

  disconnectCurrentSource();

  state.youtubeUrl = url;
  const proxyUrl = "/youtube_audio?url=" + encodeURIComponent(url);
  state.youtubeAudioUrl = proxyUrl;

  const audio = document.createElement("audio");
  audio.crossOrigin = "anonymous";
  audio.src = proxyUrl;
  audio.preload = "auto";

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("error", onError);
    };

    const onCanPlay = async () => {
      cleanup();
      try {
        const node = state.audioContext.createMediaElementSource(audio);
        node.connect(state.analyser);
        node.connect(state.audioContext.destination);

        await audio.play();

        state.mediaElement = audio;
        state.sourceNode = node;
        state.beatIntervals = [];
        state.bpm = 0;

        updateFileTransportUi(true);
        setMessage("YouTube audio stream started.", "success");
        resolve();
      } catch (err) {
        reject(err);
      }
    };

    const onError = () => {
      cleanup();
      const error = audio.error;
      let msg = "Failed to load YouTube audio.";
      if (error) {
        switch (error.code) {
          case 1: msg = "Audio loading aborted."; break;
          case 2: msg = "Network error while loading audio."; break;
          case 3: msg = "Audio decoding error. The format may not be supported."; break;
          case 4: msg = "Audio source not supported."; break;
        }
      }
      reject(new Error(msg));
    };

    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("error", onError);

    // Fallback timeout in case events don't fire
    setTimeout(() => {
      cleanup();
      reject(new Error("YouTube audio load timed out. The video may be restricted or unavailable."));
    }, 30000);
  });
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

function getNebulaShapePosition(shape, t, i, count) {
  const pct = i / count;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  switch (shape) {
    case 0: { // Fibonacci sphere - very even distribution
      const phi = Math.acos(1 - 2 * (i + 0.5) / count);
      const theta = goldenAngle * i;
      const r = 30;
      return {
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta),
        z: r * Math.cos(phi),
      };
    }
    case 1: { // Gentle spiral
      const angle = pct * Math.PI * 10;
      const r = 8 + pct * 25;
      const spread = Math.sin(pct * Math.PI) * 6;
      return {
        x: r * Math.cos(angle),
        y: spread,
        z: r * Math.sin(angle),
      };
    }
    case 2: { // Torus - smooth ring
      const u = pct * Math.PI * 2;
      const v = (i % 60) / 60 * Math.PI * 2;
      const R = 22;
      const r = 8;
      return {
        x: (R + r * Math.cos(v)) * Math.cos(u),
        y: r * Math.sin(v),
        z: (R + r * Math.cos(v)) * Math.sin(u),
      };
    }
    case 3: { // Flowing wave surface
      const gridSize = Math.ceil(Math.sqrt(count));
      const gx = (i % gridSize) / gridSize;
      const gy = Math.floor(i / gridSize) / gridSize;
      const x = (gx - 0.5) * 60;
      const z = (gy - 0.5) * 60;
      return {
        x,
        y: Math.sin(x * 0.12 + z * 0.08) * 8,
        z,
      };
    }
    case 4: { // Double helix - organic
      const angle = pct * Math.PI * 8;
      const r = 12;
      const y = (pct - 0.5) * 50;
      const offset = (i % 2 === 0) ? 0 : Math.PI;
      return {
        x: r * Math.cos(angle + offset),
        y,
        z: r * Math.sin(angle + offset),
      };
    }
    default: { // Calm dispersed cloud
      const theta = goldenAngle * i;
      const r = 15 + pct * 20;
      return {
        x: r * Math.cos(theta),
        y: (Math.random() - 0.5) * 15,
        z: r * Math.sin(theta),
      };
    }
  }
}

function buildNebulaScene(palette) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(palette.bgDeep, 0.015);

  const camera = new THREE.PerspectiveCamera(60, state.width / state.height, 0.1, 1000);
  camera.position.z = 55;

  const threeColors = paletteToThreeColors(palette);

  // Fewer particles for cleaner look
  const particleCount = 1200;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const targetPositions = new Float32Array(particleCount * 3);
  const prevTargetPositions = new Float32Array(particleCount * 3);
  const velocities = new Float32Array(particleCount * 3);
  const particleSizes = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const pos = getNebulaShapePosition(0, 0, i, particleCount);
    positions[i * 3] = pos.x;
    positions[i * 3 + 1] = pos.y;
    positions[i * 3 + 2] = pos.z;
    targetPositions[i * 3] = pos.x;
    targetPositions[i * 3 + 1] = pos.y;
    targetPositions[i * 3 + 2] = pos.z;
    prevTargetPositions[i * 3] = pos.x;
    prevTargetPositions[i * 3 + 1] = pos.y;
    prevTargetPositions[i * 3 + 2] = pos.z;
    velocities[i * 3] = 0;
    velocities[i * 3 + 1] = 0;
    velocities[i * 3 + 2] = 0;

    // Soft color assignment with variation
    const colorMix = Math.sin(i * 0.05) * 0.5 + 0.5;
    if (colorMix < 0.33) {
      colors[i * 3] = threeColors.accentA.r;
      colors[i * 3 + 1] = threeColors.accentA.g;
      colors[i * 3 + 2] = threeColors.accentA.b;
    } else if (colorMix < 0.66) {
      colors[i * 3] = threeColors.accentB.r;
      colors[i * 3 + 1] = threeColors.accentB.g;
      colors[i * 3 + 2] = threeColors.accentB.b;
    } else {
      colors[i * 3] = threeColors.accentC.r;
      colors[i * 3 + 1] = threeColors.accentC.g;
      colors[i * 3 + 2] = threeColors.accentC.b;
    }

    particleSizes[i] = 0.5 + Math.random() * 0.8;
  }

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(particleSizes, 1));

  const mat = new THREE.PointsMaterial({
    size: 0.35,
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const particles = new THREE.Points(geo, mat);
  scene.add(particles);

  // Subtle constellation lines - fewer, softer
  const lineCount = 80;
  const lineGeo = new THREE.BufferGeometry();
  const linePositions = new Float32Array(lineCount * 6);
  const lineColors = new Float32Array(lineCount * 6);

  for (let i = 0; i < lineCount * 6; i++) {
    linePositions[i] = 0;
    lineColors[i] = 0;
  }

  lineGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setAttribute("color", new THREE.BufferAttribute(lineColors, 3));

  const lineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
  });

  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);

  return {
    scene,
    camera,
    particles,
    lines,
    targetPositions,
    prevTargetPositions,
    velocities,
    threeColors,
    currentShape: 0,
    nextShape: 1,
    shapeTimer: 0,
    morphProgress: 0,
  };
}

function drawNebulaScene(timeStamp, palette) {
  initThreeJS();

  if (!renderer3d.sceneObjects || renderer3d.sceneObjects.type !== "nebula") {
    disposeThreeScene();
    renderer3d.sceneObjects = buildNebulaScene(palette);
    renderer3d.sceneObjects.type = "nebula";
    renderer3d.activeScene = renderer3d.sceneObjects.scene;
    renderer3d.activeCamera = renderer3d.sceneObjects.camera;
  }

  const obj = renderer3d.sceneObjects;
  const { particles, lines, targetPositions, prevTargetPositions, velocities, threeColors } = obj;
  const { bass, mid, high, energy, flux } = state.features;
  const time = timeStamp * 0.001;

  // Slow, comfortable shape morphing
  const shapeInterval = 12; // seconds between shape changes - much slower
  obj.shapeTimer += 0.004 + energy * 0.008; // gentle progression

  // Smooth morph progress (0 to 1 within each interval)
  const rawProgress = (obj.shapeTimer % shapeInterval) / shapeInterval;
  // Use smoothstep easing for comfortable transitions
  obj.morphProgress = rawProgress * rawProgress * (3 - 2 * rawProgress);

  // Determine current and next shapes
  const shapeIndex = Math.floor(obj.shapeTimer / shapeInterval);
  const currentShape = shapeIndex % 6;
  const nextShape = (shapeIndex + 1) % 6;

  // If shape changed, update prev targets and generate new targets
  if (currentShape !== obj.currentShape) {
    obj.currentShape = currentShape;
    const count = particles.geometry.attributes.position.count;

    // Save current targets as previous
    for (let i = 0; i < count * 3; i++) {
      prevTargetPositions[i] = targetPositions[i];
    }

    // Generate new targets
    for (let i = 0; i < count; i++) {
      const pos = getNebulaShapePosition(nextShape, time, i, count);
      targetPositions[i * 3] = pos.x;
      targetPositions[i * 3 + 1] = pos.y;
      targetPositions[i * 3 + 2] = pos.z;
    }
  }

  // Update particle positions with smooth morphing
  const positions = particles.geometry.attributes.position.array;
  const colors = particles.geometry.attributes.color.array;
  const count = particles.geometry.attributes.position.count;
  const t = obj.morphProgress;

  // Very gentle parameters
  const baseLerp = 0.012;
  const lerpSpeed = baseLerp + energy * 0.015;
  const chaos = flux * 1.5 + high * 1.0; // much less chaotic
  const breathe = 1 + Math.sin(time * 0.5) * 0.05 + bass * 0.08; // gentle breathing

  for (let i = 0; i < count; i++) {
    const idx = i * 3;

    // Smooth interpolation between prev and next shape
    const tx = prevTargetPositions[idx] * (1 - t) + targetPositions[idx] * t;
    const ty = prevTargetPositions[idx + 1] * (1 - t) + targetPositions[idx + 1] * t;
    const tz = prevTargetPositions[idx + 2] * (1 - t) + targetPositions[idx + 2] * t;

    // Very subtle organic noise
    const noisePhase = time * 0.3 + i * 0.02;
    const noiseX = Math.sin(noisePhase) * chaos * 0.5;
    const noiseY = Math.cos(noisePhase * 0.7) * chaos * 0.5;
    const noiseZ = Math.sin(noisePhase * 0.5) * chaos * 0.5;

    // Bass creates gentle expansion (not explosion)
    const expansion = bass > 0.4 ? bass * 2 : 0;
    const dist = Math.sqrt(tx * tx + ty * ty + tz * tz) + 0.001;

    const finalTx = (tx + noiseX) * breathe + (tx / dist) * expansion;
    const finalTy = (ty + noiseY) * breathe + (ty / dist) * expansion;
    const finalTz = (tz + noiseZ) * breathe + (tz / dist) * expansion;

    // Velocity-based smoothing for organic movement
    velocities[idx] += (finalTx - positions[idx]) * lerpSpeed;
    velocities[idx + 1] += (finalTy - positions[idx + 1]) * lerpSpeed;
    velocities[idx + 2] += (finalTz - positions[idx + 2]) * lerpSpeed;

    // Strong damping for smoothness
    velocities[idx] *= 0.88;
    velocities[idx + 1] *= 0.88;
    velocities[idx + 2] *= 0.88;

    positions[idx] += velocities[idx];
    positions[idx + 1] += velocities[idx + 1];
    positions[idx + 2] += velocities[idx + 2];

    // Subtle color shifts - don't change every frame
    const colorPhase = Math.sin(time * 0.2 + i * 0.03) * 0.5 + 0.5;
    const intensity = 0.6 + energy * 0.3 + (bass > 0.5 ? 0.2 : 0);
    const beatGlow = state.beatPulse * 0.3;

    if (colorPhase < 0.33) {
      colors[idx] = (threeColors.accentA.r * 0.7 + threeColors.accentB.r * 0.3) * intensity + beatGlow;
      colors[idx + 1] = (threeColors.accentA.g * 0.7 + threeColors.accentB.g * 0.3) * intensity + beatGlow;
      colors[idx + 2] = (threeColors.accentA.b * 0.7 + threeColors.accentB.b * 0.3) * intensity + beatGlow;
    } else if (colorPhase < 0.66) {
      colors[idx] = (threeColors.accentB.r * 0.7 + threeColors.accentC.r * 0.3) * intensity + beatGlow;
      colors[idx + 1] = (threeColors.accentB.g * 0.7 + threeColors.accentC.g * 0.3) * intensity + beatGlow;
      colors[idx + 2] = (threeColors.accentB.b * 0.7 + threeColors.accentC.b * 0.3) * intensity + beatGlow;
    } else {
      colors[idx] = (threeColors.accentC.r * 0.7 + threeColors.accentA.r * 0.3) * intensity + beatGlow;
      colors[idx + 1] = (threeColors.accentC.g * 0.7 + threeColors.accentA.g * 0.3) * intensity + beatGlow;
      colors[idx + 2] = (threeColors.accentC.b * 0.7 + threeColors.accentA.b * 0.3) * intensity + beatGlow;
    }
  }

  particles.geometry.attributes.position.needsUpdate = true;
  particles.geometry.attributes.color.needsUpdate = true;

  // Very gentle rotation
  particles.rotation.y += 0.0004 + mid * 0.001;
  particles.rotation.x += 0.0002 + energy * 0.0005;

  // Sparse, soft constellation lines
  const linePositions = lines.geometry.attributes.position.array;
  const lineColors = lines.geometry.attributes.color.array;
  const lineCount = linePositions.length / 6;
  const connectDistance = 14 + high * 4;
  const connectOpacity = 0.06 + energy * 0.1;

  let lineIdx = 0;
  for (let i = 0; i < count && lineIdx < lineCount; i += 40) {
    const ix = positions[i * 3];
    const iy = positions[i * 3 + 1];
    const iz = positions[i * 3 + 2];

    for (let j = i + 20; j < count && lineIdx < lineCount; j += 55) {
      const jx = positions[j * 3];
      const jy = positions[j * 3 + 1];
      const jz = positions[j * 3 + 2];

      const dx = ix - jx;
      const dy = iy - jy;
      const dz = iz - jz;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist < connectDistance) {
        const alpha = (1 - dist / connectDistance) * connectOpacity;
        const l = lineIdx * 6;

        linePositions[l] = ix;
        linePositions[l + 1] = iy;
        linePositions[l + 2] = iz;
        linePositions[l + 3] = jx;
        linePositions[l + 4] = jy;
        linePositions[l + 5] = jz;

        lineColors[l] = threeColors.accentA.r * alpha;
        lineColors[l + 1] = threeColors.accentA.g * alpha;
        lineColors[l + 2] = threeColors.accentA.b * alpha;
        lineColors[l + 3] = threeColors.accentB.r * alpha;
        lineColors[l + 4] = threeColors.accentB.g * alpha;
        lineColors[l + 5] = threeColors.accentB.b * alpha;

        lineIdx++;
      }
    }
  }

  // Hide unused lines
  for (let i = lineIdx * 6; i < linePositions.length; i++) {
    linePositions[i] = 0;
  }

  lines.geometry.attributes.position.needsUpdate = true;
  lines.geometry.attributes.color.needsUpdate = true;
  lines.material.opacity = connectOpacity;

  // Gentle camera - very subtle movement
  renderer3d.activeCamera.position.z = 55 - energy * 5;
  renderer3d.activeCamera.position.x = Math.sin(time * 0.15) * 3 * energy;
  renderer3d.activeCamera.position.y = Math.cos(time * 0.1) * 2 * energy;
  renderer3d.activeCamera.lookAt(0, 0, 0);

  renderer3d.renderer.render(renderer3d.activeScene, renderer3d.activeCamera);
  ctx.drawImage(renderer3d.renderer.domElement, 0, 0, state.width, state.height);
}

function buildCrystallineScene(palette) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(palette.bgDeep, 0.025);

  const camera = new THREE.PerspectiveCamera(75, state.width / state.height, 0.1, 1000);
  camera.position.z = 40;

  const threeColors = paletteToThreeColors(palette);

  // Create crystal shards with vertex displacement
  const shards = [];
  for (let i = 0; i < 6; i++) {
    const geo = new THREE.IcosahedronGeometry(5 + i * 2.5, 1);
    const baseVertices = geo.attributes.position.array.slice();

    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? threeColors.accentA : i % 3 === 1 ? threeColors.accentB : threeColors.accentC,
      wireframe: true,
      transparent: true,
      opacity: 0.35 - i * 0.04,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.baseVertices = baseVertices;
    mesh.userData.layer = i;
    mesh.userData.rotationSpeed = {
      x: (Math.random() - 0.5) * 0.01,
      y: (Math.random() - 0.5) * 0.015,
    };
    scene.add(mesh);
    shards.push(mesh);
  }

  // Inner core that pulses with bass
  const coreGeo = new THREE.OctahedronGeometry(3, 1);
  const coreBaseVertices = coreGeo.attributes.position.array.slice();
  const coreMat = new THREE.MeshBasicMaterial({
    color: threeColors.accentC,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.userData.baseVertices = coreBaseVertices;
  scene.add(core);

  // Secondary inner crystals
  const innerCrystals = [];
  for (let i = 0; i < 8; i++) {
    const geo = new THREE.TetrahedronGeometry(1.5, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: threeColors.accentA,
      transparent: true,
      opacity: 0.5,
      wireframe: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const angle = (i / 8) * Math.PI * 2;
    mesh.position.set(Math.cos(angle) * 6, Math.sin(angle) * 6, 0);
    mesh.userData.angle = angle;
    mesh.userData.radius = 6;
    scene.add(mesh);
    innerCrystals.push(mesh);
  }

  // Ambient particles
  const pGeo = new THREE.BufferGeometry();
  const pCount = 600;
  const pPos = new Float32Array(pCount * 3);
  const pVel = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 120;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 120;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
    pVel[i * 3] = 0;
    pVel[i * 3 + 1] = 0;
    pVel[i * 3 + 2] = 0;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: threeColors.accentC,
    size: 0.5,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
  });
  const pMesh = new THREE.Points(pGeo, pMat);
  scene.add(pMesh);

  return { scene, camera, shards, core, innerCrystals, particles: pMesh, pVel, threeColors };
}

function drawCrystallineScene(timeStamp, palette) {
  initThreeJS();

  if (!renderer3d.sceneObjects || renderer3d.sceneObjects.type !== "crystalline") {
    disposeThreeScene();
    renderer3d.sceneObjects = buildCrystallineScene(palette);
    renderer3d.sceneObjects.type = "crystalline";
    renderer3d.activeScene = renderer3d.sceneObjects.scene;
    renderer3d.activeCamera = renderer3d.sceneObjects.camera;
  }

  const { shards, core, innerCrystals, particles, pVel, threeColors } = renderer3d.sceneObjects;
  const { bass, mid, high, energy, flux } = state.features;
  const time = timeStamp * 0.001;

  // Animate shards with vertex displacement
  shards.forEach((mesh, i) => {
    const baseVertices = mesh.userData.baseVertices;
    const positions = mesh.geometry.attributes.position.array;
    const layerIntensity = 1 + i * 0.3;

    // Rotate
    mesh.rotation.x += mesh.userData.rotationSpeed.x + energy * 0.005;
    mesh.rotation.y += mesh.userData.rotationSpeed.y + bass * 0.008;

    // Scale pulse
    const pulse = 1 + bass * 0.3 * layerIntensity + state.beatPulse * 0.2;
    mesh.scale.setScalar(pulse);
    mesh.material.opacity = 0.25 + high * 0.15 + flux * 0.1;

    // Vertex displacement based on frequency bands
    for (let v = 0; v < positions.length / 3; v++) {
      const idx = v * 3;
      const bx = baseVertices[idx];
      const by = baseVertices[idx + 1];
      const bz = baseVertices[idx + 2];

      const noise = Math.sin(time * 2 + v * 0.1 + i) * mid * 2;
      const explode = bass > 0.5 ? bass * 3 : 0;
      const dist = Math.sqrt(bx * bx + by * by + bz * bz);
      const dir = dist > 0 ? { x: bx / dist, y: by / dist, z: bz / dist } : { x: 0, y: 0, z: 0 };

      positions[idx] = bx + dir.x * (noise + explode);
      positions[idx + 1] = by + dir.y * (noise + explode);
      positions[idx + 2] = bz + dir.z * (noise + explode);
    }
    mesh.geometry.attributes.position.needsUpdate = true;

    // Color cycling with energy
    if (energy > 0.5) {
      const cycle = (time * 0.5 + i * 0.3) % 3;
      if (cycle < 1) mesh.material.color.set(threeColors.accentA);
      else if (cycle < 2) mesh.material.color.set(threeColors.accentB);
      else mesh.material.color.set(threeColors.accentC);
    }
  });

  // Core pulsing
  const coreBaseVertices = core.userData.baseVertices;
  const corePositions = core.geometry.attributes.position.array;
  const corePulse = 1 + bass * 0.8 + state.beatPulse * 0.5;
  core.scale.setScalar(corePulse);
  core.material.opacity = 0.5 + bass * 0.3 + state.beatPulse * 0.2;

  for (let v = 0; v < corePositions.length / 3; v++) {
    const idx = v * 3;
    const bx = coreBaseVertices[idx];
    const by = coreBaseVertices[idx + 1];
    const bz = coreBaseVertices[idx + 2];
    const spike = Math.sin(time * 4 + v * 0.5) * bass * 2;
    corePositions[idx] = bx + spike;
    corePositions[idx + 1] = by + spike;
    corePositions[idx + 2] = bz + spike;
  }
  core.geometry.attributes.position.needsUpdate = true;
  core.rotation.x -= 0.008 + energy * 0.015;
  core.rotation.y += 0.012 + bass * 0.02;

  // Inner crystals orbit and react
  innerCrystals.forEach((mesh, i) => {
    mesh.userData.angle += 0.01 + energy * 0.02;
    const radius = mesh.userData.radius * (1 + bass * 0.3);
    mesh.position.x = Math.cos(mesh.userData.angle) * radius;
    mesh.position.y = Math.sin(mesh.userData.angle) * radius;
    mesh.position.z = Math.sin(time + i) * 5 * energy;
    mesh.rotation.x += 0.02 + flux * 0.03;
    mesh.rotation.y += 0.015 + mid * 0.02;
    mesh.scale.setScalar(1 + high * 0.5);
    mesh.material.opacity = 0.3 + bass * 0.4;
  });

  // Particles orbit the crystal
  const pPos = particles.geometry.attributes.position.array;
  for (let i = 0; i < pPos.length / 3; i++) {
    const idx = i * 3;
    pVel[idx] += (Math.random() - 0.5) * flux * 0.1;
    pVel[idx + 1] += (Math.random() - 0.5) * flux * 0.1;
    pVel[idx + 2] += (Math.random() - 0.5) * flux * 0.1;

    pVel[idx] *= 0.95;
    pVel[idx + 1] *= 0.95;
    pVel[idx + 2] *= 0.95;

    pPos[idx] += pVel[idx];
    pPos[idx + 1] += pVel[idx + 1];
    pPos[idx + 2] += pVel[idx + 2];

    // Pull particles back to center
    const dist = Math.sqrt(pPos[idx] ** 2 + pPos[idx + 1] ** 2 + pPos[idx + 2] ** 2);
    if (dist > 60) {
      pPos[idx] *= 0.98;
      pPos[idx + 1] *= 0.98;
      pPos[idx + 2] *= 0.98;
    }
  }
  particles.geometry.attributes.position.needsUpdate = true;
  particles.rotation.y += 0.001 + energy * 0.002;

  // Camera orbits
  renderer3d.activeCamera.position.x = Math.sin(time * 0.4) * (30 + bass * 10);
  renderer3d.activeCamera.position.z = Math.cos(time * 0.4) * (30 + bass * 10);
  renderer3d.activeCamera.position.y = Math.sin(time * 0.2) * 10 * energy;
  renderer3d.activeCamera.lookAt(0, 0, 0);

  renderer3d.renderer.render(renderer3d.activeScene, renderer3d.activeCamera);
  ctx.drawImage(renderer3d.renderer.domElement, 0, 0, state.width, state.height);
}

function buildTerrainScene(palette) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(palette.bgDeep, 0.015);

  const camera = new THREE.PerspectiveCamera(60, state.width / state.height, 0.1, 1000);
  camera.position.set(0, 30, 50);
  camera.lookAt(0, 0, -20);

  const threeColors = paletteToThreeColors(palette);

  const segW = 80;
  const segH = 80;
  const geo = new THREE.PlaneGeometry(140, 140, segW, segH);
  const basePositions = geo.attributes.position.array.slice();

  const mat = new THREE.MeshBasicMaterial({
    color: threeColors.accentA,
    wireframe: true,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2.2;
  scene.add(mesh);

  // Second layer - bass waves
  const mat2 = new THREE.MeshBasicMaterial({
    color: threeColors.accentB,
    wireframe: true,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
  });
  const mesh2 = new THREE.Mesh(geo.clone(), mat2);
  mesh2.rotation.x = -Math.PI / 2.2;
  mesh2.position.y = -3;
  scene.add(mesh2);

  // Third layer - high freq detail
  const mat3 = new THREE.MeshBasicMaterial({
    color: threeColors.accentC,
    wireframe: true,
    transparent: true,
    opacity: 0.2,
  });
  const mesh3 = new THREE.Mesh(geo.clone(), mat3);
  mesh3.rotation.x = -Math.PI / 2.2;
  mesh3.position.y = -6;
  scene.add(mesh3);

  // Floating particles
  const pGeo = new THREE.BufferGeometry();
  const pCount = 400;
  const pPos = new Float32Array(pCount * 3);
  const pBaseY = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 120;
    pPos[i * 3 + 1] = Math.random() * 25 + 5;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
    pBaseY[i] = pPos[i * 3 + 1];
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: threeColors.accentC,
    size: 0.7,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
  });
  const pMesh = new THREE.Points(pGeo, pMat);
  scene.add(pMesh);

  return { scene, camera, mesh, mesh2, mesh3, particles: pMesh, basePositions, pBaseY, segW, segH, threeColors };
}

function drawTerrainScene(timeStamp, palette) {
  initThreeJS();

  if (!renderer3d.sceneObjects || renderer3d.sceneObjects.type !== "terrain") {
    disposeThreeScene();
    renderer3d.sceneObjects = buildTerrainScene(palette);
    renderer3d.sceneObjects.type = "terrain";
    renderer3d.activeScene = renderer3d.sceneObjects.scene;
    renderer3d.activeCamera = renderer3d.sceneObjects.camera;
  }

  const { mesh, mesh2, mesh3, particles, basePositions, pBaseY, segW, segH } = renderer3d.sceneObjects;
  const { bass, mid, high, energy, flux } = state.features;
  const time = timeStamp * 0.001;

  const positions = mesh.geometry.attributes.position.array;

  // Multi-band frequency response
  for (let i = 0; i <= segW; i++) {
    for (let j = 0; j <= segH; j++) {
      const idx = (i * (segH + 1) + j) * 3;
      const x = basePositions[idx];
      const y = basePositions[idx + 1];

      // Bass: big slow waves
      const bassWave = Math.sin(x * 0.06 + time * 1.5 + bass * 4) * (4 + bass * 12);

      // Mids: medium detail waves
      const midWave = Math.cos(y * 0.1 + time * 2.5 + mid * 3) * (2 + mid * 6);

      // Highs: fine noise detail
      const highWave = Math.sin((x + y) * 0.15 + time * 4 + high * 5) * (1 + high * 3);

      // Flux: chaotic ripples
      const fluxWave = Math.sin(x * 0.2 + time * 6) * Math.cos(y * 0.2 + time * 5) * flux * 5;

      // Beat: sharp spike
      const beatSpike = state.beatPulse * 6 * Math.exp(-((x * x + y * y) / 2000));

      positions[idx + 2] = bassWave + midWave + highWave + fluxWave + beatSpike;
    }
  }

  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.material.color.set(palette.accentA);
  mesh.material.opacity = 0.3 + high * 0.25 + flux * 0.15;

  // Layer 2 follows with delay and bass emphasis
  mesh2.geometry.attributes.position.array.set(positions);
  mesh2.geometry.attributes.position.needsUpdate = true;
  mesh2.material.color.set(palette.accentB);
  mesh2.material.opacity = 0.15 + bass * 0.2 + state.beatPulse * 0.15;
  mesh2.position.y = -3 - bass * 3;

  // Layer 3 - high frequency detail layer
  mesh3.geometry.attributes.position.array.set(positions);
  mesh3.geometry.attributes.position.needsUpdate = true;
  mesh3.material.color.set(palette.accentC);
  mesh3.material.opacity = 0.1 + high * 0.2;
  mesh3.position.y = -6 - mid * 2;

  // Particles bounce with terrain
  const pPos = particles.geometry.attributes.position.array;
  for (let i = 0; i < pBaseY.length; i++) {
    const idx = i * 3;
    pPos[idx + 1] = pBaseY[i] + Math.sin(time * 3 + i * 0.1) * energy * 5 + bass * 3;
    pPos[idx] += Math.sin(time + i * 0.05) * flux * 0.1;
    pPos[idx + 2] += Math.cos(time * 0.8 + i * 0.03) * flux * 0.1;
  }
  particles.geometry.attributes.position.needsUpdate = true;
  particles.rotation.y += 0.001 + mid * 0.003;

  // Camera flies over terrain
  const camRadius = 50 + bass * 15;
  renderer3d.activeCamera.position.x = Math.sin(time * 0.25) * camRadius;
  renderer3d.activeCamera.position.z = Math.cos(time * 0.25) * camRadius;
  renderer3d.activeCamera.position.y = 25 + Math.sin(time * 0.4) * 10 * energy + bass * 10;
  renderer3d.activeCamera.lookAt(0, 0, 0);

  renderer3d.renderer.render(renderer3d.activeScene, renderer3d.activeCamera);
  ctx.drawImage(renderer3d.renderer.domElement, 0, 0, state.width, state.height);
}

function buildTorusScene(palette) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(palette.bgDeep, 0.022);

  const camera = new THREE.PerspectiveCamera(75, state.width / state.height, 0.1, 1000);
  camera.position.z = 35;

  const threeColors = paletteToThreeColors(palette);

  // Main torus knot with high resolution
  const geo = new THREE.TorusKnotGeometry(8, 2.8, 150, 40, 2, 3);
  const basePositions = geo.attributes.position.array.slice();
  const mat = new THREE.MeshBasicMaterial({
    color: threeColors.accentA,
    wireframe: true,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
  });
  const knot = new THREE.Mesh(geo, mat);
  knot.userData.basePositions = basePositions;
  scene.add(knot);

  // Secondary knot - different parameters
  const geo2 = new THREE.TorusKnotGeometry(6, 2, 100, 30, 3, 2);
  const basePositions2 = geo2.attributes.position.array.slice();
  const mat2 = new THREE.MeshBasicMaterial({
    color: threeColors.accentB,
    wireframe: true,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
  });
  const knot2 = new THREE.Mesh(geo2, mat2);
  knot2.userData.basePositions = basePositions2;
  scene.add(knot2);

  // Inner solid glow
  const mat3 = new THREE.MeshBasicMaterial({
    color: threeColors.accentC,
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
  });
  const knot3 = new THREE.Mesh(geo.clone(), mat3);
  knot3.scale.setScalar(0.6);
  scene.add(knot3);

  // Warp speed particles
  const pGeo = new THREE.BufferGeometry();
  const pCount = 1000;
  const pPos = new Float32Array(pCount * 3);
  const pSpeed = new Float32Array(pCount);
  const pAngle = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pAngle[i] = Math.random() * Math.PI * 2;
    const radius = 15 + Math.random() * 30;
    pPos[i * 3] = Math.cos(pAngle[i]) * radius;
    pPos[i * 3 + 1] = Math.sin(pAngle[i]) * radius;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    pSpeed[i] = 0.2 + Math.random() * 0.8;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: threeColors.accentC,
    size: 0.6,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
  });
  const pMesh = new THREE.Points(pGeo, pMat);
  scene.add(pMesh);

  // Trail particles (lines from center)
  const tGeo = new THREE.BufferGeometry();
  const tCount = 100;
  const tPos = new Float32Array(tCount * 6);
  tGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  const tMat = new THREE.LineBasicMaterial({
    color: threeColors.accentA,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
  });
  const trails = new THREE.LineSegments(tGeo, tMat);
  scene.add(trails);

  return { scene, camera, knot, knot2, knot3, particles: pMesh, pSpeed, pAngle, trails, threeColors };
}

function drawTorusScene(timeStamp, palette) {
  initThreeJS();

  if (!renderer3d.sceneObjects || renderer3d.sceneObjects.type !== "torus") {
    disposeThreeScene();
    renderer3d.sceneObjects = buildTorusScene(palette);
    renderer3d.sceneObjects.type = "torus";
    renderer3d.activeScene = renderer3d.sceneObjects.scene;
    renderer3d.activeCamera = renderer3d.sceneObjects.camera;
  }

  const { knot, knot2, knot3, particles, pSpeed, pAngle, trails, threeColors } = renderer3d.sceneObjects;
  const { bass, mid, high, energy, flux } = state.features;
  const time = timeStamp * 0.001;

  // Main knot - vertex displacement
  const knotPositions = knot.geometry.attributes.position.array;
  const knotBase = knot.userData.basePositions;
  for (let i = 0; i < knotPositions.length / 3; i++) {
    const idx = i * 3;
    const bx = knotBase[idx];
    const by = knotBase[idx + 1];
    const bz = knotBase[idx + 2];

    const noise = Math.sin(time * 3 + i * 0.2) * mid * 3;
    const twist = Math.cos(time * 2 + i * 0.1) * flux * 2;
    const expand = bass > 0.5 ? bass * 4 : 0;

    knotPositions[idx] = bx + noise + bx * expand * 0.1;
    knotPositions[idx + 1] = by + twist + by * expand * 0.1;
    knotPositions[idx + 2] = bz + noise * 0.5 + bz * expand * 0.1;
  }
  knot.geometry.attributes.position.needsUpdate = true;

  knot.rotation.x += 0.005 + energy * 0.01;
  knot.rotation.y += 0.008 + bass * 0.015;
  knot.scale.setScalar(1 + bass * 0.25 + state.beatPulse * 0.15);
  knot.material.color.set(palette.accentA);
  knot.material.opacity = 0.3 + high * 0.3 + flux * 0.1;

  // Secondary knot
  const knot2Positions = knot2.geometry.attributes.position.array;
  const knot2Base = knot2.userData.basePositions;
  for (let i = 0; i < knot2Positions.length / 3; i++) {
    const idx = i * 3;
    knot2Positions[idx] = knot2Base[idx] + Math.sin(time * 4 + i * 0.3) * high * 2;
    knot2Positions[idx + 1] = knot2Base[idx + 1] + Math.cos(time * 3 + i * 0.2) * high * 2;
    knot2Positions[idx + 2] = knot2Base[idx + 2] + Math.sin(time * 2 + i * 0.1) * mid;
  }
  knot2.geometry.attributes.position.needsUpdate = true;

  knot2.rotation.x = knot.rotation.x * 1.2;
  knot2.rotation.y = knot.rotation.y * 0.8;
  knot2.scale.setScalar(1 + bass * 0.15 + flux * 0.1);
  knot2.material.color.set(palette.accentB);
  knot2.material.opacity = 0.2 + mid * 0.2;

  // Inner glow
  knot3.rotation.x = -knot.rotation.x * 0.5;
  knot3.rotation.y = -knot.rotation.y * 0.5;
  knot3.scale.setScalar(0.6 + bass * 0.2 + state.beatPulse * 0.1);
  knot3.material.color.set(palette.accentC);
  knot3.material.opacity = 0.05 + bass * 0.15 + state.beatPulse * 0.1;

  // Warp particles
  const pPos = particles.geometry.attributes.position.array;
  const warpSpeed = 1 + energy * 5 + bass * 3;

  for (let i = 0; i < pSpeed.length; i++) {
    const idx = i * 3;

    // Move particles along z (warp speed effect)
    pPos[idx + 2] += pSpeed[i] * warpSpeed;

    // Reset if too far
    if (pPos[idx + 2] > 50) {
      pPos[idx + 2] = -50;
      const radius = 15 + Math.random() * 25;
      pAngle[i] = Math.random() * Math.PI * 2;
      pPos[idx] = Math.cos(pAngle[i]) * radius;
      pPos[idx + 1] = Math.sin(pAngle[i]) * radius;
    }

    // Spiral in during high flux
    if (flux > 0.3) {
      const dist = Math.sqrt(pPos[idx] ** 2 + pPos[idx + 1] ** 2);
      if (dist > 5) {
        pPos[idx] *= 0.99;
        pPos[idx + 1] *= 0.99;
      }
    }
  }
  particles.geometry.attributes.position.needsUpdate = true;
  particles.rotation.z += 0.002 + flux * 0.005;
  particles.material.color.set(palette.accentC);
  particles.material.size = 0.6 + bass * 0.8;

  // Trail lines from center outward
  const tPos = trails.geometry.attributes.position.array;
  const trailCount = tPos.length / 6;
  for (let i = 0; i < trailCount; i++) {
    const idx = i * 6;
    const angle = time * 0.5 + (i / trailCount) * Math.PI * 2;
    const length = 10 + bass * 20 + state.beatPulse * 15;
    const wobble = Math.sin(time * 3 + i) * 3;

    tPos[idx] = 0;
    tPos[idx + 1] = 0;
    tPos[idx + 2] = 0;
    tPos[idx + 3] = Math.cos(angle) * length + wobble;
    tPos[idx + 4] = Math.sin(angle) * length + wobble;
    tPos[idx + 5] = Math.sin(time * 2 + i) * 5;
  }
  trails.geometry.attributes.position.needsUpdate = true;
  trails.material.color.set(palette.accentA);
  trails.material.opacity = 0.1 + bass * 0.3 + state.beatPulse * 0.2;

  // Camera movement
  renderer3d.activeCamera.position.z = 35 - energy * 10;
  renderer3d.activeCamera.position.x = Math.sin(time * 0.5) * 10 * energy;
  renderer3d.activeCamera.position.y = Math.cos(time * 0.3) * 8 * energy;
  renderer3d.activeCamera.lookAt(0, 0, 0);

  renderer3d.renderer.render(renderer3d.activeScene, renderer3d.activeCamera);
  ctx.drawImage(renderer3d.renderer.domElement, 0, 0, state.width, state.height);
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

const threeDScenes = new Set(["nebula", "crystalline", "terrain", "torus"]);

function drawActiveScene(timeStamp, deltaMs) {
  const palette = getPalette();
  const scene = ui.sceneSelect.value === "auto" ? state.autoScene : ui.sceneSelect.value;
  const is3D = threeDScenes.has(scene);

  // Dispose Three.js resources when switching away from 3D scenes
  if (!is3D && renderer3d.sceneObjects) {
    disposeThreeScene();
  }

  let useDefaultBandOverlay = true;

  if (is3D) {
    // 3D scenes render their own background via Three.js
    ctx.clearRect(0, 0, state.width, state.height);

    if (scene === "nebula") {
      drawNebulaScene(timeStamp, palette);
    } else if (scene === "crystalline") {
      drawCrystallineScene(timeStamp, palette);
    } else if (scene === "terrain") {
      drawTerrainScene(timeStamp, palette);
    } else if (scene === "torus") {
      drawTorusScene(timeStamp, palette);
    }
  } else {
    drawBackdrop(timeStamp, palette);

    if (scene === "pulse") {
      drawPulseTunnel(timeStamp, palette);
    } else if (scene === "particles") {
      drawParticleStorm(timeStamp, palette);
    } else if (scene === "ribbon") {
      drawWaveRibbon(timeStamp, palette);
    } else if (scene === "bloom") {
      drawOrbitalBloom(timeStamp, palette);
    } else if (scene === "bassforge") {
      drawBassForge(timeStamp, palette);
    } else if (scene === "mercury") {
      drawMercuryScene(timeStamp, palette);
      useDefaultBandOverlay = false;
    } else {
      drawSpectrumFlux(timeStamp, palette);
    }
  }

  if (useDefaultBandOverlay) {
    drawBandReactOverlay(timeStamp, palette);
  }
  drawTextBursts(deltaMs, palette);
  drawVignette(palette);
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

    const mode = ui.sourceMode.value;

    if (mode === "device") {
      await connectDeviceInput();
      await refreshAudioDevices();
    } else if (mode === "youtube") {
      const url = ui.youtubeUrl?.value?.trim();
      const canReuse = state.mediaElement && url && url === state.youtubeUrl;

      if (canReuse) {
        await state.mediaElement.play();
        updateFileTransportUi(true);
        setMessage("Resumed YouTube stream.", "success");
      } else {
        await connectYouTubeInput();
      }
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
  const mode = ui.sourceMode.value;
  if ((mode === "file" || mode === "youtube") && state.mediaElement) {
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
  ui.sceneSelect.value = Math.random() > 0.52 ? "auto" : scenePool[sceneIndex];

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
  if (ui.sceneSelect.value !== "auto") {
    ui.sceneSelect.value = forcedScene;
  }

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
    "1": "auto",
    "2": "pulse",
    "3": "particles",
    "4": "ribbon",
    "5": "bloom",
    "6": "bassforge",
    "7": "spectrum",
    "8": "mercury",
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

  ui.youtubeUrl?.addEventListener("input", () => {
    updateFileTransportUi(true);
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
