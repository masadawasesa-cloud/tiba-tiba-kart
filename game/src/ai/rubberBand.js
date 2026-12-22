/* Tiba-tiba Kart — Exciting close-pack rubber-banding across all 3 laps */
window.TTK = window.TTK || {};

window.TTK.rubberBand = {
  /** Adjusts AI speed multiplier relative to player progress so races stay thrilling. */
  update(karts, player) {
    for (let i = 0; i < karts.length; i++) {
      const k = karts[i];
      if (k.isPlayer) {
        k.rubberMult = 1.0;
        continue;
      }
      const gap = k.totalDistance - player.totalDistance;
      if (gap > 9000) {
        // AI too far ahead: ease off slightly
        k.rubberMult = 0.87;
      } else if (gap > 4200) {
        k.rubberMult = 0.93;
      } else if (gap < -9000) {
        // AI way behind: catch up cleanly
        k.rubberMult = 1.11;
      } else if (gap < -3800) {
        k.rubberMult = 1.06;
      } else {
        k.rubberMult = 0.99;
      }
    }
  }
};
