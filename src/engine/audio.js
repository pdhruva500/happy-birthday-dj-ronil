// DJ RONIL Real-Audio Playback + Live FFT Beat-Sync Engine + Celebration SFX
// Replaces synthesized background music with DJ Ronil's actual YouTube mashups!

export const DJ_TRACKS = [
  {
    id: 't1',
    title: 'Shape of You × Tauba Tauba',
    artist: 'DJ Ronil',
    file: './audio/01_shape_of_you_x_tauba_tauba.mp3',
  },
  {
    id: 't2',
    title: 'Sadi Galli × Kaala Chashma',
    artist: 'DJ Ronil',
    file: './audio/02_sadi_galli_x_kaala_chashma.mp3',
  },
  {
    id: 't3',
    title: 'Show Me The Thumka × What Jhumka',
    artist: 'DJ Ronil',
    file: './audio/03_show_me_the_thumka_x_what_jhumka.mp3',
  },
  {
    id: 't4',
    title: 'Rang Barse × Balam Pichkari',
    artist: 'DJ Ronil',
    file: './audio/04_rang_barse_x_balam_pichkari.mp3',
  },
  {
    id: 't5',
    title: 'Dum Maro Dum × Laila O Laila',
    artist: 'DJ Ronil',
    file: './audio/05_dum_maro_dum_x_laila_o_laila.mp3',
  },
];

