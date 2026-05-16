// Shared audio-reactive helper for demos.
// Mirrors PulseFrame's feature shape so demos feel consistent:
//   features: { bass, mid, high, energy, flux }
//   beatPulse (decays per frame)
//   bpm (smoothed estimate)
//   sectionEnv (slow phrase-level envelope)
//   visualFeatures (smoothed copy for shader uniforms — optional)

export class AudioReactor {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.prevFreq = null;
    this.features = { bass: 0, mid: 0, high: 0, energy: 0, flux: 0 };
    this.beatPulse = 0;
    this.bpm = 0;
    this.lastBeatAt = 0;
    this.energyHistory = [];
    this.beatIntervals = [];
    this.lastFrameAt = performance.now();
    this.sectionEnv = 0;
    this.running = false;
  }

  async startMic() {
    if (this.running) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    const source = this.ctx.createMediaStreamSource(stream);
    this._connectAnalyser(source);
    this.running = true;
  }

  async startFile(file) {
    if (this.running) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.src = URL.createObjectURL(file);
    await audio.play();
    const source = this.ctx.createMediaElementSource(audio);
    source.connect(this.ctx.destination);
    this._connectAnalyser(source);
    this.running = true;
    this.mediaElement = audio;
  }

  _connectAnalyser(source) {
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.78;
    source.connect(this.analyser);
    const N = this.analyser.frequencyBinCount;
    this.freqData = new Uint8Array(N);
    this.prevFreq = new Uint8Array(N);
  }

  update() {
    if (!this.analyser) return;
    this.analyser.getByteFrequencyData(this.freqData);

    const N = this.freqData.length;
    const bassEnd = Math.floor(N * 0.08);
    const midEnd = Math.floor(N * 0.25);
    const highEnd = Math.floor(N * 0.6);

    let bSum = 0, mSum = 0, hSum = 0, flux = 0;
    for (let i = 0; i < N; i += 1) {
      const v = this.freqData[i];
      if (i < bassEnd) bSum += v;
      else if (i < midEnd) mSum += v;
      else if (i < highEnd) hSum += v;
      const delta = v - this.prevFreq[i];
      if (delta > 0) flux += delta;
      this.prevFreq[i] = v;
    }

    const bass = Math.min(1, (bSum / bassEnd) / 200 * 1.8);
    const mid = Math.min(1, (mSum / (midEnd - bassEnd)) / 200 * 1.5);
    const high = Math.min(1, (hSum / (highEnd - midEnd)) / 200 * 1.2);
    flux = Math.min(1, flux / 2000);
    const energy = bass * 0.6 + mid * 0.3 + high * 0.1;

    this.features = { bass, mid, high, energy, flux };

    // beat detection
    this.energyHistory.push(energy);
    if (this.energyHistory.length > 60) this.energyHistory.shift();
    const baseline = this.energyHistory.reduce((s, v) => s + v, 0) / this.energyHistory.length;

    const now = performance.now();
    const dt = now - this.lastFrameAt;
    this.lastFrameAt = now;

    if (energy > baseline * 1.3 && flux > 0.04 && now - this.lastBeatAt > 220) {
      this.beatPulse = 1.0;
      if (this.lastBeatAt > 0) {
        const interval = now - this.lastBeatAt;
        if (interval > 250 && interval < 1200) {
          this.beatIntervals.push(interval);
          if (this.beatIntervals.length > 24) this.beatIntervals.shift();
          if (this.beatIntervals.length > 4) {
            const avg = this.beatIntervals.reduce((s, v) => s + v, 0) / this.beatIntervals.length;
            let cand = 60000 / avg;
            while (cand < 70) cand *= 2;
            while (cand > 180) cand /= 2;
            this.bpm = this.bpm ? this.bpm * 0.92 + cand * 0.08 : cand;
          }
        }
      }
      this.lastBeatAt = now;
    }
    this.beatPulse = Math.max(0, this.beatPulse - dt * 0.003);

    // section envelope — slow follower
    const target = energy;
    const rate = target > this.sectionEnv ? 0.020 : 0.0055;
    this.sectionEnv += (target - this.sectionEnv) * rate;
  }
}

