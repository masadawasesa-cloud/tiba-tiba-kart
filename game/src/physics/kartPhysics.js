// Kart movement: throttle/brake, steering with centrifugal push,
// off-road drag, boost/warp top-speed tiers, hop gravity, boost pads,
// and lap counting across the single finish line under the gantry.
window.TTK = window.TTK || {};

(function () {
  // Kart "speed" is a display-ish unit (~295 top); world z advances
  // 42 world units per speed unit so projectiles (42 * maxSpeed * k)
  // and karts share one scale.
  const WORLD_PER_SPEED = 42;
  const TIER_MULT = [1, 1.16, 1.3, 1.46];
  const FINISH_SEGMENT = 11; // gantry/finish line segment index

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function decay(kart, field, dt) {
    if (kart[field] > 0) kart[field] = Math.max(0, kart[field] - dt);
  }

  window.TTK.kartPhysics = {
    applyBoost(kart, tier, baseDur) {
      const t = clamp(Math.round(tier) || 1, 1, 3);
      const dur = Math.max(0.1, baseDur) * (kart.racer.stats.boostBonus || 1);
      // A weaker boost never cuts a stronger one short.
      if (t >= kart.boostTier || dur > kart.boostTimer) {
        kart.boostTier = Math.max(t, kart.boostTimer > 0 ? kart.boostTier : 0);
        kart.boostTimer = Math.max(kart.boostTimer, dur);
      }
      kart.boostCount = (kart.boostCount || 0) + 1;
    },

    step(kart, input, seg, trackLength, dt, eventState, isAttract) {
      const stats = kart.racer.stats;
      const cfg = window.TTK.ROAD_CONFIG;

      decay(kart, "invulnTimer", dt);
      decay(kart, "shieldTimer", dt);
      decay(kart, "warpTimer", dt);
      decay(kart, "flashTimer", dt);
      decay(kart, "boostPadCooldown", dt);
      if (kart.boostTimer > 0) {
        kart.boostTimer = Math.max(0, kart.boostTimer - dt);
        if (kart.boostTimer === 0) kart.boostTier = 0;
      }
      kart.animTime += dt * (0.4 + Math.abs(kart.speed) / 160);

      const spinning = kart.spinTimer > 0;
      if (spinning) {
        kart.spinTimer = Math.max(0, kart.spinTimer - dt);
        kart.drifting = false;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      }

      // --- Top speed for this frame ---
      let topSpeed = stats.maxSpeed * (kart.rubberMult || 1);
      if (kart.boostTimer > 0) {
        const m = TIER_MULT[clamp(kart.boostTier, 0, 3)];
        topSpeed *= 1 + (m - 1) * (stats.boostBonus || 1);
      }
      if (kart.warpTimer > 0) topSpeed *= 1.44;
      if (eventState && eventState.type === "nitroParty" && eventState.timer > 0) {
        topSpeed *= 1.12;
      }
      kart.offRoad = Math.abs(kart.x) > 1;
      const boosted = kart.boostTimer > 0 || kart.warpTimer > 0;
      if (kart.offRoad && !boosted) topSpeed *= 0.45;

      // --- Longitudinal speed ---
      if (spinning) {
        kart.speed += (0 - kart.speed) * Math.min(1, dt * 3.2);
      } else if (input.accel) {
        const push = stats.accel * (boosted ? 1.7 : 1) * dt;
        kart.speed = Math.min(topSpeed, kart.speed + push);
        // Bleed off overspeed (boost just ended / went off-road) gently.
        if (kart.speed > topSpeed) {
          kart.speed = Math.max(topSpeed, kart.speed - stats.accel * 1.4 * dt);
        }
      } else if (input.brake) {
        kart.speed = Math.max(-38, kart.speed - stats.accel * 2.1 * dt);
      } else {
        // Coast: rolling drag toward a standstill.
        const drag = 46 * dt;
        kart.speed = kart.speed > 0
          ? Math.max(0, kart.speed - drag)
          : Math.min(0, kart.speed + drag);
      }
      if (kart.offRoad && !boosted && kart.speed > topSpeed) {
        kart.speed = Math.max(topSpeed, kart.speed - 260 * dt);
      }

      // --- Steering ---
      const steer = spinning ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const speedRatio = clamp(Math.abs(kart.speed) / stats.maxSpeed, 0, 1.5);
      const grip = clamp(Math.abs(kart.speed) / 110, 0, 1);
      let steerRate = 2.05 * stats.handling * grip;
      if (kart.drifting) {
        // Turning into the drift bites hard; counter-steer only trims.
        steerRate *= steer === kart.driftDir ? 1.55 : 0.55;
        kart.x += kart.driftDir * 0.55 * grip * dt;
      }
      kart.x += steer * steerRate * dt;
      // Centrifugal push: a right-hand bend (curve > 0) throws the kart left.
      if (seg) kart.x -= seg.curve * speedRatio * speedRatio * 0.34 * dt;
      kart.x = clamp(kart.x, -2.6, 2.6);

      const visualTarget = kart.drifting ? kart.driftDir * 1.35 : steer;
      kart.steerVisual += (visualTarget - kart.steerVisual) * Math.min(1, dt * 10);

      // --- Hop gravity (drift hop sets hopVy in driftBoost) ---
      if (kart.hopY > 0 || kart.hopVy !== 0) {
        kart.hopVy -= 1500 * dt;
        kart.hopY += kart.hopVy * dt;
        if (kart.hopY <= 0) {
          kart.hopY = 0;
          kart.hopVy = 0;
        }
      }

      // --- Advance along the track ---
      kart.prevZ = kart.z;
      const dz = kart.speed * WORLD_PER_SPEED * dt;
      kart.z += dz;
      kart.totalDistance += dz;
      kart.lapDist += dz;

      // Lap counting: one finish line under the gantry. The lapDist
      // guard (>50% of the track since the last counted crossing)
      // stops the grid start — everyone begins just before the line —
      // and any reversing over the line from counting as a lap.
      const finishZ = FINISH_SEGMENT * cfg.segmentLength;
      const crossedFinish = kart.prevZ < finishZ && kart.z >= finishZ;
      if (crossedFinish && kart.lapDist > trackLength * 0.5) {
        kart.lap += 1;
        kart.lapDist = 0;
        kart.justFinishedLap = true;
        const lapTime = kart.raceTime - kart.lapStartTime;
        if (lapTime > 1 && (kart.bestLap == null || kart.bestLap === 0 || lapTime < kart.bestLap)) {
          kart.bestLap = lapTime;
        }
        kart.lapStartTime = kart.raceTime;
        kart.bumperShield = stats.shieldChargesPerLap || 0;
      }

      if (kart.z >= trackLength) kart.z -= trackLength;
      if (kart.z < 0) kart.z += trackLength;

      // --- Boost pads ---
      if (seg && seg.boostPad && kart.boostPadCooldown <= 0 && !spinning &&
          Math.abs(kart.x - seg.boostPad.offset) < seg.boostPad.width) {
        this.applyBoost(kart, 2, 0.95);
        kart.justHitPad = true;
        kart.boostPadCooldown = 1.4;
      }
    }
  };
})();
