/* Tiba-tiba Kart — Procedural Web Audio SFX (zero external files, offline-safe) */
window.TTK = window.TTK || {};

window.TTK.sound = (function createSoundEngine() {
  let ctx = null;
  let muted = false;
  let engineOsc = null;
  let engineGain = null;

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
    gain.gain.linearRampToValueAtTime(vol || 0.14, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function updateEngine(speedRatio, active, drifting) {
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
      engineGain = c.createGain();
      engineOsc.type = "sawtooth";
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(c.destination);
      engineGain.gain.value = 0.0001;
      engineOsc.start();
    }
    const baseFreq = 58 + speedRatio * 145 + (drifting ? 22 : 0);
    engineOsc.frequency.setTargetAtTime(baseFreq, c.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(0.032 + speedRatio * 0.028, c.currentTime, 0.06);
  }

  return {
    unlock: ensureCtx,
    setMuted: (m) => {
      muted = !!m;
      if (muted && engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      }
    },
    isMuted: () => muted,
    updateEngine,
    countdown: (isGo) => {
      if (isGo) {
        tone(523.25, 1046.5, 0.38, "square", 0.14);
        tone(659.25, 1318.5, 0.42, "triangle", 0.14, 0.04);
      } else {
        tone(440, 420, 0.18, "triangle", 0.12);
      }
    },
    boost: (tier) => {
      const f = tier >= 3 ? 280 : tier === 2 ? 220 : 170;
      tone(f, f * 3.1, 0.32 + tier * 0.08, "sawtooth", 0.11);
      tone(f * 1.5, f * 4.0, 0.25, "triangle", 0.09, 0.04);
    },
    hop: () => tone(210, 420, 0.1, "sine", 0.1),
    coin: () => {
      tone(987.7, 987.7, 0.07, "sine", 0.11);
      tone(1318.5, 1318.5, 0.14, "sine", 0.11, 0.06);
    },
    crate: () => {
      tone(392, 523, 0.09, "triangle", 0.12);
      tone(523, 784, 0.12, "triangle", 0.12, 0.06);
    },
    hit: () => {
      tone(220, 55, 0.34, "sawtooth", 0.17);
      tone(160, 40, 0.38, "square", 0.1, 0.03);
    },
    bump: () => tone(130, 65, 0.12, "square", 0.12),
    itemFire: () => tone(620, 190, 0.22, "sawtooth", 0.13),
    zap: () => {
      tone(1200, 180, 0.18, "sawtooth", 0.14);
      tone(950, 120, 0.26, "square", 0.1, 0.07);
    },
    lap: (finalLap) => {
      const notes = finalLap ? [523, 659, 784, 1046] : [440, 554, 659];
      notes.forEach((n, i) => tone(n, n, 0.15, "triangle", 0.12, i * 0.09));
    },
    finish: (won) => {
      const notes = won ? [523, 659, 784, 1046, 1318] : [392, 494, 587, 523];
      notes.forEach((n, i) => tone(n, n, 0.24, "triangle", 0.13, i * 0.11));
    },
    uiClick: () => tone(520, 740, 0.06, "sine", 0.09)
  };
})();
