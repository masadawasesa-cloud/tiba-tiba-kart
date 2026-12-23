/* Tiba-tiba Kart — Collisions, pickups, projectiles, traps & Bram's Iron Bumper */
window.TTK = window.TTK || {};

window.TTK.collisions = {
  /** Handles kart-vs-kart bumps, crate/coin pickups, and active hazards/projectiles. */
  step(karts, track, hazards, projectiles, fx, sound, eventState, dt) {
    const segLen = window.TTK.ROAD_CONFIG.segmentLength;
    const trackLen = track.trackLength;
    const numSegs = track.segments.length;

    // Update pickup respawns
    for (let i = 0; i < numSegs; i++) {
      const ps = track.segments[i].pickups;
      for (let j = 0; j < ps.length; j++) {
        if (ps[j].respawnTimer > 0) ps[j].respawnTimer = Math.max(0, ps[j].respawnTimer - dt);
      }
    }

    // 1. Kart-vs-Pickup (Crates & Coins)
    for (let k = 0; k < karts.length; k++) {
      const kart = karts[k];
      const segIdx = ((Math.floor(kart.z / segLen) % numSegs) + numSegs) % numSegs;
      for (let d = -1; d <= 1; d++) {
        const seg = track.segments[(segIdx + d + numSegs) % numSegs];
        for (let p = 0; p < seg.pickups.length; p++) {
          const item = seg.pickups[p];
          if (item.respawnTimer > 0) continue;
          if (Math.abs(kart.x - item.offset) < 0.28) {
            if (item.type === "coin") {
              item.respawnTimer = 8.0;
              const gain = (eventState && eventState.type === "doubleCoins") ? 2 : 1;
              kart.coins = Math.min(10, kart.coins + gain);
              kart.totalCoins = (kart.totalCoins || 0) + gain;
              if (kart.isPlayer) {
                sound.coin();
                if (kart.coins === 10 && gain > 0) fx.callout("JUICED 10 KOIN!", "#ffd83d");
              }
            } else if (item.type === "crate") {
              item.respawnTimer = 4.5;
              if (!kart.item && !kart.rouletteTimer) {
                kart.rouletteTimer = 0.72;
                kart.pendingItem = window.TTK.pickRandomItem(kart.rank || 2);
                if (kart.isPlayer) sound.crate();
              }
            }
          }
        }
      }
    }

    // 2. Kart-vs-Kart bumps (respecting Bram's Iron Bumper & Warp/Shield)
    for (let i = 0; i < karts.length; i++) {
      for (let j = i + 1; j < karts.length; j++) {
        const a = karts[i];
        const b = karts[j];
        let dz = Math.abs(a.z - b.z);
        dz = Math.min(dz, trackLen - dz);
        const dx = Math.abs(a.x - b.x);
        if (dz < 210 && dx < 0.31) {
          const pushDir = (a.x <= b.x) ? -1 : 1;
          const aHeavy = a.racer.id === "bram" || a.warpTimer > 0 || a.shieldTimer > 0;
          const bHeavy = b.racer.id === "bram" || b.warpTimer > 0 || b.shieldTimer > 0;

          if (a.warpTimer > 0 && b.warpTimer <= 0) {
            this.hitKart(b, fx, sound, "TABRAK WARP!");
          } else if (b.warpTimer > 0 && a.warpTimer <= 0) {
            this.hitKart(a, fx, sound, "TABRAK WARP!");
          } else if (aHeavy && !bHeavy) {
            b.x -= pushDir * 0.24;
            b.speed *= 0.84;
            if (a.isPlayer || b.isPlayer) { sound.bump(); fx.shake(4); }
          } else if (bHeavy && !aHeavy) {
            a.x += pushDir * 0.24;
            a.speed *= 0.84;
            if (a.isPlayer || b.isPlayer) { sound.bump(); fx.shake(4); }
          } else {
            a.x += pushDir * 0.14;
            b.x -= pushDir * 0.14;
            if (a.isPlayer || b.isPlayer) sound.bump();
          }
          a.x = Math.max(-1.75, Math.min(1.75, a.x));
          b.x = Math.max(-1.75, Math.min(1.75, b.x));
        }
      }
    }

    // 3. Projectiles (Rocket Chili & Pineapple Bomb)
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) { projectiles.splice(i, 1); continue; }

      // Optional homing when Juiced
      if (pr.homing) {
        let best = null;
        let bestDist = 4600;
        for (let k = 0; k < karts.length; k++) {
          const target = karts[k];
          if (target.id === pr.ownerId) continue;
          let d = (target.z - pr.z + trackLen) % trackLen;
          if (d > 50 && d < bestDist) { bestDist = d; best = target; }
        }
        if (best) {
          pr.x += (best.x - pr.x) * Math.min(1, dt * 5.2);
        }
      }

      pr.z = (pr.z + pr.speed * dt + trackLen) % trackLen;

      // Hit check
      let hit = false;
      for (let k = 0; k < karts.length; k++) {
        const target = karts[k];
        if (target.id === pr.ownerId && pr.life > pr.maxLife - 0.35) continue;
        let dz = Math.abs(target.z - pr.z);
        dz = Math.min(dz, trackLen - dz);
        const radX = pr.radius || 0.32;
        if (dz < 210 && Math.abs(target.x - pr.x) < radX) {
          this.hitKart(target, fx, sound, pr.type === "bomb" ? "DUARR!" : "KENA ROKET!");
          hit = true;
          break;
        }
      }
      if (hit) projectiles.splice(i, 1);
    }

    // 4. Hazards (Oil slick / banana)
    for (let i = hazards.length - 1; i >= 0; i--) {
      const hz = hazards[i];
      hz.life -= dt;
      if (hz.life <= 0) { hazards.splice(i, 1); continue; }
      for (let k = 0; k < karts.length; k++) {
        const target = karts[k];
        if (target.id === hz.ownerId && hz.life > hz.maxLife - 0.8) continue;
        let dz = Math.abs(target.z - hz.z);
        dz = Math.min(dz, trackLen - dz);
        if (dz < 160 && Math.abs(target.x - hz.x) < 0.28) {
          this.hitKart(target, fx, sound, "KEPELESET!");
          hazards.splice(i, 1);
          break;
        }
      }
    }
  },

  hitKart(kart, fx, sound, label) {
    if (kart.invulnTimer > 0 || kart.warpTimer > 0) return;

    // Bubble shield absorbs 1 hit!
    if (kart.shieldTimer > 0) {
      kart.shieldTimer = 0;
      kart.invulnTimer = 0.7;
      if (kart.isPlayer) {
        sound.bump();
        fx.callout("TANGKIS!", "#33d6ff");
        fx.flash("#33d6ff", 0.14);
      }
      return;
    }

    // Bram passive: free Iron Bumper ignore once per lap!
    if (kart.bumperShield > 0) {
      kart.bumperShield -= 1;
      kart.invulnTimer = 0.85;
      if (kart.isPlayer) {
        sound.bump();
        fx.callout("BUMPER BESI!", "#c9daf2");
        fx.shake(6);
      }
      return;
    }

    // Apply spinout & dramatic feedback
    kart.spinTimer = 1.15;
    kart.invulnTimer = 2.0;
    kart.flashTimer = 0.18;
    kart.boostTimer = 0;
    kart.speed *= 0.42;
    if (kart.isPlayer) {
      sound.hit();
      fx.hitStop(0.06);
      fx.shake(14);
      fx.flash("#ff4433", 0.20);
      fx.callout(label || "TERKENA!", "#ff6655");
    }
  }
};
