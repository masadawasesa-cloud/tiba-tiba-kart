/* Tiba-tiba Kart — OutRun/CTR-style pseudo-3D scanline road & parallax renderer */
window.TTK = window.TTK || {};

window.TTK.trackRenderer = {
  project(p, camX, camY, camZ, camDepth, width, height, roadWidth) {
    p.camera.x = (p.world.x || 0) - camX;
    p.camera.y = (p.world.y || 0) - camY;
    p.camera.z = (p.world.z || 0) - camZ;
    p.screen.scale = camDepth / Math.max(1, p.camera.z);
    p.screen.x = Math.round((width / 2) + (p.screen.scale * p.camera.x * width / 2));
    p.screen.y = Math.round((height / 2) - (p.screen.scale * p.camera.y * height / 2));
    p.screen.w = Math.round((p.screen.scale * roadWidth * width / 2));
  },

  poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  },

  render(ctx, width, height, track, camera, karts, assets, hazards, projectiles, time, hitFx) {
    const cfg = window.TTK.ROAD_CONFIG;
    const def = track.def;
    const segs = track.segments;
    const numSegs = segs.length;
    const segLen = cfg.segmentLength;
    const trackLen = track.trackLength;

    // 1. Parallax Sky Horizon (mirror-tiled seamlessly so zero vertical seams appear!)
    const sky = assets.skies[def.skyKey];
    const horizonY = Math.round(height * 0.50 + camera.pitchOffset);
    ctx.fillStyle = def.skyTint;
    ctx.fillRect(0, 0, width, height);
    if (sky) {
      const skyW = Math.round(width * 1.25);
      const period = skyW * 2;
      const scrollX = ((-camera.skyOffset * 420) % period + period) % period;
      for (let tile = -2; tile <= 2; tile++) {
        const tx = Math.round(scrollX + tile * skyW);
        if (tx + skyW < -10 || tx > width + 10) continue;
        if (Math.abs(tile) % 2 === 1) {
          ctx.save();
          ctx.translate(tx + skyW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(sky, 0, horizonY - 410, skyW, 470);
          ctx.restore();
        } else {
          ctx.drawImage(sky, tx, horizonY - 410, skyW, 470);
        }
      }
    }

    // Ground backdrop beneath horizon
    ctx.fillStyle = def.groundFallback;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Subtle atmospheric fog band along horizon
    const fogGrad = ctx.createLinearGradient(0, horizonY - 48, 0, horizonY + 86);
    fogGrad.addColorStop(0, "rgba(255,255,255,0)");
    fogGrad.addColorStop(0.5, def.fogColor);
    fogGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, horizonY - 48, width, 134);

    // 2. Project visible road segments front-to-back
    const baseIdx = ((Math.floor(camera.z / segLen) % numSegs) + numSegs) % numSegs;
    const basePct = (((camera.z % segLen) + segLen) % segLen) / segLen;
    const baseSeg = segs[baseIdx];
    const camDepth = 1 / Math.tan(((camera.fov || cfg.fieldOfView) / 2) * Math.PI / 180);
    const camY = baseSeg.p1.world.y + (baseSeg.p2.world.y - baseSeg.p1.world.y) * basePct + cfg.cameraHeight;

    let maxY = height;
    let x = 0;
    let dx = -(baseSeg.curve * basePct);

    // Clear per-segment car bucket lists
    const drawList = [];
    for (let n = 0; n < cfg.drawDistance; n++) {
      const idx = (baseIdx + n) % numSegs;
      const seg = segs[idx];
      seg.clip = maxY;
      seg.cars.length = 0;

      const looped = idx < baseIdx;
      const camZ = camera.z - (looped ? trackLen : 0);

      this.project(seg.p1, camera.x * cfg.roadWidth - x, camY, camZ, camDepth, width, height, cfg.roadWidth);
      this.project(seg.p2, camera.x * cfg.roadWidth - x - dx, camY, camZ, camDepth, width, height, cfg.roadWidth);

      x += dx;
      dx += seg.curve;

      if (seg.p1.camera.z <= camDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
        continue;
      }

      const x1 = seg.p1.screen.x, y1 = seg.p1.screen.y, w1 = seg.p1.screen.w;
      const x2 = seg.p2.screen.x, y2 = seg.p2.screen.y, w2 = seg.p2.screen.w;
      const r1 = w1 / 8.5, r2 = w2 / 8.5;
      const l1 = w1 / 46, l2 = w2 / 46;

      // Grass / sand / snow shoulders with subtle texture flecks
      ctx.fillStyle = seg.color.grass;
      ctx.fillRect(0, y2, width, y1 - y2);
      if (seg.color.fleck && y1 - y2 >= 2 && idx % 2 === 0) {
        ctx.fillStyle = seg.color.fleck;
        ctx.fillRect(0, y2, Math.max(0, x2 - w2 - r2), (y1 - y2) * 0.45);
        ctx.fillRect(x2 + w2 + r2, y2, Math.max(0, width - (x2 + w2 + r2)), (y1 - y2) * 0.45);
      }

      // Rumble strips
      this.poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, seg.color.rumble);
      this.poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, seg.color.rumble);

      // Main asphalt
      this.poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.color.road);

      // Persistent asphalt rubber skid marks left behind during drifting!
      if (seg.skids && seg.skids.length > 0) {
        for (let sk = 0; sk < seg.skids.length; sk++) {
          const m = seg.skids[sk];
          const tw1 = w1 * 0.036;
          const tw2 = w2 * 0.036;
          const col = m.tier >= 3 ? "rgba(216, 77, 255, 0.55)"
            : m.tier === 2 ? "rgba(48, 214, 255, 0.48)"
            : "rgba(18, 20, 26, 0.55)";
          const lx1 = x1 + (m.x - 0.09) * w1, lx2 = x2 + (m.x - 0.09) * w2;
          const rx1 = x1 + (m.x + 0.09) * w1, rx2 = x2 + (m.x + 0.09) * w2;
          this.poly(ctx, lx1 - tw1, y1, lx1 + tw1, y1, lx2 + tw2, y2, lx2 - tw2, y2, col);
          this.poly(ctx, rx1 - tw1, y1, rx1 + tw1, y1, rx2 + tw2, y2, rx2 - tw2, y2, col);
        }
      }

      // Single start/finish checkered line directly beneath the TIBA-TIBA KART gantry (seg 11..12)
      if (idx === 11 || idx === 12) {
        const tiles = 10;
        for (let t = 0; t < tiles; t++) {
          const f0 = -1 + (t * 2) / tiles;
          const f1 = -1 + ((t + 1) * 2) / tiles;
          const col = (t + idx) % 2 === 0 ? "#ffffff" : "#1b1d24";
          this.poly(
            ctx,
            x1 + w1 * f0, y1, x1 + w1 * f1, y1,
            x2 + w2 * f1, y2, x2 + w2 * f0, y2,
            col
          );
        }
      } else if (seg.color.lane) {
        // Painted racing lane dashes
        const lw1 = w1 / 3;
        const lw2 = w2 / 3;
        this.poly(ctx, x1 - lw1 - l1, y1, x1 - lw1 + l1, y1, x2 - lw2 + l2, y2, x2 - lw2 - l2, y2, seg.color.lane);
        this.poly(ctx, x1 + lw1 - l1, y1, x1 + lw1 + l1, y1, x2 + lw2 + l2, y2, x2 + lw2 - l2, y2, seg.color.lane);
      }

      // Glowing animated Boost Pad
      if (seg.boostPad) {
        const bp = seg.boostPad;
        const pCenter1 = x1 + bp.offset * w1;
        const pCenter2 = x2 + bp.offset * w2;
        const bw1 = bp.width * w1;
        const bw2 = bp.width * w2;
        const pulse = (Math.floor(time * 12) + idx) % 3;
        const padCol = pulse === 0 ? "#00f6ff" : pulse === 1 ? "#ffd83d" : "#ff5ed4";
        this.poly(ctx, pCenter1 - bw1, y1, pCenter1 + bw1, y1, pCenter2 + bw2, y2, pCenter2 - bw2, y2, padCol);
      }

      // Distance haze blend
      if (n > cfg.drawDistance * 0.62) {
        const hazeAlpha = ((n - cfg.drawDistance * 0.62) / (cfg.drawDistance * 0.38)) * 0.42;
        ctx.fillStyle = def.fogColor.replace(/[\d.]+\)$/, `${hazeAlpha.toFixed(3)})`);
        ctx.fillRect(0, y2, width, y1 - y2);
      }

      drawList.push(seg);
      maxY = y2;
    }

    // Bucket karts, hazards, and projectiles by segment index
    for (let i = 0; i < karts.length; i++) {
      const k = karts[i];
      if (k.isPlayer) continue;
      const si = ((Math.floor(k.z / segLen) % numSegs) + numSegs) % numSegs;
      segs[si].cars.push({ kind: "kart", obj: k });
    }
    for (let i = 0; i < hazards.length; i++) {
      const hz = hazards[i];
      const si = ((Math.floor(hz.z / segLen) % numSegs) + numSegs) % numSegs;
      segs[si].cars.push({ kind: "hazard", obj: hz });
    }
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const si = ((Math.floor(pr.z / segLen) % numSegs) + numSegs) % numSegs;
      segs[si].cars.push({ kind: "projectile", obj: pr });
    }

    // 3. Draw roadside props, gantry arch, pickups, hazards, projectiles & rival karts back-to-front
    // Note: ALL billboard sizes derive from `sw` (projected road half-width in pixels)
    // so perspective matches the road polygons accurately at every distance!
    const sr = window.TTK.spriteRenderer;
    for (let i = drawList.length - 1; i >= 0; i--) {
      const seg = drawList[i];
      const sx = seg.p1.screen.x;
      const sy = seg.p1.screen.y;
      const sw = seg.p1.screen.w;
      if (sw < 6) continue;

      // Iconic Start/Finish overhead gantry arch on segment 11 (both posts framed symmetrically inside 1280x720!)
      if (seg.index === 11 && sw > 22 && sw < width * 1.45) {
        const postW = Math.max(12, sw * 0.11);
        const archH = Math.max(72, sw * 0.68);
        const leftX = sx - sw - postW;
        const rightX = sx + sw;
        if (sy - archH < seg.clip) {
          ctx.save();
          // Shadow stripe beneath posts
          ctx.fillStyle = "rgba(8, 12, 24, 0.35)";
          ctx.fillRect(leftX - 4, sy - 6, postW + 8, 10);
          ctx.fillRect(rightX - 4, sy - 6, postW + 8, 10);
          // Red & white striped gantry posts
          ctx.fillStyle = "#e83e36";
          ctx.fillRect(leftX, sy - archH, postW, archH);
          ctx.fillRect(rightX, sy - archH, postW, archH);
          ctx.fillStyle = "#ffffff";
          for (let st = 0; st < 3; st++) {
            const py = sy - archH * (0.22 + st * 0.24);
            ctx.fillRect(leftX, py, postW, archH * 0.10);
            ctx.fillRect(rightX, py, postW, archH * 0.10);
          }
          ctx.strokeStyle = "#111624";
          ctx.lineWidth = Math.max(2, postW * 0.08);
          ctx.strokeRect(leftX, sy - archH, postW, archH);
          ctx.strokeRect(rightX, sy - archH, postW, archH);
          // Overhead checkered trim + bold TIBA-TIBA KART banner
          const bH = Math.max(28, archH * 0.34);
          const bW = (rightX + postW) - leftX;
          ctx.fillStyle = "#121c33";
          ctx.fillRect(leftX, sy - archH, bW, bH);
          ctx.strokeStyle = "#ffd93b";
          ctx.lineWidth = Math.max(2.5, bH * 0.09);
          ctx.strokeRect(leftX, sy - archH, bW, bH);
          // Checkered end-caps
          const capW = Math.max(18, bH * 0.90);
          for (let cy = 0; cy < 4; cy++) {
            for (let cx = 0; cx < 3; cx++) {
              ctx.fillStyle = (cx + cy) % 2 === 0 ? "#ffffff" : "#111624";
              ctx.fillRect(leftX + cx * (capW / 3), sy - archH + cy * (bH / 4), capW / 3, bH / 4);
              ctx.fillRect(rightX + postW - capW + cx * (capW / 3), sy - archH + cy * (bH / 4), capW / 3, bH / 4);
            }
          }
          // Glowing title text
          ctx.font = `900 ${Math.max(13, Math.round(bH * 0.56))}px 'Trebuchet MS', system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineWidth = Math.max(3, bH * 0.12);
          ctx.strokeStyle = "#080d1a";
          ctx.strokeText("TIBA-TIBA KART", sx, sy - archH + bH / 2 + 1);
          ctx.fillStyle = "#ffdf40";
          ctx.fillText("TIBA-TIBA KART", sx, sy - archH + bH / 2 + 1);
          ctx.restore();
        }
      }

      // Roadside scenery props (palm trees, cactus rocks, snow pines)
      for (let s = 0; s < seg.sprites.length; s++) {
        const sp = seg.sprites[s];
        const img = assets.props[sp.key];
        if (!img) continue;
        const px = sx + sp.offset * sw;
        const ph = sw * 0.96 * sp.scale;
        const pw = ph * (img.width / img.height);
        if (pw > 8 && pw < width * 0.95 && px + pw / 2 > -40 && px - pw / 2 < width + 40) {
          sr.drawProp(ctx, img, px, sy, pw, ph, seg.clip);
        }
      }

      // Lively biome-specific roadside decor (tire stacks, barrels, umbrellas, flags, bushes, crystals, chevrons)
      if (seg.decor && seg.decor.length > 0 && sy <= seg.clip + 30) {
        for (let d = 0; d < seg.decor.length; d++) {
          const dc = seg.decor[d];
          const dxPos = sx + dc.offset * sw;
          const dSize = sw * (dc.kind === "chevronLeft" || dc.kind === "chevronRight" ? 0.34 : 0.25);
          // Prevent giant very-close umbrellas/decor from obscuring the player kart or camera lens
          if (dSize > 5 && dSize < 155 && dxPos > -80 && dxPos < width + 80) {
            sr.drawDecor(ctx, dc.kind, dxPos, sy, dSize);
          }
        }
      }

      // Bounty Crates & spinning Gold Coins
      for (let p = 0; p < seg.pickups.length; p++) {
        const item = seg.pickups[p];
        if (item.respawnTimer > 0) continue;
        const ix = sx + item.offset * sw;
        if (sy > seg.clip + 40) continue;
        if (item.type === "crate") {
          const size = sw * 0.30;
          if (size > 10 && size < 240) {
            sr.drawCrate(ctx, assets.props["bounty-crate"], ix, sy, size, time);
          }
        } else {
          const size = sw * 0.17;
          if (size > 7 && size < 140) {
            sr.drawCoin(ctx, ix, sy, size, time);
          }
        }
      }

      // Rival karts, hazards, projectiles in this segment
      for (let c = 0; c < seg.cars.length; c++) {
        const entry = seg.cars[c];
        const ox = sx + entry.obj.x * sw;
        if (entry.kind === "hazard") {
          const size = sw * 0.24;
          if (size > 6 && sy <= seg.clip + 24) sr.drawHazard(ctx, ox, sy, size, entry.obj.type);
        } else if (entry.kind === "projectile") {
          const size = sw * 0.24;
          if (size > 6 && sy <= seg.clip + 30) sr.drawProjectile(ctx, ox, sy, size, entry.obj.type);
        } else if (entry.kind === "kart") {
          // Continuous player-anchored perspective: rivals match player scale (0.90) side-by-side
          // and smoothly shrink with distance ahead — NEVER popping bigger than the player kart!
          const relZ = ((entry.obj.z - camera.z) % trackLen + trackLen) % trackLen;
          if (relZ > 460 && relZ < 42000 && sy <= height + 110) {
            const playerBaseScale = 0.90;
            const distRatio = 640 / Math.max(640, relZ);
            const kartScale = Math.min(playerBaseScale, playerBaseScale * Math.pow(distRatio, 0.52));
            if (kartScale > 0.12) {
              sr.drawKart(ctx, assets, entry.obj, ox, sy, kartScale, hitFx);
            }
          }
        }
      }
    }
  }
};