export const palettes = {
  solar:    { bgDeep: '#09060f', bgMid: '#2a0f2a', a: '#ff7b00', b: '#ffd05d', c: '#66fff5' },
  cyan:     { bgDeep: '#041017', bgMid: '#0f2747', a: '#08f7fe', b: '#19f9d8', c: '#fdff8f' },
  acid:     { bgDeep: '#07090f', bgMid: '#1f153d', a: '#d9ff00', b: '#58ff7f', c: '#ff8df7' },
  aurora:   { bgDeep: '#020812', bgMid: '#10324a', a: '#6ff7ff', b: '#a8ffd3', c: '#f4fbff' },
  obsidian: { bgDeep: '#040302', bgMid: '#1f1710', a: '#f5b14a', b: '#ffe4bd', c: '#9df3ff' },
};

// Standard UI: mic button + file picker + palette select + status line.
// Returns the audio reactor (caller must instantiate and pass in).
export function mountControls(reactor, options = {}) {
  const overlay = document.createElement('div');
  overlay.id = 'demo-controls';
  overlay.innerHTML = `
    <style>
      #demo-controls {
        position: fixed; top: 1rem; left: 1rem; z-index: 10;
        font-family: system-ui, -apple-system, sans-serif;
        color: #fff; background: rgba(0,0,0,0.55); backdrop-filter: blur(8px);
        padding: 0.8rem 1rem; border-radius: 0.6rem; border: 1px solid rgba(255,255,255,0.18);
        display: flex; flex-direction: column; gap: 0.5rem; min-width: 240px;
        font-size: 12px;
      }
      #demo-controls button, #demo-controls select, #demo-controls input[type=file]::file-selector-button {
        font-family: inherit; font-size: 12px;
        background: rgba(255,255,255,0.10); color: #fff;
        border: 1px solid rgba(255,255,255,0.22); border-radius: 0.35rem;
        padding: 0.35rem 0.7rem; cursor: pointer;
      }
      #demo-controls button:hover { background: rgba(255,255,255,0.18); }
      #demo-controls input[type=file] { color: #aaa; font-size: 11px; }
      #demo-controls .row { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
      #demo-controls .label { opacity: 0.7; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
      #demo-controls .status { font-size: 11px; opacity: 0.8; }
      #demo-controls .title { font-weight: 700; font-size: 13px; letter-spacing: 0.02em; }
    </style>
    <div class="title">${options.title || 'Demo'}</div>
    <div class="row">
      <button id="btn-mic">Mic input</button>
      <input id="btn-file" type="file" accept="audio/*" />
    </div>
    <div class="row">
      <span class="label">Palette</span>
      <select id="palette-select">
        ${Object.keys(palettes).map((k) => `<option value="${k}">${k}</option>`).join('')}
      </select>
    </div>
    <div class="status" id="status">Click mic or pick a file</div>
  `;
  document.body.appendChild(overlay);

  let palette = palettes[options.defaultPalette || 'aurora'];

  overlay.querySelector('#btn-mic').addEventListener('click', async () => {
    try {
      await reactor.startMic();
      overlay.querySelector('#status').textContent = 'Live mic — make some noise';
    } catch (err) {
      overlay.querySelector('#status').textContent = 'Mic error: ' + err.message;
    }
  });

  overlay.querySelector('#btn-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await reactor.startFile(file);
      overlay.querySelector('#status').textContent = `Playing: ${file.name}`;
    } catch (err) {
      overlay.querySelector('#status').textContent = 'File error: ' + err.message;
    }
  });

  overlay.querySelector('#palette-select').addEventListener('change', (e) => {
    palette = palettes[e.target.value];
  });

  return {
    getPalette: () => palette,
    setStatus: (msg) => { overlay.querySelector('#status').textContent = msg; },
  };
}
