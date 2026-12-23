/* Tiba-tiba Kart — Core kart physics, anti-stuck recovery, hills, rain slip & off-road drag */
window.TTK = window.TTK || {};

window.TTK.kartPhysics = {
  /** Updates velocity, steering, road curve push, off-road drag, anti-stuck, and Z/lap tracking. */
  step(kart, input, seg, trackLength, dt, eventState, isAttract) {
    const stats = kart.racer.stats;
    const scaleZ = 42; // maps km/h-ish speed units onto pseudo-3D world Z units/sec
    const coinBonus = 1 + Math.min(10, kart.coins) * 0.012; // +12% top speed at 10 coins!
    const evType = eventState && eventState.timer > 0 ? eventState.type : null;
    const eventBoost = evType === "globalBoost" ? 1.20 : (evType === "nitroParty" ? 1.12 : 1.0);
    const isRain = evType === "rain";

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
      ? Math.max(0.55, stats.offroadResist * 0.68)
      : 1.0;

    // Gentle per-kart AI micro pace factor so pack never looks robotic
    const paceMult = kart.isPlayer ? 1.0 : (kart.aiPaceMult || 1.0);
    const topSpeed = stats.maxSpeed * coinBonus * boostMult * offPenalty * eventBoost * (kart.rubberMult || 1.0) * paceMult;
    const accel = stats.accel * (boostMult > 1 ? 2.4 : 1.0) * (kart.rubberMult || 1.0) * (isRain ? 0.88 : 1.0);

    // Forward / Reverse throttle (coasting settles cleanly to 0, never drives backwards!)
    if (kart.boostTimer > 0 || kart.warpTimer > 0) {
      kart.speed = Math.min(topSpeed, kart.speed + accel * 2.1 * dt);
    } else if (input.accel) {
      kart.speed += accel * dt;
    } else if (input.brake) {
      kart.speed -= stats.accel * 1.45 * dt;
    } else {
      const coastDrag = stats.accel * (isRain ? 0.36 : 0.55) * dt;
      if (kart.speed > 0) kart.speed = Math.max(0, kart.speed - coastDrag);
      else if (kart.speed < 0) kart.speed = Math.min(0, kart.speed + coastDrag);
    }

    // Clamp speeds
    const maxReverse = -45;
    kart.speed = Math.max(maxReverse, Math.min(topSpeed, kart.speed));
    if (offRoad && kart.boostTimer <= 0 && kart.warpTimer <= 0 && kart.speed > topSpeed) {
      kart.speed -= 240 * dt;
    }

    // Steering + centrifugal corner pull (slightly looser grip during Rain!)
    const speedRatio = Math.max(0, Math.min(1.2, Math.abs(kart.speed) / stats.maxSpeed));
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const gripFactor = isRain ? 0.84 : 1.0;

    let dx = 0;
    if (kart.drifting) {
      const driftPush = kart.driftDir * (1.28 + steerInput * kart.driftDir * 0.55) * stats.handling * (isRain ? 1.12 : 1.0);
      dx = driftPush * (0.65 + speedRatio * 0.72) * dt;
      kart.steerVisual = kart.driftDir;
    } else {
      dx = steerInput * 1.85 * stats.handling * gripFactor * (0.35 + speedRatio * 0.85) * dt;
      kart.steerVisual = steerInput;
    }

    const curvePull = (seg.curve || 0) * speedRatio * speedRatio * (isRain ? 0.36 : 0.27) * dt;
    kart.x += dx - curvePull;
    kart.x = Math.max(-1.42, Math.min(1.42, kart.x));

    // #1 ANTI-STUCK: detect stalled kart stuck off-road and gently nudge back onto asphalt!
    kart.justRecovered = false;
    if (!isAttract && kart.hasStarted && offRoad && kart.speed < 34) {
      kart.stuckTimer = (kart.stuckTimer || 0) + dt;
      if (kart.stuckTimer > 0.65) {
        kart.x += (kart.x > 0 ? -0.62 : 0.62);
        kart.x = Math.max(-0.78, Math.min(0.78, kart.x));
        kart.speed = Math.max(kart.speed, 95);
        kart.stuckTimer = 0;
        kart.flashTimer = 0.22;
        kart.justRecovered = true;
      }
    } else {
      kart.stuckTimer = Math.max(0, (kart.stuckTimer || 0) - dt * 2.5);
    }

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
