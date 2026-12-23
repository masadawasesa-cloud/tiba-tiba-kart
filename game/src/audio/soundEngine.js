/* Tiba-tiba Kart — Procedural Web Audio SFX + Arcade Chiptune-Synth BGM Loop (zero external files, offline-safe) */
window.TTK = window.TTK || {};

window.TTK.sound = (function createSoundEngine() {
  let ctx = null;
  let muted = false;
  let bgmMuted = false;
  let engineOsc = null;
  let engineSub = null;
  let engineGain = null;

  // BGM sequencer state
  let bgmTimer = null;
  let bgmRunning = false;
  let bgmStep = 0;
  let bgmTempo = 138;
  let bgmRoot = 261.63;
  let bgmStyle = "cove"; // "cove" | "canyon" | "frost"

  const TRACK_MELODIES = {
    // 16-step bright upbeat semitone offsets (Major / Mixolydian feel)
    cove:   { lead: [0, 4, 7, 12, 11, 7, 4, 2, 0, 4, 7, 9, 7, 4, 2, -1], bass: [0, 0, 7, 7, -3, -3, 5, 5] },
    // Punchy desert canyon rock (Minor pentatonic / Aeolian drive)
    canyon: { lead: [0, 3, 7, 10, 12, 10, 7, 5, 3, 7, 10, 7, 5, 3, 0, -2], bass: [0, 0, -4, -4, -2, -2, -5, -5] },
    // Sparkling high-speed frost circuit
    frost:  { lead: [12, 7, 3, 7, 10, 7, 2, 5, 12, 10, 7, 3, 5, 7, 10, 12], bass: [0, 0, 5, 5, -2, -2, 3, 3] }
  };

  function midiHz(baseHz, semitones) {
    return baseHz * Math.pow(2, semitones / 12);
  }

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type, vol, delay) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.14, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, filterFreq, vol, delay) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const bufSize = Math.max(256, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = filterFreq || 3200;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol || 0.04, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function tickBgm() {
    if (!bgmRunning || muted || bgmMuted) return;
    const c = ensureCtx();
    if (!c || c.state !== "running") return;

    const pat = TRACK_MELODIES[bgmStyle] || TRACK_MELODIES.cove;
    const stepDur = (60 / bgmTempo) / 2; // eighth notes
    const leadNote = pat.lead[bgmStep % pat.lead.length];
    const bassNote = pat.bass[Math.floor(bgmStep / 2) % pat.bass.length];

    // Lead arcade synth
    tone(midiHz(bgmRoot * 2, leadNote), midiHz(bgmRoot * 2, leadNote), stepDur * 0.72, "square", 0.026);
    // Warm octave harmony on strong beats
    if (bgmStep % 4 === 0) {
      tone(midiHz(bgmRoot, leadNote), midiHz(bgmRoot, leadNote), stepDur * 1.1, "triangle", 0.028);
    }
    // Driving bassline
    if (bgmStep % 2 === 0) {
      tone(midiHz(bgmRoot * 0.5, bassNote), midiHz(bgmRoot * 0.5, bassNote), stepDur * 1.4, "sawtooth", 0.032);
    }
    // Kick drum on quarter beats
    if (bgmStep % 2 === 0) {
      tone(135, 42, 0.09, "sine", 0.065);
    }
    // Crisp hi-hat tick on off-beats
    if (bgmStep % 2 === 1) {
      noiseBurst(0.038, 6500, 0.018);
    }

    bgmStep = (bgmStep + 1) % 16;
  }

  function startBgm(trackDef) {
    if (trackDef) {
      bgmTempo = trackDef.bgmTempo || 138;
      bgmRoot = trackDef.bgmRoot || 261.63;
      bgmStyle = trackDef.skyKey || "cove";
    }
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    bgmRunning = true;
    const ms = Math.max(150, Math.round(((60 / bgmTempo) / 2) * 1000));
    bgmTimer = setInterval(tickBgm, ms);
  }

  function stopBgm() {
    bgmRunning = false;
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function updateEngine(speedRatio, active, drifting, driftTier) {
    if (muted || !active) {
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      }
      return;
    }
    const c = ensureCtx();
    if (!c) return;
    if (!engineOsc) {
      engineOsc = c.createOscillator();
      engineSub = c.createOscillator();
      engineGain = c.createGain();
      engineOsc.type = "sawtooth";
      engineSub.type = "triangle";

      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;

      engineOsc.connect(filter);
      engineSub.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(c.destination);
      engineGain.gain.value = 0.0001;
      engineOsc.start();
      engineSub.start();
    }
    const baseFreq = 56 + speedRatio * 155 + (drifting ? 18 + (driftTier || 0) * 8 : 0);
    engineOsc.frequency.setTargetAtTime(baseFreq, c.currentTime, 0.045);
    engineSub.frequency.setTargetAtTime(baseFreq * 0.5, c.currentTime, 0.045);
    engineGain.gain.setTargetAtTime(0.026 + speedRatio * 0.024, c.currentTime, 0.055);
  }

  return {
    unlock: ensureCtx,
    startBgm,
    stopBgm,
    setMuted: (m) => {
      muted = !!m;
      if (muted && engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      }
    },
    isMuted: () => muted,
    setBgmMuted: (m) => { bgmMuted = !!m; },
    isBgmMuted: () => bgmMuted,
    shieldWave: () => {
      tone(440, 880, 0.22, "sine", 0.11);
      tone(660, 1180, 0.26, "triangle", 0.09, 0.05);
    },
    updateEngine,
    countdown: (isGo) => {
      if (isGo) {
        tone(523.25, 1046.5, 0.36, "square", 0.13);
        tone(659.25, 1318.5, 0.42, "triangle", 0.13, 0.04);
        noiseBurst(0.18, 1200, 0.05, 0.02);
      } else {
        tone(440, 415, 0.18, "triangle", 0.12);
      }
    },
    driftTierUp: (tier) => {
      const f = tier >= 3 ? 880 : tier === 2 ? 660 : 494;
      tone(f, f * 1.25, 0.09, "triangle", 0.09);
    },
    boost: (tier) => {
      const f = tier >= 3 ? 280 : tier === 2 ? 220 : 170;
      tone(f, f * 3.2, 0.30 + tier * 0.08, "sawtooth", 0.11);
      tone(f * 1.5, f * 4.0, 0.24, "triangle", 0.09, 0.04);
      noiseBurst(0.24 + tier * 0.06, 900, 0.075);
    },
    hop: () => tone(210, 440, 0.1, "sine", 0.1),
    coin: () => {
      tone(987.7, 987.7, 0.065, "sine", 0.11);
      tone(1318.5, 1318.5, 0.15, "sine", 0.11, 0.055);
      tone(1975.5, 1975.5, 0.11, "triangle", 0.06, 0.09);
    },
    crate: () => {
      tone(392, 523, 0.08, "triangle", 0.12);
      tone(523, 784, 0.12, "triangle", 0.12, 0.05);
    },
    hit: () => {
      tone(220, 48, 0.36, "sawtooth", 0.16);
      tone(140, 36, 0.42, "square", 0.09, 0.03);
      noiseBurst(0.28, 350, 0.12);
    },
    bump: () => tone(135, 62, 0.12, "square", 0.11),
    itemFire: () => {
      tone(640, 180, 0.22, "sawtooth", 0.12);
      noiseBurst(0.14, 1800, 0.055);
    },
    zap: () => {
      tone(1300, 140, 0.20, "sawtooth", 0.14);
      tone(960, 110, 0.28, "square", 0.10, 0.06);
      noiseBurst(0.32, 2400, 0.12, 0.01);
    },
    lap: (finalLap) => {
      const notes = finalLap ? [523, 659, 784, 1046] : [440, 554, 659];
      notes.forEach((n, i) => tone(n, n, 0.15, "triangle", 0.12, i * 0.085));
    },
    finish: (won) => {
      const notes = won ? [523, 659, 784, 1046, 1318] : [392, 494, 587, 523];
      notes.forEach((n, i) => tone(n, n, 0.24, "triangle", 0.13, i * 0.11));
    },
    uiClick: () => tone(540, 760, 0.055, "sine", 0.09)
  };
})();
