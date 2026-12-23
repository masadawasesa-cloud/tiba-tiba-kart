/* Tiba-tiba Kart — Smooth continuous rubber-banding with Mudah / Normal / Keras presets */
window.TTK = window.TTK || {};

window.TTK.rubberBand = {
  presets: {
    easy:   { base: 0.89, maxShift: 0.09, range: 16000 },
    normal: { base: 0.99, maxShift: 0.13, range: 14000 },
    hard:   { base: 1.08, maxShift: 0.12, range: 12000 }
  },

  /** Continuously adjusts AI speed multiplier relative to player gap — zero jerky steps! */
  update(karts, player, difficulty) {
    const cfg = this.presets[difficulty] || this.presets.normal;
    for (let i = 0; i < karts.length; i++) {
      const k = karts[i];
      if (k.isPlayer) {
        k.rubberMult = 1.0;
        continue;
      }
      const gap = k.totalDistance - player.totalDistance;
      // Smooth tanh curve: gently slows leaders ahead, catches stragglers behind
      const norm = Math.tanh(gap / cfg.range);
      k.rubberMult = cfg.base - norm * cfg.maxShift;
    }
  }
};
