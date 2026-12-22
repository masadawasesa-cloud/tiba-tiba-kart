/* Tiba-tiba Kart — Hop & 3-tier Drift Mini-Turbo (Orange -> Blue -> Purple) */
window.TTK = window.TTK || {};

window.TTK.driftBoost = {
  /**
   * Manages hop trigger, drift lock, 3-tier spark meter (0..3.0),
   * and boost release rewards (plus Mina's fast charge & Vex's longer boost).
   */
  step(kart, input, dt) {
    if (kart.spinTimer > 0) {
      kart.drifting = false;
      kart.driftCharge = 0;
      kart.driftTier = 0;
      kart.driftDir = 0;
      return null;
    }

    const stats = kart.racer.stats;
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const fastEnough = kart.speed > stats.maxSpeed * 0.42;

    let releasedTier = 0;
    let hopped = false;

    // Start hop + drift when drift key pressed
    if (input.drift && !kart.drifting && kart.hopY === 0 && kart.hopCooldown <= 0) {
      kart.hopVy = 115;
      kart.hopCooldown = kart.racer.id === "ziko" ? 0.12 : 0.24;
      hopped = true;
      if (fastEnough && steerInput !== 0) {
        kart.drifting = true;
        kart.driftDir = steerInput;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      }
    }

    // If holding drift while airborne or turning right after hop, engage drift
    if (input.drift && !kart.drifting && fastEnough && steerInput !== 0) {
      kart.drifting = true;
      kart.driftDir = steerInput;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    }

    if (kart.hopCooldown > 0) kart.hopCooldown = Math.max(0, kart.hopCooldown - dt);

    if (kart.drifting) {
      if (!input.drift || kart.speed < stats.maxSpeed * 0.28) {
        // Release drift -> award mini-turbo!
        if (kart.driftTier > 0) {
          releasedTier = kart.driftTier;
          const baseDur = releasedTier === 3 ? 1.85 : releasedTier === 2 ? 1.25 : 0.78;
          window.TTK.kartPhysics.applyBoost(kart, releasedTier, baseDur);
        }
        kart.drifting = false;
        kart.driftDir = 0;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      } else {
        // Charge meter faster when steering INTO the drift
        const intoBonus = (steerInput === kart.driftDir) ? 1.45 : (steerInput === -kart.driftDir ? 0.72 : 1.0);
        kart.driftCharge = Math.min(3.2, kart.driftCharge + dt * stats.driftCharge * 1.18 * intoBonus);
        if (kart.driftCharge >= 2.55) kart.driftTier = 3;
        else if (kart.driftCharge >= 1.50) kart.driftTier = 2;
        else if (kart.driftCharge >= 0.62) kart.driftTier = 1;
        else kart.driftTier = 0;
      }
    }

    return { hopped, releasedTier };
  }
};
