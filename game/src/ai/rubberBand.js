// Rubber-banding: rivals far behind the player get a top-speed
// bonus, rivals far ahead get reined in, so the pack stays in sight
// and races stay contested to the last corner. The multiplier is
// eased toward its target so speed changes never feel like a switch.
window.TTK = window.TTK || {};

(function () {
  const GAP_SCALE = 9000;  // world units of gap for a full-strength pull
  const MAX_BONUS = 1.22;   // trailing rival ceiling
  const MAX_REIN = 0.88;    // runaway leader floor
  const EASE = 0.02;        // per-frame smoothing toward the target

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  window.TTK.rubberBand = {
    update(karts, player) {
      if (!player) return;
      for (let i = 0; i < karts.length; i++) {
        const kart = karts[i];
        if (kart === player || kart.isPlayer) {
          kart.rubberMult = 1;
          continue;
        }
        // Positive gap: rival trails the player and needs help.
        // Negative gap: rival is escaping and gets held back.
        const gap = player.totalDistance - kart.totalDistance;
        let target = clamp(1 + gap / GAP_SCALE, MAX_REIN, MAX_BONUS);
        // A finished rival no longer needs balancing; let it cruise.
        if (kart.finished) target = 1;
        const current = kart.rubberMult || 1;
        kart.rubberMult = current + (target - current) * EASE;
      }
    }
  };
})();
