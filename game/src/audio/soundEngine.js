/* Tiba-tiba Kart — fully synthesised WebAudio sound: engine hum,
   items, countdown, lap and finish jingles. No audio files.
   Mute is toggled by main.js (M key / speaker button) via setMuted. */
window.TTK = window.TTK || {};

window.TTK.sound = (function createSoundEngine() {
  "use strict";

  var ctx = null;          // AudioContext, created lazily on first unlock()
  var master = null;       // master gain (mute lives here)
  var muted = false;
  var engine = null;       // {oscA, oscB, filter, gain} while running

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // Must be called from a user gesture at least once (main.js does).
  function unlock() {
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
    } catch (e) { /* audio is decoration — never break the game for it */ }
  }

  function isMuted() { return muted; }

  function setMuted(next) {
    muted = !!next;
    if (ctx && master) {
      master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
    }
  }

  /* ---- synth primitives ---- */
  function tone(freq, duration, type, volume, slideTo, delay) {
    if (!ctx || muted) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t0 + duration);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume || 0.18, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    } catch (e) { /* ignore */ }
  }

  function noise(duration, filterFreq, volume, delay, sweepTo) {
    if (!ctx || muted) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
      var buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
      var source = ctx.createBufferSource();
      source.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(filterFreq, t0);
      if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + duration);
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume || 0.16, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(t0);
    } catch (e) { /* ignore */ }
  }

  /* ---- engine hum: two detuned oscillators through a low-pass ---- */
  function ensureEngine() {
    if (!ctx || engine) return;
    try {
      var oscA = ctx.createOscillator();
      var oscB = ctx.createOscillator();
      var filter = ctx.createBiquadFilter();
      var gain = ctx.createGain();
      oscA.type = "sawtooth";
      oscB.type = "square";
      oscA.frequency.value = 62;
      oscB.frequency.value = 31;
      filter.type = "lowpass";
      filter.frequency.value = 420;
      filter.Q.value = 2.2;
      gain.gain.value = 0;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      oscA.start();
      oscB.start();
      engine = { oscA: oscA, oscB: oscB, filter: filter, gain: gain };
    } catch (e) { engine = null; }
  }

  // ratio = speed / maxSpeed; active = in a live race; drifting adds wobble.
  function updateEngine(ratio, active, drifting) {
    if (!ctx) return;
    ensureEngine();
    if (!engine) return;
    var r = clamp(ratio || 0, 0, 1.25);
    var now = ctx.currentTime;
    var wobble = drifting ? Math.sin(now * 26) * 9 : 0;
    var freq = 58 + r * 196 + wobble;
    engine.oscA.frequency.setTargetAtTime(freq, now, 0.06);
    engine.oscB.frequency.setTargetAtTime(freq * 0.5 + 2, now, 0.06);
    engine.filter.frequency.setTargetAtTime(360 + r * 1500, now, 0.08);
    engine.gain.gain.setTargetAtTime(active && !muted ? 0.028 + r * 0.045 : 0, now, 0.09);
  }

  /* ---- one-shot effects ---- */
  function uiClick() { tone(720, 0.07, "triangle", 0.14, 980); }

  function coin() {
    tone(1180, 0.09, "sine", 0.16);
    tone(1760, 0.16, "sine", 0.15, null, 0.055);
  }

  function crate() {
    [523, 659, 784, 1047].forEach(function (f, i) {
      tone(f, 0.13, "triangle", 0.16, null, i * 0.055);
    });
  }

  function boost(tier) {
    var t = clamp(Math.round(tier || 1), 1, 3);
    noise(0.42 + t * 0.1, 500, 0.2, 0, 2600 + t * 700);
    tone(220 + t * 70, 0.4, "sawtooth", 0.07, 620 + t * 260);
  }

  function itemFire() {
    tone(980, 0.22, "square", 0.09, 240);
    noise(0.18, 1800, 0.08, 0, 500);
  }

  function zap() {
    tone(1400, 0.3, "square", 0.1, 140);
    noise(0.32, 3200, 0.14, 0, 700);
    tone(90, 0.28, "sine", 0.2, 45, 0.03);
  }

  function bump() {
    tone(110, 0.16, "sine", 0.26, 52);
    noise(0.1, 320, 0.12);
  }

  function hit() {
    noise(0.3, 900, 0.24, 0, 240);
    tone(160, 0.32, "sawtooth", 0.14, 48);
    tone(880, 0.2, "square", 0.06, 220, 0.02);
  }

  function hop() { tone(300, 0.16, "sine", 0.14, 640); }

  function countdown(go) {
    if (go) {
      tone(880, 0.5, "triangle", 0.22);
      tone(1320, 0.5, "sine", 0.12, null, 0.02);
    } else {
      tone(440, 0.18, "triangle", 0.2);
    }
  }

  function lap(finalLap) {
    var notes = finalLap ? [784, 988, 1175, 1568] : [659, 784, 1047];
    notes.forEach(function (f, i) {
      tone(f, 0.2, "triangle", 0.17, null, i * 0.09);
    });
  }

  function finish(won) {
    var notes = won ? [523, 659, 784, 1047, 784, 1047, 1319]
                    : [392, 370, 349, 311];
    notes.forEach(function (f, i) {
      tone(f, won ? 0.3 : 0.34, "triangle", 0.19, null, i * (won ? 0.13 : 0.2));
      if (won) tone(f * 2, 0.22, "sine", 0.06, null, i * 0.13);
    });
    if (won) noise(0.7, 5200, 0.05, 0.1, 7000); // confetti shimmer
  }

  return {
    unlock: unlock,
    isMuted: isMuted,
    setMuted: setMuted,
    updateEngine: updateEngine,
    uiClick: uiClick,
    coin: coin,
    crate: crate,
    boost: boost,
    itemFire: itemFire,
    zap: zap,
    bump: bump,
    hit: hit,
    hop: hop,
    countdown: countdown,
    lap: lap,
    finish: finish
  };
})();
