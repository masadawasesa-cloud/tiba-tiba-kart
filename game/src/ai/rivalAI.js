/* Tiba-tiba Kart — AI rival driving, corner drifting & automatic item usage */
window.TTK = window.TTK || {};

window.TTK.rivalAI = {
  buildInput(kart, seg, karts, hazards, dt) {
    // Desired racing line shifts slightly inside corners & dodges hazards
    let targetX = kart.aiLane;
    const curve = seg.curve || 0;
    if (Math.abs(curve) > 1.4) {
      targetX = curve > 0 ? Math.max(-0.65, kart.aiLane - 0.35) : Math.min(0.65, kart.aiLane + 0.35);
    }

    // Dodge nearby oil slicks
    for (let i = 0; i < hazards.length; i++) {
      const hz = hazards[i];
      if (Math.abs(hz.z - kart.z) < 1200 && Math.abs(hz.x - kart.x) < 0.35) {
        targetX = hz.x > 0 ? -0.55 : 0.55;
        break;
      }
    }

    // Subtle weaving variance
    kart.aiLaneTimer -= dt;
    if (kart.aiLaneTimer <= 0) {
      kart.aiLaneTimer = 1.8 + Math.random() * 2.2;
      kart.aiLane = (Math.random() * 1.15) - 0.575;
    }

    const diff = targetX - kart.x;
    const wantDrift = Math.abs(curve) > 2.3 && kart.speed > kart.racer.stats.maxSpeed * 0.65;

    return {
      accel: true,
      brake: false,
      left: diff < -0.08,
      right: diff > 0.08,
      drift: wantDrift,
      item: !!kart.item && kart.aiItemDelay <= 0
    };
  }
};
