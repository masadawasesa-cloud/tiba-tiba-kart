/* Tiba-tiba Kart — Arcade HUD: rank, lap, speed, drift meter, coins, item slot, minimap, 3-2-1-GO */
window.TTK = window.TTK || {};

window.TTK.hudRenderer = {
  ordinals: ["1ST", "2ND", "3RD", "4TH"],

  draw(ctx, width, height, state) {
    const { player, karts, track, countdown, eventState, lapBanner, time } = state;
    const laps = window.TTK.ROAD_CONFIG.laps;

    ctx.save();

    // 1. Top-Left: Position Badge + Lap Pill
    const rankIdx = Math.max(0, Math.min(3, (player.rank || 1) - 1));
    const rankCols = ["#ffd93b", "#dbe6f5", "#ff9e5e", "#9cb1c9"];

    // Rank badge backdrop
    this.roundRect(ctx, 22, 20, 128, 86, 18, "rgba(12, 20, 40, 0.78)", rankCols[rankIdx], 3);
    ctx.font = "900 50px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#081020";
    ctx.strokeText(this.ordinals[rankIdx], 86, 62);
    ctx.fillStyle = rankCols[rankIdx];
    ctx.fillText(this.ordinals[rankIdx], 86, 62);

    // Lap pill
    this.roundRect(ctx, 162, 24, 152, 42, 14, "rgba(12, 20, 40, 0.76)", "rgba(255,255,255,0.28)", 2);
    ctx.font = "800 22px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#b8d0f2";
    ctx.fillText("LAP", 178, 46);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${Math.min(laps, player.lap)} / ${laps}`, 300, 46);

    // Coins pill (glows gold at 10 JUICED!)
    const juiced = player.coins >= 10;
    this.roundRect(
      ctx, 162, 72, 152, 34, 12,
      juiced ? "rgba(120, 74, 0, 0.88)" : "rgba(12, 20, 40, 0.76)",
      juiced ? "#ffd93b" : "rgba(255, 217, 59, 0.55)",
      2
    );
    ctx.fillStyle = "#ffd93b";
    ctx.beginPath();
    ctx.arc(182, 89, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "900 18px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = juiced ? "#fff29e" : "#ffffff";
    ctx.fillText(juiced ? `${player.coins} JUICED` : `${player.coins} / 10`, 199, 90);

    // 2. Top-Center: Item Roulette Slot (custom canvas vector icons — zero OS emojis!)
    const slotX = width / 2 - 44;
    const slotY = 18;
    const itemBorder = juiced ? "#ffd93b" : "rgba(255,255,255,0.65)";
    this.roundRect(ctx, slotX, slotY, 88, 88, 20, "rgba(12, 20, 40, 0.82)", itemBorder, juiced ? 4 : 3);
    if (player.rouletteTimer > 0) {
      const keys = Object.keys(window.TTK.ITEMS);
      const pick = window.TTK.ITEMS[keys[Math.floor(time * 16) % keys.length]];
      window.TTK.spriteRenderer.drawItemIcon(ctx, pick.id, width / 2, slotY + 44, 54);
    } else if (player.item) {
      const info = window.TTK.ITEMS[player.item];
      window.TTK.spriteRenderer.drawItemIcon(ctx, info.id, width / 2, slotY + 39, 54);
      ctx.font = "800 10px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = juiced ? "#ffd93b" : "#dce8fa";
      ctx.fillText(juiced ? "JUICED [E]" : "[E / ENTER]", width / 2, slotY + 76);
    } else {
      ctx.font = "700 12px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(210, 224, 245, 0.5)";
      ctx.fillText("ITEM", width / 2, slotY + 46);
    }

    // 3. Top-Right: Minimap + Race Time
    this.drawMinimap(ctx, width - 166, 22, 144, 108, track, karts, player);

    const mins = Math.floor(player.raceTime / 60);
    const secs = Math.floor(player.raceTime % 60);
    const ms = Math.floor((player.raceTime % 1) * 100);
    const tStr = `${mins}:${String(secs).padStart(2, "0")}.${String(ms).padStart(2, "0")}`;
    this.roundRect(ctx, width - 166, 138, 144, 30, 10, "rgba(12, 20, 40, 0.72)", "rgba(255,255,255,0.22)", 1.5);
    ctx.font = "800 16px 'Trebuchet MS', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8f2ff";
    ctx.fillText(tStr, width - 94, 154);

    // 4. Bottom-Right: Speedometer + Clear 3-Tier Drift Charge Meter!
    const kmh = Math.max(0, Math.round(player.speed * 0.54));
    this.roundRect(ctx, width - 232, height - 118, 210, 96, 18, "rgba(12, 20, 40, 0.82)", "rgba(255,255,255,0.30)", 2);
    ctx.font = "900 46px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillStyle = player.boostTimer > 0 || player.warpTimer > 0 ? "#4ce8ff" : "#ffffff";
    ctx.fillText(`${kmh}`, width - 88, height - 74);
    ctx.font = "800 16px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#9bb8df";
    ctx.fillText("KM/H", width - 80, height - 64);

    // Prominent 3-tier Drift Charge bar (MINI orange / SUPER cyan / ULTRA magenta)
    const barX = width - 216, barY = height - 46, barW = 178, barH = 16;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    this.roundRectPath(ctx, barX, barY, barW, barH, 8);
    ctx.fill();

    if (player.drifting && player.driftCharge > 0) {
      const pct = Math.min(1, player.driftCharge / 2.65);
      const col = player.driftTier >= 3 ? "#e05cff" : player.driftTier === 2 ? "#30d6ff" : "#ff9b1a";
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = player.driftTier > 0 ? 12 : 4;
      ctx.fillStyle = col;
      this.roundRectPath(ctx, barX, barY, Math.max(10, barW * pct), barH, 8);
      ctx.fill();
      ctx.restore();
    } else if (player.boostTimer > 0 || player.warpTimer > 0) {
      ctx.fillStyle = player.warpTimer > 0 ? "#ff66ee" : "#3bf5ff";
      this.roundRectPath(ctx, barX, barY, barW * Math.min(1, (player.boostTimer || player.warpTimer) / 1.5), barH, 8);
      ctx.fill();
    }

    // Tier divider notches (MINI / SUPER / ULTRA thresholds)
    ctx.fillStyle = "rgba(8, 16, 32, 0.85)";
    ctx.fillRect(barX + barW * 0.25 - 1, barY, 2, barH);
    ctx.fillRect(barX + barW * 0.56 - 1, barY, 2, barH);

    // Crisp tier label underneath bar
    ctx.font = "900 10px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "center";
    if (player.drifting && player.driftTier > 0) {
      const tLbl = player.driftTier >= 3 ? "ULTRA TURBO!" : player.driftTier === 2 ? "SUPER TURBO!" : "MINI-TURBO!";
      ctx.fillStyle = player.driftTier >= 3 ? "#f199ff" : player.driftTier === 2 ? "#80f0ff" : "#ffcf70";
      ctx.fillText(tLbl, barX + barW / 2, barY + barH + 10);
    } else {
      ctx.fillStyle = "rgba(180, 204, 238, 0.7)";
      ctx.fillText("MINI · SUPER · ULTRA", barX + barW / 2, barY + barH + 10);
    }

    // 5. Bottom-Left: Active Racer & Passive pill (100% zero OS emoji — canvas shield icon!)
    const r = player.racer;
    this.roundRect(ctx, 22, height - 74, 250, 52, 14, "rgba(12, 20, 40, 0.76)", r.accent, 2);
    ctx.font = "900 17px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = r.accentSoft;
    ctx.fillText(`${r.name.toUpperCase()} · ${r.passiveName}`, 36, height - 54);
    ctx.font = "700 12px 'Trebuchet MS', system-ui, sans-serif";
    if (player.bumperShield > 0) {
      // Tiny vector shield badge
      ctx.fillStyle = "#4ce8ff";
      ctx.beginPath();
      ctx.moveTo(41, height - 41);
      ctx.lineTo(47, height - 39);
      ctx.lineTo(46, height - 32);
      ctx.lineTo(41, height - 29);
      ctx.lineTo(36, height - 32);
      ctx.lineTo(35, height - 39);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#b8f4ff";
      ctx.fillText("Perisai Bumper Siap", 53, height - 35);
    } else {
      ctx.fillStyle = player.offRoad ? "#ffb05c" : "rgba(220, 232, 250, 0.85)";
      ctx.fillText(player.offRoad ? "OFF-ROAD" : "A/D · SPACE Drift · E Item", 36, height - 35);
    }

    // 6. Active "TIBA-TIBA!" surprise twist banner
    if (eventState && eventState.timer > 0) {
      this.roundRect(ctx, width / 2 - 180, 118, 360, 40, 14, "rgba(204, 34, 102, 0.88)", "#ffd93b", 2.5);
      ctx.font = "900 18px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff5a8";
      ctx.fillText(`TIBA-TIBA! ${eventState.label}`, width / 2, 139);
    }

    // 7. Lap Banner ("FINAL LAP!" / "LAP 2")
    if (lapBanner && lapBanner.timer > 0) {
      ctx.save();
      const a = Math.min(1, lapBanner.timer * 2);
      ctx.globalAlpha = a;
      ctx.font = "900 58px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#081020";
      ctx.strokeText(lapBanner.text, width / 2, height * 0.28);
      ctx.fillStyle = lapBanner.color || "#ffd93b";
      ctx.fillText(lapBanner.text, width / 2, height * 0.28);
      ctx.restore();
    }

    // 8. Dramatic 3 - 2 - 1 - GO! Countdown Lights (sleek compact horizontal bar cleanly above the gantry!)
    if (countdown && countdown.active) {
      const val = countdown.display;
      const isGo = val === "GO!";
      const boxW = isGo ? 256 : 236;
      const boxH = 66;
      const bx = width / 2 - boxW / 2;
      const by = 118;
      this.roundRect(ctx, bx, by, boxW, boxH, 20, "rgba(10, 16, 34, 0.90)", isGo ? "#39ff88" : "#ffd93b", 4);

      // 3 traffic lights on left side of pill
      for (let i = 0; i < 3; i++) {
        const lx = bx + 32 + i * 32;
        const ly = by + boxH / 2;
        const lit = isGo || (3 - i) >= countdown.step;
        ctx.fillStyle = isGo ? "#2cff88" : (lit ? "#ff3b30" : "#2b3348");
        ctx.beginPath();
        ctx.arc(lx, ly, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = "900 44px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isGo ? "#39ff88" : "#ffd93b";
      ctx.fillText(val, bx + boxW - (isGo ? 64 : 52), by + boxH / 2 + 2);
    }

    ctx.restore();
  },

  drawMinimap(ctx, x, y, w, h, track, karts, player) {
    this.roundRect(ctx, x, y, w, h, 14, "rgba(12, 20, 40, 0.78)", "rgba(255,255,255,0.32)", 2);
    const pts = track.minimapPoints;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rad = Math.min(w, h) * 0.37;
    const numSegs = track.segments.length;
    const segLen = window.TTK.ROAD_CONFIG.segmentLength;

    if (pts && pts.length > 4) {
      // Dark outer casing
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(6, 10, 20, 0.9)";
      ctx.lineWidth = 9;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) {
        const px = cx + pts[i].x * rad;
        const py = cy + pts[i].y * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Crisp inner asphalt ribbon
      ctx.strokeStyle = "rgba(224, 236, 255, 0.85)";
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Checkered start/finish marker at segment 11
      const sPt = pts[11 % pts.length];
      ctx.fillStyle = "#ffd93b";
      ctx.strokeStyle = "#081020";
      ctx.lineWidth = 1.5;
      ctx.fillRect(cx + sPt.x * rad - 4, cy + sPt.y * rad - 4, 8, 8);
      ctx.strokeRect(cx + sPt.x * rad - 4, cy + sPt.y * rad - 4, 8, 8);

      // Rival & player dots placed accurately on circuit polyline
      for (let i = 0; i < karts.length; i++) {
        const k = karts[i];
        const si = ((Math.floor(k.z / segLen) % numSegs) + numSegs) % numSegs;
        const pt = pts[si % pts.length];
        const px = cx + pt.x * rad;
        const py = cy + pt.y * rad;
        ctx.fillStyle = k.racer.accent;
        ctx.strokeStyle = k.isPlayer ? "#ffffff" : "#081020";
        ctx.lineWidth = k.isPlayer ? 2.6 : 1.4;
        ctx.beginPath();
        ctx.arc(px, py, k.isPlayer ? 6.2 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  },

  roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  },

  roundRect(ctx, x, y, w, h, r, fill, stroke, lw) {
    this.roundRectPath(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
};
