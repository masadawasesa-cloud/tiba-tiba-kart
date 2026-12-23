/* Tiba-tiba Kart — Smarter AI: overtaking, boost-pad/crate seeking, pace variance & rank-based item use */
window.TTK = window.TTK || {};

window.TTK.rivalAI = {
  buildInput(kart, seg, track, karts, hazards, dt) {
    let targetX = kart.aiLane;
    const curve = seg.curve || 0;
    const segLen = window.TTK.ROAD_CONFIG.segmentLength;
    const numSegs = track.segments.length;
    const trackLen = track.trackLength;
    const curIdx = ((Math.floor(kart.z / segLen) % numSegs) + numSegs) % numSegs;

    // 1. Corner apex line
    if (Math.abs(curve) > 1.3) {
      targetX = curve > 0 ? Math.max(-0.68, kart.aiLane - 0.36) : Math.min(0.68, kart.aiLane + 0.36);
    }

    // 2. Look ahead 2..6 segments for boost pads & active Bounty Crates
    let seeking = false;
    for (let step = 2; step <= 6; step++) {
      const ahead = track.segments[(curIdx + step) % numSegs];
      if (ahead.boostPad) {
        targetX = ahead.boostPad.offset;
        seeking = true;
        break;
      }
      if (!kart.item && !kart.rouletteTimer && ahead.pickups && ahead.pickups.length > 0) {
        for (let p = 0; p < ahead.pickups.length; p++) {
          const pk = ahead.pickups[p];
          if (pk.type === "crate" && pk.respawnTimer <= 0) {
            targetX = pk.offset;
            seeking = true;
            break;
          }
        }
        if (seeking) break;
      }
    }

    // 3. Overtake slower karts directly ahead
    let rivalCloseAhead = false;
    for (let i = 0; i < karts.length; i++) {
      const o = karts[i];
      if (o.id === kart.id) continue;
      const relZ = ((o.z - kart.z) % trackLen + trackLen) % trackLen;
      if (relZ > 120 && relZ < 1700 && Math.abs(o.x - kart.x) < 0.38) {
        rivalCloseAhead = true;
        if (relZ < 1250) {
          targetX = o.x > 0 ? Math.max(-0.78, o.x - 0.54) : Math.min(0.78, o.x + 0.54);
        }
      }
    }

    // 4. Dodge nearby oil slicks (highest safety priority)
    for (let i = 0; i < hazards.length; i++) {
      const hz = hazards[i];
      const relZ = ((hz.z - kart.z) % trackLen + trackLen) % trackLen;
      if (relZ > 40 && relZ < 1400 && Math.abs(hz.x - kart.x) < 0.36) {
        targetX = hz.x > 0 ? -0.62 : 0.62;
        break;
      }
    }

    // 5. Gentle lane & micro speed variance
    kart.aiLaneTimer -= dt;
    if (kart.aiLaneTimer <= 0) {
      kart.aiLaneTimer = 1.6 + Math.random() * 2.0;
      kart.aiLane = (Math.random() * 1.1) - 0.55;
      kart.aiPaceMult = 0.96 + Math.random() * 0.08;
    }

    // 6. Smart rank-aware item usage
    let wantItem = false;
    if (kart.item && kart.aiItemDelay <= 0) {
      if (kart.item === "rocket" || kart.item === "bomb") {
        wantItem = rivalCloseAhead || kart.aiItemDelay < -1.8;
      } else if (kart.item === "shield") {
        wantItem = (kart.rank <= 2) || kart.aiItemDelay < -1.2;
      } else if (kart.item === "turbo" || kart.item === "warp") {
        wantItem = Math.abs(curve) < 2.2 || kart.aiItemDelay < -1.0;
      } else if (kart.item === "slick") {
        wantItem = kart.rank <= 3;
      } else {
        wantItem = true;
      }
    }

    const diff = targetX - kart.x;
    const wantDrift = Math.abs(curve) > 2.2 && kart.speed > kart.racer.stats.maxSpeed * 0.65;

    return {
      accel: true,
      brake: false,
      left: diff < -0.07,
      right: diff > 0.07,
      drift: wantDrift,
      item: wantItem
    };
  }
};
