// Contact and pickups: item crates, coins, kart-vs-kart bumps,
// roadside props, projectiles (rockets/bombs) and dropped hazards.
// hitKart is the shared "you got hit" routine — shields absorb it,
// otherwise the kart spins out and sheds coins.
window.TTK = window.TTK || {};

(function () {
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Signed shortest z-distance from a to b on the looping track.
  function wrapDz(a, b, trackLength) {
    let dz = b - a;
    if (dz > trackLength / 2) dz -= trackLength;
    if (dz < -trackLength / 2) dz += trackLength;
    return dz;
  }

  function segmentIndexAt(z, segLen, numSegs) {
    return ((Math.floor(z / segLen) % numSegs) + numSegs) % numSegs;
  }

  window.TTK.collisions = {
    hitKart(kart, fx, sound, label) {
      if (kart.invulnTimer > 0 || kart.warpTimer > 0) return false;

      if (kart.shieldTimer > 0) {
        kart.shieldTimer = 0;
        kart.invulnTimer = 1.2;
        kart.flashTimer = 0.35;
        if (kart.isPlayer) {
          fx.callout("PERISAI MENAHAN!", "#7ce8ff");
          sound.bump();
        }
        return false;
      }

      if (kart.bumperShield > 0) {
        kart.bumperShield -= 1;
        kart.invulnTimer = 1.2;
        kart.flashTimer = 0.35;
        kart.speed *= 0.85;
        if (kart.isPlayer) {
          fx.callout("BEMPER MENAHAN!", "#7ce8ff");
          sound.bump();
          fx.shake(4);
        }
        return false;
      }

      kart.spinTimer = 1.15;
      kart.invulnTimer = 1.7;
      kart.flashTimer = 0.5;
      kart.speed *= 0.32;
      kart.drifting = false;
      kart.driftCharge = 0;
      kart.driftTier = 0;
      kart.coins = Math.max(0, kart.coins - 3);
      if (kart.isPlayer) {
        fx.callout(label || "KENA!", "#ff5544");
        fx.shake(11);
        fx.flash("#ff5544", 0.18);
        fx.hitStop(0.05);
        sound.hit();
      }
      return true;
    },

    step(karts, track, hazards, projectiles, fx, sound, eventState, dt) {
      const segLen = window.TTK.ROAD_CONFIG.segmentLength;
      const segments = track.segments;
      const numSegs = segments.length;
      const trackLength = track.trackLength;
      const doubleCoins = eventState && eventState.type === "doubleCoins" &&
        eventState.timer > 0;

      // Pickup respawn clocks.
      for (let i = 0; i < numSegs; i++) {
        const pickups = segments[i].pickups;
        for (let p = 0; p < pickups.length; p++) {
          if (pickups[p].respawnTimer > 0) {
            pickups[p].respawnTimer = Math.max(0, pickups[p].respawnTimer - dt);
          }
        }
      }

      // --- Pickups and roadside props, per kart ---
      for (let k = 0; k < karts.length; k++) {
        const kart = karts[k];
        const seg = segments[segmentIndexAt(kart.z, segLen, numSegs)];

        for (let p = 0; p < seg.pickups.length; p++) {
          const pickup = seg.pickups[p];
          if (pickup.respawnTimer > 0) continue;
          if (Math.abs(kart.x - pickup.offset) > 0.36) continue;
          if (pickup.type === "coin") {
            pickup.respawnTimer = 7;
            kart.coins = Math.min(10, kart.coins + (doubleCoins ? 2 : 1));
            kart.totalCoins += doubleCoins ? 2 : 1;
            if (kart.isPlayer) sound.coin();
          } else if (pickup.type === "crate") {
            if (kart.item || kart.rouletteTimer > 0) continue;
            pickup.respawnTimer = 5;
            kart.pendingItem = window.TTK.pickRandomItem(kart.rank || 2);
            kart.rouletteTimer = 0.9;
            if (kart.isPlayer) sound.crate();
          }
        }

        // Props live outside the curb; only a kart that has wandered
        // off-road can reach one. Bounce it back toward the tarmac.
        if (Math.abs(kart.x) > 1.15 && kart.speed > 60) {
          for (let s = 0; s < seg.sprites.length; s++) {
            const prop = seg.sprites[s];
            if (Math.abs(prop.offset) < 1.4) continue;
            if (Math.abs(kart.x - prop.offset) < 0.3) {
              kart.x = prop.offset + (kart.x < prop.offset ? -0.32 : 0.32);
              kart.x = clamp(kart.x, -2.6, 2.6);
              kart.speed *= 0.52;
              if (kart.isPlayer) {
                sound.bump();
                fx.shake(6);
              }
              break;
            }
          }
        }
      }

      // --- Kart vs kart: shove apart, heavier kart keeps its speed ---
      for (let i = 0; i < karts.length; i++) {
        for (let j = i + 1; j < karts.length; j++) {
          const a = karts[i];
          const b = karts[j];
          const dz = wrapDz(a.z, b.z, trackLength);
          if (Math.abs(dz) > 280) continue;
          const dx = b.x - a.x;
          if (Math.abs(dx) > 0.38) continue;

          const pushDir = dx >= 0 ? 1 : -1;
          const overlap = (0.38 - Math.abs(dx)) / 2;
          a.x = clamp(a.x - pushDir * overlap, -2.6, 2.6);
          b.x = clamp(b.x + pushDir * overlap, -2.6, 2.6);

          const wa = a.racer.stats.weight || 1;
          const wb = b.racer.stats.weight || 1;
          const closing = Math.abs(a.speed - b.speed);
          if (closing > 25) {
            // Rear-ender pays: the faster kart scrubs speed, scaled
            // by how much lighter it is than the kart it hit.
            if (a.speed > b.speed) a.speed -= closing * 0.45 * (wb / (wa + wb)) * 2 * 0.5;
            else b.speed -= closing * 0.45 * (wa / (wa + wb)) * 2 * 0.5;
            if (a.isPlayer || b.isPlayer) {
              sound.bump();
              fx.shake(4);
            }
          }
        }
      }

      // --- Projectiles ---
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const proj = projectiles[i];
        proj.life -= dt;
        proj.z = ((proj.z + proj.speed * dt) % trackLength + trackLength) % trackLength;

        if (proj.homing) {
          // Steer toward the nearest rival ahead of the projectile.
          let best = null;
          let bestDz = 12000;
          for (let k = 0; k < karts.length; k++) {
            const kart = karts[k];
            if (kart.id === proj.ownerId) continue;
            const dz = wrapDz(proj.z, kart.z, trackLength);
            if (dz > 0 && dz < bestDz) {
              bestDz = dz;
              best = kart;
            }
          }
          if (best) {
            const steer = clamp(best.x - proj.x, -1, 1);
            proj.x = clamp(proj.x + steer * 2.4 * dt, -1.1, 1.1);
          }
        }

        let dead = proj.life <= 0;
        for (let k = 0; k < karts.length && !dead; k++) {
          const kart = karts[k];
          if (kart.id === proj.ownerId) continue;
          const dz = wrapDz(proj.z, kart.z, trackLength);
          if (Math.abs(dz) < 340 && Math.abs(kart.x - proj.x) < proj.radius + 0.24) {
            this.hitKart(kart, fx, sound,
              proj.type === "bomb" ? "KENA BOM!" : "KENA ROKET!");
            dead = true;
          }
        }
        // A bomb that runs out of fuse still bursts where it lies.
        if (!dead && proj.life <= 0 && proj.type === "bomb") dead = true;
        if (dead) projectiles.splice(i, 1);
      }

      // --- Dropped hazards (oil slicks) ---
      for (let i = hazards.length - 1; i >= 0; i--) {
        const hazard = hazards[i];
        hazard.life -= dt;
        if (hazard.life <= 0) {
          hazards.splice(i, 1);
          continue;
        }
        for (let k = 0; k < karts.length; k++) {
          const kart = karts[k];
          // The dropper is safe from its own slick for the first second.
          if (kart.id === hazard.ownerId && hazard.life > hazard.maxLife - 1) continue;
          const dz = wrapDz(hazard.z, kart.z, trackLength);
          if (Math.abs(dz) < 260 && Math.abs(kart.x - hazard.x) < 0.36) {
            if (this.hitKart(kart, fx, sound, "KEPELESET!")) {
              hazards.splice(i, 1);
            }
            break;
          }
        }
      }
    }
  };
})();
