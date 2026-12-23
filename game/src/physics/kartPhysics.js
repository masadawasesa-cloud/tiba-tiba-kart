/* Tiba-tiba Kart — Core kart acceleration, steering, hills & off-road physics */
window.TTK = window.TTK || {};

window.TTK.kartPhysics = {
  /** Updates velocity, steering, road curve push, off-road drag, and Z/lap tracking. */
  step(kart, input, seg, trackLength, dt, eventState, isAttract) {
    const stats = kart.racer.stats;
    const scaleZ = 42; // maps km/h-ish speed units onto pseudo-3D world Z units/sec
    const coinBonus = 1 + Math.min(10, kart.coins) * 0.012; // +12% top speed at 10 coins!
    const eventBoost = eventState && eventState.type === "nitroParty" ? 1.12 : 1.0;

    // Spinout / stun handling
    if (kart.spinTimer > 0) {
      kart.spinTimer = Math.max(0, kart.spinTimer - dt);
      kart.speed *= Math.pow(0.28, dt);
      kart.steerVisual = Math.sin(kart.spinTimer * 18) > 0 ? 1 : -1;
      kart.z += kart.speed * scaleZ * dt;
      return;
    }

    if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
    if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
    if (kart.warpTimer > 0) kart.warpTimer = Math.max(0, kart.warpTimer - dt);
    if (kart.flashTimer > 0) kart.flashTimer = Math.max(0, kart.flashTimer - dt);

    // Compute active boost multiplier
    let boostMult = 1.0;
    if (kart.boostTimer > 0) {
      kart.boostTimer = Math.max(0, kart.boostTimer - dt);
      boostMult = 1.24 + kart.boostTier * 0.08;
    }
    if (kart.warpTimer > 0) boostMult = Math.max(boostMult, 1.44);

    // Determine effective top speed & off-road penalty
    const offRoad = Math.abs(kart.x) > 1.02;
    const offPenalty = (offRoad && kart.warpTimer <= 0 && kart.boostTimer <= 0)
      ? stats.offroadResist * 0.62
      : 1.0;

    const topSpeed = stats.maxSpeed * coinBonus * boostMult * offPenalty * eventBoost * (kart.rubberMult || 1.0);
    const accel = stats.accel * (boostMult > 1 ? 2.4 : 1.0) * (kart.rubberMult || 1.0);

    // Forward / Reverse throttle
    if (kart.boostTimer > 0 || kart.warpTimer > 0) {
      kart.speed = Math.min(topSpeed, kart.speed + accel * 2.1 * dt);
    } else if (input.accel) {
      kart.speed += accel * dt;
    } else if (input.brake) {
      kart.speed -= stats.accel * 1.45 * dt;
    } else {
      kart.speed -= stats.accel * 0.55 * dt;
    }

    // Clamp speeds
    const maxReverse = -45;
    kart.speed = Math.max(maxReverse, Math.min(topSpeed, kart.speed));
    if (offRoad && kart.boostTimer <= 0 && kart.warpTimer <= 0 && kart.speed > topSpeed) {
      kart.speed -= 280 * dt;
    }

    // Steering + centrifugal corner pull
    const speedRatio = Math.max(0, Math.min(1.2, Math.abs(kart.speed) / stats.maxSpeed));
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    let dx = 0;
    if (kart.drifting) {
      // Locked turn direction with inner/outer drift modulation
      const driftPush = kart.driftDir * (1.28 + steerInput * kart.driftDir * 0.55) * stats.handling;
      dx = driftPush * (0.65 + speedRatio * 0.72) * dt;
      kart.steerVisual = kart.driftDir;
    } else {
      dx = steerInput * 1.85 * stats.handling * (0.35 + speedRatio * 0.85) * dt;
      kart.steerVisual = steerInput;
    }

    // Gentle centrifugal pull on curves (reduced when drifting into the curve!)
    const curvePull = (seg.curve || 0) * speedRatio * speedRatio * 0.27 * dt;
    kart.x += dx - curvePull;
    kart.x = Math.max(-1.42, Math.min(1.42, kart.x));

    // Hop vertical arc
    if (kart.hopY > 0 || kart.hopVy !== 0) {
      kart.hopY += kart.hopVy * dt;
      kart.hopVy -= 420 * dt;
      if (kart.hopY <= 0) {
        kart.hopY = 0;
        kart.hopVy = 0;
      }
    }

    // Advance road coordinate & check single finish line directly under gantry (segment 11)
    const prevZ = kart.z;
    const stepZ = kart.speed * scaleZ * dt;
    const finishZ = 11 * window.TTK.ROAD_CONFIG.segmentLength;
    kart.z += stepZ;
    kart.totalDistance += stepZ;
    kart.lapDist = (kart.lapDist || 0) + stepZ;

    if (kart.z >= trackLength) {
      kart.z -= trackLength;
    } else if (kart.z < 0) {
      kart.z += trackLength;
    }

    const crossedFinish = (stepZ > 0) && (
      (prevZ < finishZ && kart.z >= finishZ) ||
      (prevZ > kart.z && (kart.z >= finishZ || prevZ < finishZ))
    );
    if (crossedFinish && kart.lapDist > trackLength * 0.5) {
      kart.lapDist = 0;
      if (!isAttract && kart.hasStarted) {
        const lapTime = kart.raceTime - kart.lapStartTime;
        if (kart.lap >= 1 && (kart.bestLap === 0 || lapTime < kart.bestLap)) {
          kart.bestLap = lapTime;
        }
        kart.lapStartTime = kart.raceTime;
        kart.lap += 1;
        // Recharge Bram's Iron Bumper shield every lap!
        kart.bumperShield = stats.shieldChargesPerLap;
        kart.justFinishedLap = true;
      }
    }

    // Track pad boost trigger
    if (seg.boostPad && Math.abs(kart.x - seg.boostPad.offset) < seg.boostPad.width) {
      if (kart.boostPadCooldown <= 0) {
        kart.boostPadCooldown = 0.55;
        this.applyBoost(kart, 2, 1.15);
        kart.justHitPad = true;
      }
    }
    if (kart.boostPadCooldown > 0) kart.boostPadCooldown = Math.max(0, kart.boostPadCooldown - dt);

    // Exhaust / anim clock
    kart.animTime += dt * (0.7 + speedRatio * 1.4);
    kart.prevZ = prevZ;
    kart.offRoad = offRoad;
  },

  applyBoost(kart, tier, baseDur) {
    const dur = baseDur * kart.racer.stats.boostBonus;
    kart.boostTimer = Math.max(kart.boostTimer, dur);
    kart.boostTier = Math.max(kart.boostTier, tier);
    kart.boostCount = (kart.boostCount || 0) + 1;
  }
};
