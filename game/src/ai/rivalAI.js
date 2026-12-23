// Rival driver: follows a racing line (apex inside each bend),
// dodges hazards and karts ahead, drifts through fast corners to
// earn mini-turbos, lifts off in the sharpest bends, and spends
// items after a human-ish delay.
window.TTK = window.TTK || {};

(function () {
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Forward distance from z to targetZ on a looping track. The AI
  // does not know the track length, so treat any large negative
  // delta as "behind" — hazards/karts that matter are nearby.
  function aheadBy(z, targetZ) {
    return targetZ - z;
  }

  window.TTK.rivalAI = {
    buildInput(kart, seg, karts, hazards, dt) {
      const input = {
        accel: true, brake: false, left: false,
        right: false, drift: false, item: false
      };
      if (kart.spinTimer > 0) {
        input.accel = false;
        return input;
      }

      const stats = kart.racer.stats;
      const curve = seg ? seg.curve : 0;

      // --- Pick a target lane, refreshed on a timer ---
      kart.aiLaneTimer -= dt;
      if (kart.aiLaneTimer <= 0 || kart.aiTarget === undefined) {
        kart.aiLaneTimer = 1.1 + Math.random() * 1.9;
        // Apex: inside of the bend (right bend -> right side), plus a
        // personal wander so rivals do not stack on one line.
        const apex = clamp(curve * 0.2, -0.55, 0.55);
        kart.aiTarget = clamp(apex + (Math.random() - 0.5) * 0.55, -0.74, 0.74);
      }

      // --- Dodge hazards sitting on our line just ahead ---
      for (let i = 0; i < hazards.length; i++) {
        const h = hazards[i];
        const dz = aheadBy(kart.z, h.z);
        if (dz > 0 && dz < 3200 && Math.abs(kart.x - h.x) < 0.5) {
          kart.aiTarget = clamp(h.x + (kart.x >= h.x ? 0.62 : -0.62), -0.8, 0.8);
        }
      }

      // --- Do not rear-end the kart in front: swing around it ---
      for (let i = 0; i < karts.length; i++) {
        const other = karts[i];
        if (other === kart) continue;
        const dz = aheadBy(kart.z, other.z);
        if (dz > 0 && dz < 1500 && Math.abs(kart.x - other.x) < 0.42) {
          kart.aiTarget = clamp(other.x + (kart.x >= other.x ? 0.58 : -0.58), -0.8, 0.8);
        }
      }

      // Ease the racing line toward the target so steering is smooth.
      kart.aiLane += (kart.aiTarget - kart.aiLane) * Math.min(1, dt * 2.6);

      // --- Steering toward the line ---
      const diff = kart.aiLane - kart.x;
      if (diff > 0.055) input.right = true;
      else if (diff < -0.055) input.left = true;

      // --- Cornering: drift fast bends, lift in the sharpest ---
      const bend = Math.abs(curve);
      const speedRatio = kart.speed / stats.maxSpeed;
      if (bend > 1.75 && speedRatio > 0.72) {
        // Drift into the bend: steer toward the apex side.
        input.drift = true;
        input.left = curve < 0;
        input.right = curve > 0;
      } else if (bend > 2.6 && speedRatio > 0.94 && kart.boostTimer <= 0) {
        input.accel = false; // breathe off the throttle, no brake slam
      }

      // --- Spend items once the delay main.js counts down expires ---
      if (kart.item && kart.aiItemDelay <= 0) input.item = true;

      return input;
    }
  };
})();
