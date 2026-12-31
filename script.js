/* ==========================================================================
   PROJECT 2027 — THE FINAL TRANSMISSION
   Modular Vanilla JS Engine
   - Zero dependencies · Zero data collection · 60fps Canvas · Web Audio Synth
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     CONFIGURATION
     Edit `senderName` to customize your signature, or share with `?from=Name`
     ------------------------------------------------------------------------ */
  const CONFIG = {
    senderName: 'ANKIT',
    timings: {
      // Scene 2: The Mystery (ms per phrase)
      mysteryRead: 3600,
      mysteryGap: 520,
      // Scene 3: Countdown (ms per beat)
      countdownBeat: 1050,
      countdownSilence: 520,
      // Scene 4: Heartfelt Message (ms per paragraph)
      letterDurations: [3400, 4800, 4600, 6200, 4600, 3200, 4200],
      letterGap: 480,
      // Auto-advance from Scene 3 to Scene 4 after savoring the fireworks
      revealHold: 8200
    }
  };

  /* ------------------------------------------------------------------------
     DOM CACHE
     ------------------------------------------------------------------------ */
  const dom = {
    body: document.body,
    bgCanvas: document.getElementById('bg-canvas'),
    fxCanvas: document.getElementById('fx-canvas'),
    flash: document.getElementById('flash-layer'),
    glitchOverlay: document.getElementById('glitch-overlay'),
    toast: document.getElementById('toast'),

    btnAudio: document.getElementById('btn-audio'),
    btnFullscreen: document.getElementById('btn-fullscreen'),

    scenes: {
      1: document.getElementById('scene-1'),
      2: document.getElementById('scene-2'),
      3: document.getElementById('scene-3'),
      4: document.getElementById('scene-4'),
      5: document.getElementById('scene-5')
    },

    // Scene 1
    introItems: Array.from(document.querySelectorAll('[data-intro]')),
    telemetryTitle: document.querySelector('.telemetry-title'),
    btnEnter: document.getElementById('btn-enter'),

    // Scene 2
    mysteryLines: Array.from(document.querySelectorAll('[data-mystery]')),
    mysteryBar: document.getElementById('mystery-bar'),
    mysteryHint: document.getElementById('mystery-hint'),

    // Scene 3
    countdownWrap: document.getElementById('countdown-wrap'),
    countdownNumber: document.getElementById('countdown-number'),
    countdownRing: document.getElementById('cd-ring'),
    yearReveal: document.getElementById('year-reveal'),
    yearHero: document.querySelector('.year-hero'),
    btnToMessage: document.getElementById('btn-to-message'),

    // Scene 4
    letterLines: Array.from(document.querySelectorAll('[data-letter]')),
    letterDots: Array.from(document.querySelectorAll('[data-ldot]')),
    btnLetterPause: document.getElementById('btn-letter-pause'),
    btnLetterNext: document.getElementById('btn-letter-next'),
    letterNextLabel: document.getElementById('letter-next-label'),

    // Scene 5
    senderName: document.getElementById('sender-name'),
    btnReplay: document.getElementById('btn-replay'),
    btnVoiceFallback: document.getElementById('btn-voice-fallback'),
    finalWishAudio: document.getElementById('final-wish-audio')
  };

  /* ------------------------------------------------------------------------
     UTILITIES
     ------------------------------------------------------------------------ */
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    scene: 1,
    reducedMotion: Boolean(prefersReducedMotion),
    audioEnabled: false,
    userMuted: false,
    hasInteracted: false,
    voicePlayed: false,
    voiceAttempting: false,
    voiceUnavailable: false,
    voiceUnlocking: false,
    timers: [],
    toastTimer: null,
    glitchTimer: null,
    // Scene 2
    mysteryIndex: -1,
    mysteryBusy: false,
    // Scene 3
    fireworkTimer: null,
    revealDone: false,
    // Scene 4
    letterIndex: -1,
    letterPaused: false,
    letterBusy: false,
    letterAdvanceTimer: null
  };

  function schedule(fn, delay) {
    const id = window.setTimeout(() => {
      state.timers = state.timers.filter((t) => t !== id);
      fn();
    }, delay);
    state.timers.push(id);
    return id;
  }

  function clearScheduled() {
    state.timers.forEach((id) => window.clearTimeout(id));
    state.timers = [];
    window.clearTimeout(state.letterAdvanceTimer);
    state.letterAdvanceTimer = null;
  }

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add('is-visible');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, 2400);
  }

  function resolveSenderName() {
    try {
      const params = new URLSearchParams(window.location.search);
      const from = (params.get('from') || '').trim();
      if (from.length > 0 && from.length <= 40) {
        return from;
      }
    } catch {
      // Ignore malformed query strings
    }
    return CONFIG.senderName;
  }

  /* ------------------------------------------------------------------------
     ORIGINAL CINEMATIC AUDIO ENGINE (Web Audio API)
     100% synthesized ambient score + futuristic SFX — no external files!
     ------------------------------------------------------------------------ */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.reverb = null;
      this.ambientGain = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
      this.initialized = false;
      this.enabled = false;
      this.ducked = false;
      this.normalGain = 0.82;
      this.duckGain = 0.12;
      this.droneOscs = [];
      this.chordTimer = null;
      this.chordStep = 0;
    }

    init() {
      if (this.initialized) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;

        // Gentle mastering compressor to keep peaks warm and silky
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.02;
        compressor.release.value = 0.25;

        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = 0.42;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.52;

        // Synthesized velvet reverb impulse response
        this.reverb = this.ctx.createConvolver();
        this.reverb.buffer = this.createImpulseResponse(3.4, 2.4);

        const reverbSend = this.ctx.createGain();
        reverbSend.gain.value = 0.48;

        this.ambientGain.connect(this.master);
        this.ambientGain.connect(reverbSend);
        this.sfxGain.connect(this.master);
        this.sfxGain.connect(reverbSend);
        reverbSend.connect(this.reverb);
        this.reverb.connect(this.master);

        this.master.connect(compressor);
        compressor.connect(this.ctx.destination);

        this.noiseBuffer = this.createNoiseBuffer(1.5);
        this.startAmbientPad();
        this.initialized = true;
        return true;
      } catch {
        return false;
      }
    }

    createImpulseResponse(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch += 1) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      return impulse;
    }

    createNoiseBuffer(seconds) {
      const length = Math.floor(this.ctx.sampleRate * seconds);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    startAmbientPad() {
      // Warm cinematic low drone (D2 + A2 + subtle detuned shimmer)
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.7;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 150;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      filter.connect(this.ambientGain);

      const droneSpecs = [
        { freq: 73.42, type: 'sine', gain: 0.24 },      // D2
        { freq: 110.0, type: 'triangle', gain: 0.1 },   // A2
        { freq: 146.83, type: 'sine', gain: 0.09 },     // D3
        { freq: 147.2, type: 'sine', gain: 0.06 }       // gentle detune
      ];

      droneSpecs.forEach((spec) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = spec.type;
        osc.frequency.value = spec.freq;
        g.gain.value = spec.gain;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        this.droneOscs.push({ osc, g });
      });

      this.scheduleNextChord();
    }

    scheduleNextChord() {
      window.clearTimeout(this.chordTimer);
      // Poetic emotional progression: Dmaj9 -> Bm9 -> Gmaj7 -> Asus4
      const chords = [
        [293.66, 369.99, 440.0, 554.37],
        [246.94, 293.66, 369.99, 440.0],
        [196.0, 293.66, 369.99, 493.88],
        [220.0, 293.66, 329.63, 440.0]
      ];
      const freqs = chords[this.chordStep % chords.length];
      this.chordStep += 1;

      if (this.enabled && this.ctx && this.ctx.state === 'running') {
        this.playPadChord(freqs, 6.2, 0.055);
      }

      this.chordTimer = window.setTimeout(() => this.scheduleNextChord(), 5800);
    }

    playPadChord(freqs, duration, peakGain) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(1150, now + duration * 0.45);
      filter.frequency.exponentialRampToValueAtTime(420, now + duration);
      filter.connect(this.ambientGain);

      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(peakGain / (idx === 0 ? 1 : 1.35), now + 1.8);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + duration + 0.1);
      });
    }

    enable() {
      if (!this.init()) return false;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.enabled = true;
      const now = this.ctx.currentTime;
      const target = this.ducked ? this.duckGain : this.normalGain;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
      this.master.gain.exponentialRampToValueAtTime(target, now + 0.75);
      return true;
    }

    disable() {
      this.enabled = false;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
      this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    }

    duck() {
      this.ducked = true;
      if (!this.initialized || !this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
      this.master.gain.linearRampToValueAtTime(this.duckGain, now + 0.28);
    }

    restore() {
      this.ducked = false;
      if (!this.initialized || !this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
      this.master.gain.linearRampToValueAtTime(this.normalGain, now + 0.85);
    }

    playTransmissionPing() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [880, 1318.51];
      notes.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.11);
        g.gain.setValueAtTime(0.0001, now + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.09, now + i * 0.11 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.9);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.95);
      });
    }

    playSoftGlitch() {
      if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.18);
      filter.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.24);
    }

    playChime(freq = 587.33, volume = 0.075, duration = 2.6) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      [1, 2].forEach((mult, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq * mult;
        const amp = i === 0 ? volume : volume * 0.22;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(amp, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration / (i + 1));
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + duration + 0.05);
      });
    }

    playCountdownPulse(step) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Deep heartbeat sub-pulse
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(98 - step * 8, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.45);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.32, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.55);

      // Rising metallic tick
      const tickFreqs = { 3: 587.33, 2: 659.25, 1: 783.99 };
      this.playChime(tickFreqs[step] || 587.33, 0.085, 1.3);
    }

    playRevealBoom() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Warm sub impact
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 1.45);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.exponentialRampToValueAtTime(0.45, now + 0.03);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      sub.connect(subGain);
      subGain.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + 1.9);

      // Golden air shimmer burst
      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2200, now);
        lp.frequency.exponentialRampToValueAtTime(280, now + 1.3);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.linearRampToValueAtTime(0.14, now + 0.04);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
        noise.connect(lp);
        lp.connect(ng);
        ng.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 1.5);
      }

      // Euphoric Dmaj9 cinematic fanfare swell
      this.playPadChord([146.83, 220.0, 293.66, 369.99, 440.0, 554.37, 659.25], 5.6, 0.14);
      schedule(() => this.playChime(1174.66, 0.06, 3.0), 180);
      schedule(() => this.playChime(1479.98, 0.048, 3.2), 420);
    }

    playFireworkPop() {
      if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420 + Math.random() * 260, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + 0.55);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.05, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.65);
    }
  }

  /* ------------------------------------------------------------------------
     DUAL-CANVAS PARTICLE & CINEMATIC FIREWORKS ENGINE
     ------------------------------------------------------------------------ */
  class ParticleStage {
    constructor(bgCanvas, fxCanvas) {
      this.bgCanvas = bgCanvas;
      this.fxCanvas = fxCanvas;
      this.bgCtx = bgCanvas.getContext('2d', { alpha: true });
      this.fxCtx = fxCanvas.getContext('2d', { alpha: true });
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = 1;
      this.mode = 'dust'; // 'dust' | 'mystery' | 'reveal' | 'letter' | 'signature'
      this.dust = [];
      this.sparks = [];
      this.rockets = [];
      this.rings = [];
      this.pointerX = 0;
      this.pointerY = 0;
      this.rafId = null;
      this.lastTime = performance.now();

      this.resize();
      this.seedDust();
      this.loop = this.loop.bind(this);
      this.rafId = window.requestAnimationFrame(this.loop);
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      [this.bgCanvas, this.fxCanvas].forEach((canvas) => {
        canvas.width = Math.floor(this.width * this.dpr);
        canvas.height = Math.floor(this.height * this.dpr);
        canvas.style.width = `${this.width}px`;
        canvas.style.height = `${this.height}px`;
      });

      this.bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (this.dust.length > 0) {
        this.seedDust();
      }
    }

    seedDust() {
      const isCompact = this.width < 640;
      const count = state.reducedMotion ? (isCompact ? 26 : 42) : (isCompact ? 54 : 108);
      this.dust = [];
      for (let i = 0; i < count; i += 1) {
        const depth = Math.random() * 0.85 + 0.15;
        this.dust.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: (Math.random() * 1.9 + 0.45) * depth,
          vx: (Math.random() - 0.5) * 0.14 * depth,
          vy: -(Math.random() * 0.24 + 0.06) * depth,
          depth,
          alpha: Math.random() * 0.5 + 0.18,
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: Math.random() * 0.02 + 0.008,
          hue: Math.random() > 0.35 ? 'champagne' : 'gold'
        });
      }
    }

    setMode(mode) {
      this.mode = mode;
    }

    clearEffects() {
      this.sparks = [];
      this.rockets = [];
      this.rings = [];
      this.fxCtx.globalCompositeOperation = 'source-over';
      this.fxCtx.clearRect(0, 0, this.width, this.height);
    }

    setPointer(nx, ny) {
      this.pointerX = nx;
      this.pointerY = ny;
    }

    triggerSupernova() {
      const cx = this.width * 0.5;
      const cy = this.height * 0.48;

      this.rings.push({
        x: cx,
        y: cy,
        r: 16,
        maxR: Math.max(this.width, this.height) * 0.56,
        alpha: state.reducedMotion ? 0.32 : 0.85,
        width: 2.4
      });

      if (state.reducedMotion) {
        this.burstAt(cx, cy, 24, 2.2, 0.7);
        return;
      }

      this.rings.push({
        x: cx,
        y: cy,
        r: 6,
        maxR: Math.max(this.width, this.height) * 0.38,
        alpha: 0.6,
        width: 1.2
      });

      const isCompact = this.width < 640;
      const count = isCompact ? 110 : 185;
      const palette = ['#FFF9E6', '#F4E4B0', '#D4AF37', '#E6C35C', '#C79B2A'];

      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speed = Math.pow(Math.random(), 0.62) * (isCompact ? 7.4 : 10.6) + 1.4;
        this.sparks.push({
          x: cx,
          y: cy,
          px: cx,
          py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          drag: 0.962 - Math.random() * 0.015,
          gravity: 0.042 + Math.random() * 0.03,
          life: 1,
          decay: 0.008 + Math.random() * 0.009,
          size: Math.random() * 2.5 + 0.9,
          color: palette[Math.floor(Math.random() * palette.length)],
          twinkle: Math.random() > 0.45
        });
      }
    }

    launchFirework(xRatio, targetYRatio, style = 'chrysanthemum') {
      if (state.reducedMotion) return;
      const startX = this.width * (xRatio ?? (0.16 + Math.random() * 0.68));
      const targetY = this.height * (targetYRatio ?? (0.16 + Math.random() * 0.34));
      this.rockets.push({
        x: startX,
        y: this.height + 10,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -(8.6 + Math.random() * 2.4),
        targetY,
        style,
        trail: []
      });
    }

    burstAt(x, y, count = 68, speedScale = 5.4, sizeScale = 1) {
      const palette = ['#FFF9E6', '#F4E4B0', '#D4AF37', '#ECCB6E', '#B99228'];
      const maxSparks = this.width < 640 ? 280 : 480;
      if (this.sparks.length > maxSparks) return;

      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = (0.32 + Math.random() * 0.85) * speedScale;
        this.sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          drag: 0.968 - Math.random() * 0.012,
          gravity: 0.055,
          life: 1,
          decay: 0.01 + Math.random() * 0.008,
          size: (Math.random() * 2.1 + 0.7) * sizeScale,
          color: palette[Math.floor(Math.random() * palette.length)],
          twinkle: Math.random() > 0.35
        });
      }
    }

    burstWillow(x, y) {
      const count = this.width < 640 ? 54 : 84;
      const palette = ['#F4E4B0', '#D4AF37', '#E8D5A3'];
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * 3.8;
        this.sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          drag: 0.976,
          gravity: 0.085,
          life: 1,
          decay: 0.0068 + Math.random() * 0.0045,
          size: Math.random() * 1.9 + 0.8,
          color: palette[Math.floor(Math.random() * palette.length)],
          twinkle: true
        });
      }
    }

    loop(now) {
      const dt = Math.min((now - this.lastTime) / 16.67, 2.2);
      this.lastTime = now;

      this.drawDust(dt);
      this.drawEffects(dt);

      this.rafId = window.requestAnimationFrame(this.loop);
    }

    drawDust(dt) {
      const ctx = this.bgCtx;
      ctx.clearRect(0, 0, this.width, this.height);

      const speedMult = this.mode === 'mystery' ? 1.3 : this.mode === 'letter' ? 0.62 : this.mode === 'signature' ? 0.85 : 1;
      const alphaMult = this.mode === 'letter' ? 0.58 : this.mode === 'reveal' ? 1.15 : 1;

      for (let i = 0; i < this.dust.length; i += 1) {
        const p = this.dust[i];
        if (!state.reducedMotion) {
          p.x += p.vx * dt * speedMult;
          p.y += p.vy * dt * speedMult;
          p.phase += p.twinkleSpeed * dt;
        }

        if (p.y < -12) {
          p.y = this.height + 12;
          p.x = Math.random() * this.width;
        }
        if (p.x < -12) p.x = this.width + 12;
        if (p.x > this.width + 12) p.x = -12;

        const twinkle = 0.65 + Math.sin(p.phase) * 0.35;
        const opacity = Math.min(0.95, p.alpha * twinkle * alphaMult);
        const ox = state.reducedMotion ? 0 : this.pointerX * p.depth * 18;
        const oy = state.reducedMotion ? 0 : this.pointerY * p.depth * 14;
        const drawX = p.x + ox;
        const drawY = p.y + oy;

        ctx.beginPath();
        ctx.arc(drawX, drawY, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.hue === 'champagne'
          ? `rgba(244, 228, 176, ${opacity.toFixed(3)})`
          : `rgba(212, 175, 55, ${opacity.toFixed(3)})`;
        ctx.fill();

        if (p.r > 1.45) {
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.r * 3.1, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(212, 175, 55, ${(opacity * 0.14).toFixed(3)})`;
          ctx.fill();
        }
      }
    }

    drawEffects(dt) {
      const ctx = this.fxCtx;
      // Soft trail persistence during fireworks for silkier streaks
      if (this.sparks.length > 0 || this.rockets.length > 0 || this.rings.length > 0) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.globalCompositeOperation = 'lighter';
      } else {
        ctx.clearRect(0, 0, this.width, this.height);
        return;
      }

      // Shockwave rings
      for (let i = this.rings.length - 1; i >= 0; i -= 1) {
        const ring = this.rings[i];
        ring.r += (ring.maxR - ring.r) * 0.068 * dt + 1.8 * dt;
        ring.alpha -= 0.018 * dt;
        if (ring.alpha <= 0.01) {
          this.rings.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(244, 228, 176, ${ring.alpha.toFixed(3)})`;
        ctx.lineWidth = ring.width;
        ctx.stroke();
      }

      // Ascending golden firework rockets
      for (let i = this.rockets.length - 1; i >= 0; i -= 1) {
        const r = this.rockets[i];
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy *= 0.992;

        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.vx * 2.4, r.y - r.vy * 2.6);
        ctx.strokeStyle = 'rgba(244, 228, 176, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();

        if (r.y <= r.targetY || r.vy > -1.2) {
          if (r.style === 'willow') {
            this.burstWillow(r.x, r.y);
          } else {
            this.burstAt(r.x, r.y, this.width < 640 ? 48 : 74, 4.6 + Math.random() * 1.4, 1);
          }
          this.rings.push({
            x: r.x,
            y: r.y,
            r: 4,
            maxR: 92,
            alpha: 0.36,
            width: 1
          });
          audio.playFireworkPop();
          this.rockets.splice(i, 1);
        }
      }

      // Burst sparks & falling golden rain
      for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
        const s = this.sparks[i];
        s.px = s.x;
        s.py = s.y;
        s.vx *= Math.pow(s.drag, dt);
        s.vy = s.vy * Math.pow(s.drag, dt) + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= s.decay * dt;

        if (s.life <= 0.02) {
          this.sparks.splice(i, 1);
          continue;
        }

        const flicker = s.twinkle ? (0.55 + Math.random() * 0.45) : 1;
        const alpha = Math.max(0, Math.min(1, s.life * flicker));

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        ctx.fillStyle = '#FFF9E8';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /* ------------------------------------------------------------------------
     INITIALIZE SUBSYSTEMS
     ------------------------------------------------------------------------ */
  const audio = new AudioEngine();
  const particles = new ParticleStage(dom.bgCanvas, dom.fxCanvas);

  // Set initial reduced motion state (honors OS preference automatically)
  dom.body.dataset.reducedMotion = String(state.reducedMotion);

  // Personalize signature cleanly via safe textContent
  dom.senderName.textContent = resolveSenderName();

  // Feature-detect browser Fullscreen API (standard + WebKit/MS prefixes)
  const fsEl = document.documentElement;
  const fsRequestMethod =
    fsEl.requestFullscreen ||
    fsEl.webkitRequestFullscreen ||
    fsEl.msRequestFullscreen;
  const fsExitMethod =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.msExitFullscreen;
  const fsSupported = Boolean(
    fsRequestMethod &&
    (document.fullscreenEnabled !== false && document.webkitFullscreenEnabled !== false)
  );
  if (fsSupported) {
    dom.btnFullscreen.classList.remove('hud-btn--hidden');
  }

  /* ------------------------------------------------------------------------
     CINEMATIC VISUAL EFFECTS HELPERS
     ------------------------------------------------------------------------ */
  function triggerGlitch(el, duration = 260) {
    if (!el || state.reducedMotion) return;
    el.classList.remove('is-glitching');
    // Force reflow so rapid calls replay cleanly
    void el.offsetWidth;
    el.classList.add('is-glitching');
    window.setTimeout(() => el.classList.remove('is-glitching'), duration);
  }

  function triggerScreenFlash() {
    dom.flash.classList.remove('is-flashing');
    void dom.flash.offsetWidth;
    dom.flash.classList.add('is-flashing');
  }

  function triggerGlitchOverlay() {
    if (state.reducedMotion) return;
    dom.glitchOverlay.classList.remove('is-active');
    void dom.glitchOverlay.offsetWidth;
    dom.glitchOverlay.classList.add('is-active');
  }

  function startAmbientIntroGlitch() {
    window.clearInterval(state.glitchTimer);
    state.glitchTimer = window.setInterval(() => {
      if (state.scene === 1 && !state.reducedMotion && Math.random() > 0.35) {
        triggerGlitch(dom.telemetryTitle, 210);
      }
    }, 3400);
  }

  function stopFireworksLoop() {
    window.clearTimeout(state.fireworkTimer);
    state.fireworkTimer = null;
  }

  function scheduleFireworksLoop() {
    stopFireworksLoop();
    if (state.scene !== 3 || state.reducedMotion) return;

    const launchBatch = () => {
      if (state.scene !== 3 || state.reducedMotion) return;
      const styles = ['chrysanthemum', 'willow'];
      const style = styles[Math.floor(Math.random() * styles.length)];
      particles.launchFirework(0.16 + Math.random() * 0.68, 0.16 + Math.random() * 0.3, style);

      if (Math.random() > 0.45) {
        schedule(() => {
          if (state.scene === 3) {
            particles.launchFirework(0.15 + Math.random() * 0.7, 0.18 + Math.random() * 0.28, 'chrysanthemum');
          }
        }, 420);
      }

      state.fireworkTimer = window.setTimeout(launchBatch, 1850 + Math.random() * 1450);
    };

    launchBatch();
  }

  /* ------------------------------------------------------------------------
     SCENE DIRECTOR (STATE MACHINE)
     ------------------------------------------------------------------------ */
  function setActiveScene(sceneNum) {
    clearScheduled();
    stopFireworksLoop();
    state.scene = sceneNum;
    dom.body.dataset.scene = String(sceneNum);

    dom.flash.classList.remove('is-flashing');
    dom.glitchOverlay.classList.remove('is-active');
    if (dom.telemetryTitle) dom.telemetryTitle.classList.remove('is-glitching');
    if (dom.yearHero) dom.yearHero.classList.remove('is-glitching');

    Object.entries(dom.scenes).forEach(([num, el]) => {
      const isCurrent = Number(num) === sceneNum;
      el.classList.toggle('is-active', isCurrent);
      el.setAttribute('aria-hidden', String(!isCurrent));
      el.inert = !isCurrent;
    });
  }

  /* --- SCENE 1: UNKNOWN TRANSMISSION --- */
  function enterScene1() {
    resetFinalWish();
    setActiveScene(1);
    particles.clearEffects();
    particles.setMode('dust');

    dom.introItems.forEach((el) => el.classList.remove('is-revealed'));

    // Staggered black-screen cinematic reveal
    const delays = { 1: 420, 2: 1180, 3: 1850, 4: 2620, 5: 3320 };
    dom.introItems.forEach((el) => {
      const step = Number(el.dataset.intro);
      schedule(() => {
        el.classList.add('is-revealed');
        if (step === 2) {
          triggerGlitch(dom.telemetryTitle, 280);
          audio.playTransmissionPing();
        }
      }, delays[step] || 500);
    });

    startAmbientIntroGlitch();
  }

  /* --- SCENE 2: THE MYSTERY --- */
  function enterScene2() {
    setActiveScene(2);
    particles.setMode('mystery');
    state.mysteryIndex = -1;
    state.mysteryBusy = false;

    dom.mysteryLines.forEach((el) => {
      el.classList.remove('is-visible', 'is-leaving');
    });
    dom.mysteryBar.style.width = '0%';
    dom.mysteryHint.style.opacity = '0.6';

    audio.playSoftGlitch();
    schedule(() => showMysteryLine(0), 650);
  }

  function showMysteryLine(idx) {
    if (state.scene !== 2) return;

    if (idx >= dom.mysteryLines.length) {
      enterScene3();
      return;
    }

    state.mysteryBusy = true;
    const prev = dom.mysteryLines[state.mysteryIndex];
    if (prev) {
      prev.classList.remove('is-visible');
      prev.classList.add('is-leaving');
    }

    state.mysteryIndex = idx;
    const current = dom.mysteryLines[idx];

    const progressPct = ((idx + 1) / dom.mysteryLines.length) * 100;
    dom.mysteryBar.style.width = `${progressPct}%`;

    schedule(() => {
      current.classList.remove('is-leaving');
      current.classList.add('is-visible');
      const chimeFreqs = [440, 493.88, 554.37, 659.25];
      audio.playChime(chimeFreqs[idx] || 440, 0.068, 2.8);
      state.mysteryBusy = false;
    }, idx === 0 ? 120 : CONFIG.timings.mysteryGap);

    const hold = idx === dom.mysteryLines.length - 1 ? 3900 : CONFIG.timings.mysteryRead;
    schedule(() => {
      if (state.scene === 2 && state.mysteryIndex === idx) {
        showMysteryLine(idx + 1);
      }
    }, hold);
  }

  /* --- SCENE 3: COUNTDOWN & 2027 REVEAL --- */
  function enterScene3() {
    setActiveScene(3);
    particles.setMode('reveal');
    state.revealDone = false;

    dom.countdownWrap.classList.remove('is-hidden');
    dom.yearReveal.classList.remove('is-visible');
    dom.yearReveal.classList.add('is-hidden');
    dom.yearReveal.setAttribute('aria-hidden', 'true');

    const circumference = 741.42;
    dom.countdownRing.style.transition = 'none';
    dom.countdownRing.style.strokeDashoffset = String(circumference);

    const runBeat = (num) => {
      if (state.scene !== 3) return;
      dom.countdownNumber.textContent = `0${num}`;
      dom.countdownNumber.classList.remove('is-tick');
      void dom.countdownNumber.offsetWidth;
      dom.countdownNumber.classList.add('is-tick');

      // Smooth arc sweep
      const targetOffset = circumference * ((num - 1) / 3);
      requestAnimationFrame(() => {
        dom.countdownRing.style.transition = 'stroke-dashoffset 0.92s linear';
        dom.countdownRing.style.strokeDashoffset = String(targetOffset);
      });

      audio.playCountdownPulse(num);

      if (num > 1) {
        schedule(() => runBeat(num - 1), CONFIG.timings.countdownBeat);
      } else {
        // Dramatic held breath before the supernova
        schedule(() => {
          dom.countdownWrap.classList.add('is-hidden');
          triggerGlitchOverlay();
          audio.playSoftGlitch();
        }, CONFIG.timings.countdownBeat);

        schedule(() => trigger2027Reveal(), CONFIG.timings.countdownBeat + CONFIG.timings.countdownSilence);
      }
    };

    schedule(() => runBeat(3), 420);
  }

  function trigger2027Reveal() {
    if (state.scene !== 3) return;
    state.revealDone = true;

    triggerScreenFlash();
    particles.triggerSupernova();
    audio.playRevealBoom();

    dom.yearReveal.classList.remove('is-hidden');
    dom.yearReveal.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      dom.yearReveal.classList.add('is-visible');
      triggerGlitch(dom.yearHero, 320);
    });

    // Opening choreographed firework salvo
    if (!state.reducedMotion) {
      schedule(() => particles.launchFirework(0.24, 0.28, 'chrysanthemum'), 480);
      schedule(() => particles.launchFirework(0.76, 0.26, 'chrysanthemum'), 780);
      schedule(() => particles.launchFirework(0.5, 0.2, 'willow'), 1280);
      schedule(() => scheduleFireworksLoop(), 2200);
    }

    // Auto-advance gracefully after savoring the fireworks
    schedule(() => {
      if (state.scene === 3) enterScene4();
    }, CONFIG.timings.revealHold);
  }

  /* --- SCENE 4: THE HEARTFELT MESSAGE --- */
  function enterScene4() {
    setActiveScene(4);
    particles.setMode('letter');
    state.letterIndex = -1;
    state.letterPaused = false;
    state.letterBusy = false;
    dom.btnLetterPause.setAttribute('aria-pressed', 'false');
    dom.btnLetterPause.textContent = 'PAUSE';
    dom.letterNextLabel.textContent = 'NEXT';

    dom.letterLines.forEach((el) => el.classList.remove('is-visible', 'is-leaving'));
    dom.letterDots.forEach((dot) => dot.classList.remove('is-active', 'is-done'));

    schedule(() => showLetterLine(0), 580);
  }

  function showLetterLine(idx) {
    if (state.scene !== 4) return;

    if (idx >= dom.letterLines.length) {
      enterScene5();
      return;
    }

    clearScheduled();
    state.letterBusy = true;

    const prev = dom.letterLines[state.letterIndex];
    if (prev) {
      prev.classList.remove('is-visible');
      prev.classList.add('is-leaving');
    }

    state.letterIndex = idx;
    const current = dom.letterLines[idx];

    dom.letterDots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === idx);
      dot.classList.toggle('is-done', i < idx);
    });

    const isLast = idx === dom.letterLines.length - 1;
    dom.letterNextLabel.textContent = isLast ? 'FINISH' : 'NEXT';

    schedule(() => {
      current.classList.remove('is-leaving');
      current.classList.add('is-visible');
      state.letterBusy = false;

      if (isLast) {
        audio.playPadChord([146.83, 220.0, 293.66, 369.99, 554.37], 5.2, 0.11);
        audio.playChime(1174.66, 0.065, 3.0);
        if (!state.reducedMotion) {
          particles.burstAt(particles.width * 0.5, particles.height * 0.45, 58, 4.4, 0.9);
        }
      } else {
        const gentleNotes = [587.33, 493.88, 554.37, 440, 587.33, 659.25];
        audio.playChime(gentleNotes[idx % gentleNotes.length], 0.045, 2.6);
      }
    }, idx === 0 ? 120 : CONFIG.timings.letterGap);

    if (!state.letterPaused) {
      scheduleLetterAdvance(idx);
    }
  }

  function scheduleLetterAdvance(idx) {
    window.clearTimeout(state.letterAdvanceTimer);
    const duration = CONFIG.timings.letterDurations[idx] || 4400;
    state.letterAdvanceTimer = window.setTimeout(() => {
      state.letterAdvanceTimer = null;
      if (state.scene === 4 && !state.letterPaused && state.letterIndex === idx) {
        showLetterLine(idx + 1);
      }
    }, duration + CONFIG.timings.letterGap);
  }

  /* --- FINAL VOICE RECORDING (assets/final-wish.mp3) --- */
  function showVoiceFallback() {
    if (dom.btnVoiceFallback && state.scene === 5 && !state.voiceUnavailable && !state.voicePlayed) {
      dom.btnVoiceFallback.hidden = false;
    }
  }

  function hideVoiceFallback() {
    if (dom.btnVoiceFallback) {
      dom.btnVoiceFallback.hidden = true;
    }
  }

  function unlockFinalWish() {
    const el = dom.finalWishAudio;
    if (!el || state.voiceUnavailable) return;
    state.voiceUnlocking = true;
    el.muted = true;
    el.volume = 0.9;
    try {
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          el.pause();
          try { el.currentTime = 0; } catch { /* ignore */ }
          el.muted = false;
          state.voiceUnlocking = false;
        }).catch(() => {
          el.muted = false;
          state.voiceUnlocking = false;
        });
      } else {
        el.pause();
        try { el.currentTime = 0; } catch { /* ignore */ }
        el.muted = false;
        state.voiceUnlocking = false;
      }
    } catch {
      el.muted = false;
      state.voiceUnlocking = false;
    }
  }

  function resetFinalWish() {
    const el = dom.finalWishAudio;
    state.voicePlayed = false;
    state.voiceAttempting = false;
    state.voiceUnlocking = false;
    hideVoiceFallback();
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
        el.muted = false;
      } catch {
        // Ignore media reset errors
      }
    }
    audio.restore();
  }

  function playFinalWish({ fromFallback = false } = {}) {
    const el = dom.finalWishAudio;
    if (!el || state.scene !== 5 || state.voicePlayed || state.voiceAttempting || state.voiceUnavailable) {
      return;
    }
    if (!fromFallback && (!state.hasInteracted || state.userMuted)) {
      return;
    }

    state.voiceAttempting = true;
    el.muted = false;
    el.volume = 0.9;
    try {
      el.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }

    try {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(() => {
          if (state.scene !== 5) {
            el.pause();
            try { el.currentTime = 0; } catch { /* ignore */ }
            state.voiceAttempting = false;
            audio.restore();
            return;
          }
          state.voiceAttempting = false;
          state.voicePlayed = true;
          hideVoiceFallback();
          audio.duck();
        }).catch((err) => {
          state.voiceAttempting = false;
          audio.restore();
          if (err && err.name === 'NotAllowedError') {
            showVoiceFallback();
          } else if (el.error || (err && err.name === 'NotSupportedError')) {
            state.voiceUnavailable = true;
            hideVoiceFallback();
          }
        });
      } else {
        state.voiceAttempting = false;
        state.voicePlayed = true;
        hideVoiceFallback();
        audio.duck();
      }
    } catch (err) {
      state.voiceAttempting = false;
      audio.restore();
      if (err && err.name === 'NotAllowedError') {
        showVoiceFallback();
      } else {
        state.voiceUnavailable = true;
        hideVoiceFallback();
      }
    }
  }

  if (dom.finalWishAudio) {
    dom.finalWishAudio.addEventListener('ended', () => {
      if (state.voiceUnlocking) return;
      audio.restore();
    });

    dom.finalWishAudio.addEventListener('error', () => {
      state.voiceUnavailable = true;
      state.voiceAttempting = false;
      hideVoiceFallback();
      audio.restore();
    });
  }

  /* --- SCENE 5: THE FINAL SIGNATURE --- */
  function enterScene5() {
    setActiveScene(5);
    particles.setMode('signature');
    hideVoiceFallback();
    audio.playChime(880, 0.055, 2.8);

    if (!state.reducedMotion) {
      particles.burstWillow(particles.width * 0.5, particles.height * 0.36);
    }

    // Play recorded voice right as "With love, ANKIT" settles on screen
    schedule(() => playFinalWish(), 600);
  }

  /* ------------------------------------------------------------------------
     USER INTERACTIONS & CONTROLS
     ------------------------------------------------------------------------ */
  function setAudioUI(enabled) {
    state.audioEnabled = enabled;
    dom.btnAudio.setAttribute('aria-pressed', String(enabled));
    dom.btnAudio.setAttribute('aria-label', enabled ? 'Mute sound' : 'Unmute sound');
  }

  dom.btnAudio.addEventListener('click', () => {
    if (!state.audioEnabled) {
      state.userMuted = false;
      const ok = audio.enable();
      if (ok) {
        setAudioUI(true);
        audio.playChime(659.25, 0.05, 1.4);
      } else {
        showToast('Audio unavailable on this device');
      }
    } else {
      state.userMuted = true;
      audio.disable();
      if (dom.finalWishAudio && !dom.finalWishAudio.paused) {
        dom.finalWishAudio.pause();
        audio.restore();
      }
      setAudioUI(false);
    }
  });

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
  }

  dom.btnFullscreen.addEventListener('click', () => {
    if (!getFullscreenElement()) {
      if (!fsRequestMethod) {
        showToast('Fullscreen unavailable');
        return;
      }
      try {
        const result = fsRequestMethod.call(fsEl);
        if (result && typeof result.catch === 'function') {
          result.catch(() => showToast('Fullscreen unavailable'));
        }
      } catch {
        showToast('Fullscreen unavailable');
      }
    } else if (fsExitMethod) {
      try {
        const result = fsExitMethod.call(document);
        if (result && typeof result.catch === 'function') {
          result.catch(() => {});
        }
      } catch {
        // Ignore exit errors
      }
    }
  });

  function syncFullscreenButton() {
    const isFs = Boolean(getFullscreenElement());
    dom.btnFullscreen.setAttribute('aria-pressed', String(isFs));
    dom.btnFullscreen.setAttribute('aria-label', isFs ? 'Exit fullscreen' : 'Enter fullscreen');
  }

  document.addEventListener('fullscreenchange', syncFullscreenButton);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
  document.addEventListener('MSFullscreenChange', syncFullscreenButton);

  // Scene 1: Enter Experience (starts audio strictly after user interaction unless manually muted)
  dom.btnEnter.addEventListener('click', () => {
    state.hasInteracted = true;
    if (!state.audioEnabled && !state.userMuted) {
      const ok = audio.enable();
      if (ok) setAudioUI(true);
    }
    unlockFinalWish();
    audio.playChime(783.99, 0.06, 2.0);
    enterScene2();
  });

  // Scene 2: Tap anywhere to advance phrase gracefully
  dom.scenes[2].addEventListener('click', () => {
    if (state.scene !== 2 || state.mysteryBusy) return;
    clearScheduled();
    showMysteryLine(state.mysteryIndex + 1);
  });

  // Scene 3: Continue to Heartfelt Message
  dom.btnToMessage.addEventListener('click', () => {
    enterScene4();
  });

  // Scene 4: Pause / Resume & Next Paragraph
  dom.btnLetterPause.addEventListener('click', () => {
    state.letterPaused = !state.letterPaused;
    dom.btnLetterPause.setAttribute('aria-pressed', String(state.letterPaused));
    dom.btnLetterPause.textContent = state.letterPaused ? 'RESUME' : 'PAUSE';
    if (state.letterPaused) {
      window.clearTimeout(state.letterAdvanceTimer);
      state.letterAdvanceTimer = null;
    } else if (state.letterIndex < 0) {
      showLetterLine(0);
    } else {
      scheduleLetterAdvance(state.letterIndex);
    }
  });

  dom.btnLetterNext.addEventListener('click', () => {
    if (state.scene !== 4) return;
    showLetterLine(state.letterIndex + 1);
  });

  // Scene 5: Replay Experience
  dom.btnReplay.addEventListener('click', () => {
    state.hasInteracted = true;
    resetFinalWish();
    audio.playTransmissionPing();
    enterScene1();
  });

  // Scene 5: Subtle fallback control (shown only if browser blocked autoplay)
  if (dom.btnVoiceFallback) {
    dom.btnVoiceFallback.addEventListener('click', () => {
      state.hasInteracted = true;
      state.userMuted = false;
      playFinalWish({ fromFallback: true });
    });
  }

  // Keyboard Navigation (Accessibility & Desktop polish)
  document.addEventListener('keydown', (event) => {
    if (event.target.tagName === 'BUTTON') return;
    if (event.key === 'ArrowRight' || event.key === ' ') {
      if (state.scene === 2) {
        event.preventDefault();
        clearScheduled();
        showMysteryLine(state.mysteryIndex + 1);
      } else if (state.scene === 3 && state.revealDone) {
        event.preventDefault();
        enterScene4();
      } else if (state.scene === 4) {
        event.preventDefault();
        showLetterLine(state.letterIndex + 1);
      }
    }
  });

  // Subtle Pointer Parallax (Desktop / trackpad only)
  if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    window.addEventListener('pointermove', (e) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
      particles.setPointer(tx, ty);
    }, { passive: true });

    const smoothParallax = () => {
      if (!state.reducedMotion) {
        px += (tx - px) * 0.06;
        py += (ty - py) * 0.06;
        dom.body.style.setProperty('--px', px.toFixed(4));
        dom.body.style.setProperty('--py', py.toFixed(4));
      }
      window.requestAnimationFrame(smoothParallax);
    };
    window.requestAnimationFrame(smoothParallax);
  }

  // Handle Resize & Mobile Orientation Changes
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => particles.resize(), 120);
  }, { passive: true });

  // Pause audio smoothly when user switches tabs or locks phone
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (dom.finalWishAudio && !dom.finalWishAudio.paused) {
        dom.finalWishAudio.pause();
        audio.restore();
      }
      if (audio.ctx && audio.enabled) {
        audio.ctx.suspend().catch(() => {});
      }
    } else if (audio.ctx && audio.enabled) {
      audio.ctx.resume().catch(() => {});
    }
  });

  // Prevent accidental wheel/touch scrolling outside controls
  window.addEventListener('touchmove', (e) => {
    e.preventDefault();
  }, { passive: false });

  /* ------------------------------------------------------------------------
     BOOT THE TRANSMISSION
     ------------------------------------------------------------------------ */
  enterScene1();
})();
