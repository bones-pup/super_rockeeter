// Realistic Procedural Web Audio Synthesizer (Brown-Noise Jet Roar, Seismic Explosions, Cockpit RWR)
class SoundManager {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.thrustNodes = null;
    this.brownBuffer = null;
    this.whiteBuffer = null;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this._createNoiseBuffers();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  _createNoiseBuffers() {
    const sr = this.ctx.sampleRate;
    const len = sr * 3;

    // White noise buffer
    this.whiteBuffer = this.ctx.createBuffer(1, len, sr);
    const wData = this.whiteBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2 - 1;
    }

    // Brown noise buffer (deep low-frequency rocket rumble)
    this.brownBuffer = this.ctx.createBuffer(1, len, sr);
    const bData = this.brownBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      bData[i] = lastOut * 3.5;
    }
  }

  // Realistic dual-layer rocket engine roar (sub-bass rumble + supersonic exhaust crackle)
  startThrust() {
    if (this.isMuted || !this.ctx || this.thrustNodes) return;
    if (!this.brownBuffer) this._createNoiseBuffers();

    try {
      const t = this.ctx.currentTime;

      // Layer 1: Deep rocket sub-rumble (brown noise -> lowpass 165Hz)
      const bassSrc = this.ctx.createBufferSource();
      bassSrc.buffer = this.brownBuffer;
      bassSrc.loop = true;

      const bassFilter = this.ctx.createBiquadFilter();
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(165, t);

      const bassGain = this.ctx.createGain();
      bassGain.gain.setValueAtTime(0.001, t);

      bassSrc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(this.ctx.destination);

      // Layer 2: Supersonic jet crackle (white noise -> bandpass 850Hz)
      const crackleSrc = this.ctx.createBufferSource();
      crackleSrc.buffer = this.whiteBuffer;
      crackleSrc.loop = true;

      const crackleFilter = this.ctx.createBiquadFilter();
      crackleFilter.type = 'bandpass';
      crackleFilter.frequency.setValueAtTime(850, t);
      crackleFilter.Q.setValueAtTime(0.7, t);

      const crackleGain = this.ctx.createGain();
      crackleGain.gain.setValueAtTime(0.001, t);

      crackleSrc.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(this.ctx.destination);

      bassSrc.start(t);
      crackleSrc.start(t);

      this.thrustNodes = { bassSrc, crackleSrc, bassGain, crackleGain, bassFilter, crackleFilter };
    } catch (e) {
      console.warn('Audio thrust error', e);
    }
  }

  setThrustThrottle(throttle) {
    if (this.isMuted || !this.ctx) return;
    if (throttle > 0.03 && !this.thrustNodes) {
      this.startThrust();
    }
    if (!this.thrustNodes) return;

    const t = this.ctx.currentTime;
    const th = Math.max(0.001, Math.min(1, throttle));
    this.thrustNodes.bassGain.gain.setTargetAtTime(0.38 * th, t, 0.05);
    this.thrustNodes.crackleGain.gain.setTargetAtTime(0.08 * th * th, t, 0.05);
    this.thrustNodes.bassFilter.frequency.setTargetAtTime(110 + 115 * th, t, 0.06);
  }

  stopThrust() {
    if (!this.thrustNodes || !this.ctx) return;
    const nodes = this.thrustNodes;
    this.thrustNodes = null;
    try {
      const t = this.ctx.currentTime;
      nodes.bassGain.gain.setTargetAtTime(0.0001, t, 0.05);
      nodes.crackleGain.gain.setTargetAtTime(0.0001, t, 0.04);
      setTimeout(() => {
        try {
          nodes.bassSrc.stop();
          nodes.crackleSrc.stop();
          nodes.bassSrc.disconnect();
          nodes.crackleSrc.disconnect();
        } catch (_) {}
      }, 220);
    } catch (_) {}
  }

  // Realistic multi-layered seismic detonation
  playExplosion() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.brownBuffer) this._createNoiseBuffers();

    const t = this.ctx.currentTime;

    // 1. Sub-bass shockwave thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 0.95);
    oscGain.gain.setValueAtTime(0.65, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 1.1);

    // 2. Heavy rolling brown-noise blast wave
    const blastSrc = this.ctx.createBufferSource();
    blastSrc.buffer = this.brownBuffer;
    const blastFilter = this.ctx.createBiquadFilter();
    blastFilter.type = 'lowpass';
    blastFilter.frequency.setValueAtTime(750, t);
    blastFilter.frequency.exponentialRampToValueAtTime(55, t + 1.8);
    const blastGain = this.ctx.createGain();
    blastGain.gain.setValueAtTime(0.65, t);
    blastGain.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
    blastSrc.connect(blastFilter);
    blastFilter.connect(blastGain);
    blastGain.connect(this.ctx.destination);
    blastSrc.start(t);
    blastSrc.stop(t + 2.1);

    // 3. High-frequency initial crack & debris scatter
    const crackSrc = this.ctx.createBufferSource();
    crackSrc.buffer = this.whiteBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1600, t);
    crackFilter.frequency.exponentialRampToValueAtTime(280, t + 0.45);
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.28, t);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.ctx.destination);
    crackSrc.start(t);
    crackSrc.stop(t + 0.55);
  }

  // Realistic SAM missile launch whoosh (filtered noise sweep, not arcade beep)
  playMissileLaunch() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.whiteBuffer) this._createNoiseBuffers();

    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(320, t + 0.55);
    filter.Q.setValueAtTime(1.4, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.65);
  }

  // Clean subtle military cockpit RWR lock ping
  playWarning() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playClick() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, t);
    osc.frequency.exponentialRampToValueAtTime(950, t + 0.035);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playSnap() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.06);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  playDelete() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.095);
  }

  playDetach() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.whiteBuffer) this._createNoiseBuffers();
    const t = this.ctx.currentTime;

    // Heavy metallic bolt shear
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.11);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);

    // Pneumatic release hiss
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, t);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.22, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.3);
  }

  // Massive Thermonuclear Detonation Rumble
  playNukeExplosion() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.brownBuffer) this._createNoiseBuffers();

    const t = this.ctx.currentTime;
    // Ultra-deep seismic shockwave drop
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(75, t);
    osc.frequency.exponentialRampToValueAtTime(16, t + 2.4);
    oscGain.gain.setValueAtTime(0.85, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 2.7);

    // Massive rolling nuclear blast roar
    const blastSrc = this.ctx.createBufferSource();
    blastSrc.buffer = this.brownBuffer;
    blastSrc.loop = true;
    const blastFilter = this.ctx.createBiquadFilter();
    blastFilter.type = 'lowpass';
    blastFilter.frequency.setValueAtTime(950, t);
    blastFilter.frequency.exponentialRampToValueAtTime(42, t + 3.4);
    const blastGain = this.ctx.createGain();
    blastGain.gain.setValueAtTime(0.85, t);
    blastGain.gain.exponentialRampToValueAtTime(0.001, t + 3.6);
    blastSrc.connect(blastFilter);
    blastFilter.connect(blastGain);
    blastGain.connect(this.ctx.destination);
    blastSrc.start(t);
    blastSrc.stop(t + 3.7);
  }

  // Crisp punchy AA Autocannon / Flak Gun thump
  playAAGun() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.whiteBuffer) this._createNoiseBuffers();

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.08);
    oGain.gain.setValueAtTime(0.22, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(oGain);
    oGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);

    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, t);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.16, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.08);
  }

  // Futuristic Electromagnetic Railgun Launch Discharge
  playRailgun() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.whiteBuffer) this._createNoiseBuffers();
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(1400, t + 0.14);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.42);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.48);

    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1800, t);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.22, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.38);
  }

  // Heavy Artillery / Silo Pneumatic Ejection Boom
  playArtilleryLaunch() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.brownBuffer) this._createNoiseBuffers();
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.32);
    gain.gain.setValueAtTime(0.48, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.38);

    const src = this.ctx.createBufferSource();
    src.buffer = this.brownBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + 0.45);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.4, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.52);
  }

  // Thermal Decoy Flare Dispenser rapid pop-pop-pop!
  playFlare() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    if (!this.whiteBuffer) this._createNoiseBuffers();

    for (let i = 0; i < 3; i++) {
      const t = this.ctx.currentTime + i * 0.055;
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 - i * 250, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.09);
    }
  }

  playVictory() {
    if (this.isMuted || !this.ctx) return;
    this.init();
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = this.ctx.currentTime + idx * 0.15;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.18, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.65);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.7);
    });
  }
}

export const sound = new SoundManager();