export class BirthdayAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.analyser = null;
    this.freqData = null;
    this.noiseBuffer = null;

    this.audioEl = null;
    this.sourceNode = null;
    this.trackIndex = 0;
    this.enabled = false;
    this.muted = false;
    this.isPlaying = false;
    this.onTrackChange = null;

    // Smoothed live beat metrics for 60fps 3D reactivity
    this.smoothLow = 0;
    this.smoothMid = 0;
    this.smoothHi = 0;
    this.bands = new Float32Array(8);
    this.scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
  }

  init(startUnmuted = true) {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = startUnmuted ? 0.92 : 0.0;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.88;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.72;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.76;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      // HTML5 Audio element playing DJ Ronil's real MP3 mixes
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.preload = 'auto';
      this.audioEl.src = DJ_TRACKS[this.trackIndex].file;
      this.audioEl.addEventListener('ended', () => {
        this.nextTrack();
      });

      this.sourceNode = this.ctx.createMediaElementSource(this.audioEl);
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.musicGain);
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);

      // White noise buffer for crisp firework crackles, candle swoosh, etc.
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const ch = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.enabled = true;
    this.muted = !startUnmuted;
    this.master.gain.setTargetAtTime(this.muted ? 0.0 : 0.92, this.ctx.currentTime, 0.08);

    if (startUnmuted) {
      this._playCurrentAudio();
    }
    if (this.onTrackChange) this.onTrackChange(this.getCurrentTrack(), this.trackIndex);
  }

  _playCurrentAudio() {
    if (!this.audioEl) return;
    const p = this.audioEl.play();
    this.isPlaying = true;
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        this.isPlaying = false;
      });
    }
  }

  getCurrentTrack() {
    return DJ_TRACKS[this.trackIndex];
  }

  selectTrack(idx) {
    this.trackIndex = ((idx % DJ_TRACKS.length) + DJ_TRACKS.length) % DJ_TRACKS.length;
    if (!this.ctx) {
      this.init(true);
      return this.getCurrentTrack();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.muted) this.setMuted(false);

    this.audioEl.src = DJ_TRACKS[this.trackIndex].file;
    this.audioEl.currentTime = 0;
    this._playCurrentAudio();
    if (this.onTrackChange) this.onTrackChange(this.getCurrentTrack(), this.trackIndex);
    return this.getCurrentTrack();
  }

  nextTrack() {
    return this.selectTrack(this.trackIndex + 1);
  }

  prevTrack() {
    return this.selectTrack(this.trackIndex - 1);
  }

  setMuted(mute) {
    this.muted = mute;
    if (!this.ctx && !mute) {
      this.init(true);
      return;
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !mute) this.ctx.resume();
      this.master.gain.setTargetAtTime(mute ? 0.0 : 0.92, this.ctx.currentTime, 0.08);
      if (this.audioEl) {
        if (mute) {
          this.audioEl.pause();
          this.isPlaying = false;
        } else {
          this._playCurrentAudio();
        }
      }
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return !this.muted;
  }

  setRealm() {
    // Real DJ Ronil mixes flow continuously across realms without interrupting the groove!
  }

  // Real-time FFT Beat Extraction directly from DJ Ronil's actual bass/mids/highs!
  getLevels() {
    if (this.analyser && this.freqData && !this.muted && this.isPlaying) {
      this.analyser.getByteFrequencyData(this.freqData);

      // Bass / kick punch (bins 1..7 ~ 80..600 Hz)
      let lowSum = 0;
      for (let i = 1; i <= 7; i++) lowSum += this.freqData[i];
      const rawLow = Math.min(1, Math.pow(lowSum / (7 * 255), 1.35) * 1.45);

      // Mids / vocals / synths (bins 8..32)
      let midSum = 0;
      for (let i = 8; i <= 32; i++) midSum += this.freqData[i];
      const rawMid = Math.min(1, (midSum / (25 * 255)) * 1.35);

      // Highs / hi-hats / percussion (bins 33..80)
      let hiSum = 0;
      for (let i = 33; i <= 80; i++) hiSum += this.freqData[i];
      const rawHi = Math.min(1, (hiSum / (48 * 255)) * 1.5);

      // 8-band visualizer bars for DJ Deck HUD
      const ranges = [[1, 3], [3, 6], [6, 10], [10, 16], [16, 24], [24, 38], [38, 56], [56, 84]];
      for (let b = 0; b < 8; b++) {
        const [s, e] = ranges[b];
        let acc = 0;
        for (let k = s; k < e; k++) acc += this.freqData[k];
        this.bands[b] = Math.min(1, acc / ((e - s) * 230));
      }

      this.smoothLow += (rawLow - this.smoothLow) * 0.35;
      this.smoothMid += (rawMid - this.smoothMid) * 0.25;
      this.smoothHi += (rawHi - this.smoothHi) * 0.3;

      return {
        beat: this.smoothLow,
        low: this.smoothLow,
        mid: this.smoothMid,
        hi: this.smoothHi,
        bands: this.bands,
      };
    }

    // Gentle idle breathing when muted/paused
    const t = performance.now() * 0.001;
    const idle = 0.14 + 0.1 * Math.sin(t * 2.4);
    for (let b = 0; b < 8; b++) {
      this.bands[b] = 0.1 + 0.06 * Math.sin(t * 2.5 + b * 0.7);
    }
    return { beat: idle, low: idle, mid: idle, hi: idle, bands: this.bands };
  }

  _tone({
    freq = 440,
    endFreq = null,
    type = 'sine',
    start = 0,
    dur = 0.3,
    gain = 0.1,
    lpf = 4000,
    attack = 0.01,
  }) {
    if (!this.ctx) return;
    const t0 = start || this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(lpf, t0);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);

    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  _noise({ start = 0, dur = 0.2, gain = 0.1, hpf = 200, lpf = 6000 }) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t0 = start || this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hi = this.ctx.createBiquadFilter();
    hi.type = 'highpass';
    hi.frequency.setValueAtTime(hpf, t0);

    const lo = this.ctx.createBiquadFilter();
    lo.type = 'lowpass';
    lo.frequency.setValueAtTime(lpf, t0);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(hi);
    hi.connect(lo);
    lo.connect(g);
    g.connect(this.sfxGain);

    src.start(t0, Math.random() * 0.5, dur + 0.02);
  }

  // =========================================================================
  // INTERACTIVE CELEBRATION SFX SUITE
  // =========================================================================
  playFireworkLaunch() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._noise({ start: t, dur: 0.38, gain: 0.07, hpf: 1800, lpf: 5400 });
    this._tone({ freq: 520, endFreq: 1380, type: 'sine', start: t, dur: 0.34, gain: 0.03, lpf: 2600 });
  }

  playFireworkBurst(scale = 1.0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 130 * scale, endFreq: 34, type: 'sine', start: t, dur: 0.32, gain: 0.24, lpf: 320, attack: 0.004 });
    this._noise({ start: t, dur: 0.65, gain: 0.14, hpf: 380, lpf: 4200 });
  }

  playCandleBlow() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._noise({ start: t, dur: 0.6, gain: 0.22, hpf: 420, lpf: 1850 });
    [587.33, 739.99, 880.0, 1108.73, 1318.51].forEach((f, i) => {
      this._tone({ freq: f, type: 'triangle', start: t + 0.18 + i * 0.06, dur: 1.2, gain: 0.08, lpf: 4200, attack: 0.015 });
    });
  }

  playStarCollect(collectedCount) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const base = this.scale[Math.min(collectedCount - 1, this.scale.length - 1)];
    this._tone({ freq: base, type: 'triangle', start: t, dur: 0.65, gain: 0.14, lpf: 4000, attack: 0.005 });
    this._tone({ freq: base * 1.5, type: 'sine', start: t + 0.07, dur: 0.8, gain: 0.11, lpf: 5000, attack: 0.005 });
    if (collectedCount >= 7) {
      [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
        this._tone({ freq: f, type: 'triangle', start: t + 0.22 + i * 0.065, dur: 1.8, gain: 0.1, lpf: 5500, attack: 0.01 });
      });
    }
  }

  playPhotoOpen() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 587.33, type: 'sine', start: t, dur: 0.18, gain: 0.07, attack: 0.004 });
    this._tone({ freq: 880.0, type: 'triangle', start: t + 0.05, dur: 0.28, gain: 0.06, attack: 0.004 });
  }

  playHoverTick() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 1174.66, type: 'sine', start: t, dur: 0.05, gain: 0.022, attack: 0.002 });
  }

  playBoatHorn(deep = false) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const f1 = deep ? 110.0 : 185.0;
    const f2 = deep ? 138.59 : 233.08;
    [f1, f2].forEach((f) => {
      this._tone({ freq: f, endFreq: f * 0.985, type: 'sawtooth', start: t, dur: deep ? 1.3 : 0.9, gain: 0.085, lpf: deep ? 460 : 720, attack: 0.07 });
    });
  }

  playGolfPutt() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this._tone({ freq: 920, endFreq: 310, type: 'triangle', start: t, dur: 0.05, gain: 0.12, attack: 0.002 });
    this._tone({ freq: 440, endFreq: 260, type: 'sine', start: t + 0.72, dur: 0.08, gain: 0.1, attack: 0.002 });
    this._tone({ freq: 880, type: 'triangle', start: t + 0.88, dur: 0.4, gain: 0.09, attack: 0.005 });
  }

  playLaptopShip() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      this._noise({ start: t + i * 0.055, dur: 0.025, gain: 0.075, hpf: 2400, lpf: 7500 });
    }
    [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      this._tone({ freq: f, type: 'triangle', start: t + 0.36 + i * 0.045, dur: 0.55, gain: 0.075, attack: 0.004 });
    });
  }

  playLanternRelease() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.scale.forEach((f, i) => {
      this._tone({ freq: f, type: 'triangle', start: t + i * 0.06, dur: 0.7, gain: 0.06, lpf: 3600, attack: 0.01 });
    });
  }
}
