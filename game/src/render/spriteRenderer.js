/* Tiba-tiba Kart — Manifest-driven HD kart renderer, smooth turn lean, custom item icons & biome decor */
window.TTK = window.TTK || {};

window.TTK.spriteRenderer = {
  /**
   * Draws a kart frame anchored cleanly at the rear tires (zero floating).
   * Uses smoothed `turnBlend` (-1..1) for fluid straight → turn → drift tilt transitions!
   */
  drawKart(ctx, assets, kart, x, y, scale, hitFx) {
    const id = kart.racer.id;
    const img = assets.atlases[id];
    const manifest = window.SPRITE_MANIFESTS && window.SPRITE_MANIFESTS[id];
    if (!img || !manifest) return;

    const blend = kart.turnBlend !== undefined ? kart.turnBlend : (kart.steerVisual || 0);

    // Pick animation state row
    let state = "straight";
    let facing = 1;
    if (kart.spinTimer > 0) {
      state = "drift";
      facing = Math.sin(kart.spinTimer * 18) >= 0 ? 1 : -1;
    } else if (kart.boostTimer > 0 || kart.warpTimer > 0) {
      state = "boost";
      facing = blend < -0.15 ? -1 : 1;
    } else if (kart.drifting) {
      state = "drift";
      facing = kart.driftDir >= 0 ? 1 : -1;
    } else if (Math.abs(blend) > 0.28) {
      state = "turn";
      facing = blend >= 0 ? 1 : -1;
    }

    const row = manifest.frame_layout.rows[state];
    const animInfo = manifest.animation.rows[state] || { fps: 10 };
    const frameIdx = Math.floor(kart.animTime * animInfo.fps) % row.length;
    const r = row[frameIdx];

    const anchorX = manifest.cell.width / 2;
    const anchorY = manifest.cell.height - manifest.cell.safe_margin_y;
    const hopOffset = (kart.hopY || 0) * scale * 1.15;

    // 1. Grounded contact shadow beneath rear tires (shifts softly with turn lean)
    ctx.save();
    const shadowScale = Math.max(0.55, 1 - (kart.hopY || 0) / 140);
    ctx.globalAlpha = 0.40 * shadowScale;
    ctx.fillStyle = "#08101f";
    ctx.beginPath();
    ctx.ellipse(x, y - 4 * scale, 98 * scale * shadowScale, 20 * scale * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Dual tailpipe exhaust fire directly on kart pipes during boost or drift release!
    if ((kart.boostTimer > 0 || kart.warpTimer > 0) && scale > 0.16) {
      const flicker = 0.8 + Math.sin(performance.now() * 0.045 + kart.animTime * 9) * 0.35;
      const tier = kart.warpTimer > 0 ? 3 : (kart.boostTier || 2);
      const outerCol = tier >= 3 ? "#e05cff" : tier >= 2 ? "#2ed8ff" : "#ff6b1a";
      const coreCol = tier >= 3 ? "#b8ffff" : "#fff59d";
      for (let side = -1; side <= 1; side += 2) {
        const ex = x + side * 32 * scale;
        const ey = y - 50 * scale - hopOffset;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = outerCol;
        ctx.beginPath();
        ctx.moveTo(ex - 11 * scale, ey);
        ctx.lineTo(ex + 11 * scale, ey);
        ctx.lineTo(ex + side * 4 * scale, ey + (38 + tier * 10) * scale * flicker);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = coreCol;
        ctx.beginPath();
        ctx.moveTo(ex - 6 * scale, ey);
        ctx.lineTo(ex + 6 * scale, ey);
        ctx.lineTo(ex, ey + (22 + tier * 6) * scale * flicker);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Rainbow aura when Warp Star is active
    if (kart.warpTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const hue = (performance.now() * 0.55) % 360;
      ctx.fillStyle = `hsla(${hue}, 100%, 65%, 0.40)`;
      ctx.beginPath();
      ctx.arc(x, y - 92 * scale - hopOffset, 112 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Draw kart frame anchored strictly at rear tires with smooth subtle turn tilt
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(Math.round(x), Math.round(y - hopOffset));
    const leanRad = Math.max(-0.075, Math.min(0.075, blend * 0.065 + (kart.drifting ? kart.driftDir * 0.025 : 0)));
    ctx.rotate(leanRad);
    ctx.scale(facing * scale, scale);
    ctx.drawImage(img, r.x, r.y, r.w, r.h, -anchorX, -anchorY, r.w, r.h);

    if (kart.flashTimer > 0) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-anchorX + 30, -anchorY + 30, r.w - 60, r.h - 40);
    }
    ctx.restore();

    // 5. Glossy Bubble Shield dome with animated specular highlight
    if (kart.shieldTimer > 0) {
      const t = performance.now() * 0.004;
      ctx.save();
      ctx.strokeStyle = "rgba(80, 238, 255, 0.95)";
      ctx.fillStyle = "rgba(50, 200, 255, 0.22)";
      ctx.lineWidth = Math.max(2, 4.5 * scale);
      ctx.beginPath();
      ctx.ellipse(x, y - 96 * scale - hopOffset, 104 * scale, 100 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Specular crescent highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.ellipse(x - 38 * scale, y - 134 * scale - hopOffset, 22 * scale, 10 * scale, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // Orbiting sparkle dots
      for (let i = 0; i < 3; i++) {
        const a = t + i * ((Math.PI * 2) / 3);
        ctx.fillStyle = "#e8ffff";
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 102 * scale, y - 96 * scale - hopOffset + Math.sin(a) * 32 * scale, 4.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Spinning stun stars
    if (kart.spinTimer > 0 && hitFx) {
      hitFx.drawStunStars(ctx, x, y - hopOffset, scale, performance.now() / 1000);
    }

    // 7. Small name badge above rival karts
    if (!kart.isPlayer && scale > 0.25) {
      ctx.save();
      ctx.font = `800 ${Math.max(10, Math.round(18 * scale))}px 'Trebuchet MS', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(10,16,32,0.85)";
      ctx.fillStyle = kart.racer.accentSoft;
      ctx.strokeText(kart.racer.name.toUpperCase(), x, y - 224 * scale - hopOffset);
      ctx.fillText(kart.racer.name.toUpperCase(), x, y - 224 * scale - hopOffset);
      ctx.restore();
    }
  },

  drawProp(ctx, img, x, y, w, h, clipY) {
    if (!img) return;
    let destH = h;
    let srcH = img.height;
    if (clipY !== undefined && y > clipY) {
      const clipRatio = (clipY - (y - h)) / h;
      if (clipRatio <= 0) return;
      destH = h * Math.min(1, clipRatio);
      srcH = img.height * Math.min(1, clipRatio);
    }
    ctx.drawImage(img, 0, 0, img.width, srcH, x - w / 2, y - h, w, destH);
  },

  /**
   * Lively biome-specific roadside decor (tire stacks, barrels, umbrellas, flags,
   * wooden fences, ice crystals, lamp posts, bushes, desert rocks, snow mounds, chevrons!)
   */
  drawDecor(ctx, kind, x, y, size) {
    if (size < 5) return;
    ctx.save();
    ctx.translate(x, y);

    if (kind === "tireStack") {
      // Ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.46, size * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      // 2 rounded cel-shaded stacked racing tires (alternating red/white & charcoal)
      for (let t = 0; t < 2; t++) {
        const ty = -size * (0.20 + t * 0.28);
        ctx.fillStyle = t === 0 ? "#e63946" : "#252c38";
        ctx.strokeStyle = "#10131a";
        ctx.lineWidth = Math.max(1.2, size * 0.05);
        ctx.beginPath();
        ctx.roundRect(-size * 0.36, ty - size * 0.16, size * 0.72, size * 0.28, size * 0.12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t === 0 ? "#f7f9fc" : "#495369";
        ctx.beginPath();
        ctx.roundRect(-size * 0.13, ty - size * 0.15, size * 0.26, size * 0.26, size * 0.05);
        ctx.fill();
      }
    } else if (kind === "barrel") {
      ctx.fillStyle = "rgba(0,0,0,0.30)";
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.32, size * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b85c28";
      ctx.strokeStyle = "#3a1e0c";
      ctx.lineWidth = Math.max(1.2, size * 0.05);
      ctx.beginPath();
      ctx.roundRect(-size * 0.26, -size * 0.72, size * 0.52, size * 0.72, size * 0.10);
      ctx.fill();
      ctx.stroke();
      // Rim highlight + metal hoops
      ctx.fillStyle = "#d98245";
      ctx.fillRect(-size * 0.18, -size * 0.66, size * 0.10, size * 0.58);
      ctx.fillStyle = "#48515c";
      ctx.fillRect(-size * 0.27, -size * 0.56, size * 0.54, size * 0.09);
      ctx.fillRect(-size * 0.27, -size * 0.22, size * 0.54, size * 0.09);
    } else if (kind === "umbrella") {
      // Pole
      ctx.fillStyle = "#e8dfc8";
      ctx.fillRect(-size * 0.04, -size * 0.95, size * 0.08, size * 0.95);
      // Striped beach canopy
      ctx.fillStyle = "#ff4e42";
      ctx.beginPath();
      ctx.arc(0, -size * 0.85, size * 0.54, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.39);
      ctx.lineTo(-size * 0.20, -size * 0.85);
      ctx.lineTo(size * 0.20, -size * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#162032";
      ctx.lineWidth = Math.max(1, size * 0.04);
      ctx.beginPath();
      ctx.arc(0, -size * 0.85, size * 0.54, Math.PI, 0);
      ctx.stroke();
    } else if (kind === "flag") {
      ctx.fillStyle = "#cfd6e0";
      ctx.fillRect(-size * 0.035, -size * 1.12, size * 0.07, size * 1.12);
      ctx.fillStyle = "#ffcf26";
      ctx.strokeStyle = "#1a2030";
      ctx.lineWidth = Math.max(1, size * 0.04);
      ctx.beginPath();
      ctx.moveTo(size * 0.035, -size * 1.10);
      ctx.lineTo(size * 0.52, -size * 0.92);
      ctx.lineTo(size * 0.035, -size * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (kind === "fence") {
      ctx.fillStyle = "#8a5229";
      ctx.strokeStyle = "#361e0c";
      ctx.lineWidth = Math.max(1, size * 0.04);
      ctx.fillRect(-size * 0.42, -size * 0.56, size * 0.14, size * 0.56);
      ctx.fillRect(size * 0.28, -size * 0.56, size * 0.14, size * 0.56);
      ctx.fillRect(-size * 0.46, -size * 0.46, size * 0.92, size * 0.11);
      ctx.fillRect(-size * 0.46, -size * 0.24, size * 0.92, size * 0.11);
    } else if (kind === "iceCrystal") {
      ctx.fillStyle = "#5eeeff";
      ctx.strokeStyle = "#115078";
      ctx.lineWidth = Math.max(1.2, size * 0.045);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.96);
      ctx.lineTo(size * 0.24, -size * 0.36);
      ctx.lineTo(size * 0.16, 0);
      ctx.lineTo(-size * 0.16, 0);
      ctx.lineTo(-size * 0.26, -size * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.88);
      ctx.lineTo(size * 0.08, -size * 0.28);
      ctx.lineTo(-size * 0.08, -size * 0.22);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "lampPost") {
      ctx.fillStyle = "#2b3b55";
      ctx.fillRect(-size * 0.045, -size * 1.18, size * 0.09, size * 1.18);
      ctx.fillStyle = "rgba(130, 245, 255, 0.35)";
      ctx.beginPath();
      ctx.arc(0, -size * 1.22, size * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e8ffff";
      ctx.beginPath();
      ctx.arc(0, -size * 1.22, size * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "bush") {
      ctx.fillStyle = "#1e874f";
      ctx.beginPath();
      ctx.arc(-size * 0.22, -size * 0.18, size * 0.24, 0, Math.PI * 2);
      ctx.arc(size * 0.20, -size * 0.16, size * 0.22, 0, Math.PI * 2);
      ctx.arc(0, -size * 0.30, size * 0.28, 0, Math.PI * 2);
      ctx.fill();
      // Tropical pink hibiscus flower speck
      ctx.fillStyle = "#ff5c8a";
      ctx.beginPath();
      ctx.arc(size * 0.08, -size * 0.32, size * 0.075, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "desertRock") {
      ctx.fillStyle = "#8a4224";
      ctx.beginPath();
      ctx.moveTo(-size * 0.36, 0);
      ctx.lineTo(-size * 0.22, -size * 0.32);
      ctx.lineTo(size * 0.08, -size * 0.38);
      ctx.lineTo(size * 0.34, -size * 0.18);
      ctx.lineTo(size * 0.38, 0);
      ctx.closePath();
      ctx.fill();
      // Small dry agave blades
      ctx.fillStyle = "#5f7d3a";
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-size * 0.20, -size * 0.34); ctx.lineTo(size * 0.05, 0);
      ctx.moveTo(0, 0); ctx.lineTo(size * 0.18, -size * 0.30); ctx.lineTo(size * 0.06, 0);
      ctx.fill();
    } else if (kind === "snowMound") {
      ctx.fillStyle = "#eef9ff";
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.08, size * 0.44, size * 0.24, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#b8dff2";
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.04, size * 0.44, size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "chevronRight" || kind === "chevronLeft") {
      ctx.fillStyle = "#2b303a";
      ctx.fillRect(-size * 0.04, -size * 0.92, size * 0.08, size * 0.92);
      ctx.fillStyle = "#ffd93b";
      ctx.strokeStyle = "#181a20";
      ctx.lineWidth = Math.max(1.4, size * 0.05);
      ctx.fillRect(-size * 0.34, -size * 0.94, size * 0.68, size * 0.46);
      ctx.strokeRect(-size * 0.34, -size * 0.94, size * 0.68, size * 0.46);
      ctx.strokeStyle = "#181a20";
      ctx.lineWidth = Math.max(2, size * 0.085);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const dir = kind === "chevronRight" ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(-size * 0.10 * dir, -size * 0.84);
      ctx.lineTo(size * 0.14 * dir, -size * 0.71);
      ctx.lineTo(-size * 0.10 * dir, -size * 0.58);
      ctx.stroke();
    }

    ctx.restore();
  },

  /**
   * Custom crisp canvas vector item icons (zero OS emojis — renders identically everywhere!)
   */
  drawItemIcon(ctx, itemId, cx, cy, size) {
    const s = size * 0.46;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (itemId === "turbo") {
      // Chrome nitrous bottle + flame jet
      ctx.fillStyle = "#ff6b1a";
      ctx.beginPath();
      ctx.moveTo(-s * 0.25, s * 0.65); ctx.lineTo(0, s * 1.15); ctx.lineTo(s * 0.25, s * 0.65);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#36d9ff";
      ctx.strokeStyle = "#081428";
      ctx.lineWidth = Math.max(2, s * 0.14);
      ctx.beginPath();
      ctx.roundRect(-s * 0.38, -s * 0.48, s * 0.76, s * 1.12, s * 0.28);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff6b1a";
      ctx.fillRect(-s * 0.38, -s * 0.1, s * 0.76, s * 0.28);
      ctx.fillStyle = "#ffd93b";
      ctx.fillRect(-s * 0.20, -s * 0.74, s * 0.40, s * 0.28);
    } else if (itemId === "rocket") {
      // Red Rocket Chili with golden tail flame & green stem
      ctx.fillStyle = "#ffe14d";
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, s * 0.45); ctx.lineTo(-s * 0.75, s * 0.92); ctx.lineTo(s * 0.08, s * 0.62);
      ctx.closePath(); ctx.fill();
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#ff2e3f";
      ctx.strokeStyle = "#3b0a10";
      ctx.lineWidth = Math.max(2, s * 0.13);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.34, s * 0.85, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff090";
      ctx.fillRect(-s * 0.30, s * 0.15, s * 0.60, s * 0.18);
      ctx.fillStyle = "#2ecc71";
      ctx.fillRect(-s * 0.1, -s * 1.0, s * 0.2, s * 0.26);
    } else if (itemId === "bomb") {
      // Pineapple Grenade + leafy crown + sparking fuse
      ctx.fillStyle = "#2fd15a";
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.38); ctx.lineTo(-s * 0.36, -s * 0.95); ctx.lineTo(-s * 0.08, -s * 0.62);
      ctx.lineTo(0, -s * 1.05); ctx.lineTo(s * 0.10, -s * 0.62); ctx.lineTo(s * 0.38, -s * 0.92);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ff9d00";
      ctx.strokeStyle = "#3d1e00";
      ctx.lineWidth = Math.max(2, s * 0.13);
      ctx.beginPath();
      ctx.ellipse(0, s * 0.12, s * 0.56, s * 0.64, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffdf6e";
      ctx.beginPath();
      ctx.arc(-s * 0.18, -s * 0.08, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (itemId === "slick") {
      // Dark oil puddle + bright yellow curved banana peel
      ctx.fillStyle = "#22160c";
      ctx.beginPath();
      ctx.ellipse(0, s * 0.52, s * 0.85, s * 0.30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd93b";
      ctx.strokeStyle = "#5c3c00";
      ctx.lineWidth = Math.max(2, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.40);
      ctx.quadraticCurveTo(-s * 0.25, -s * 0.62, 0, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.25, -s * 0.62, s * 0.55, s * 0.40);
      ctx.quadraticCurveTo(s * 0.15, s * 0.10, 0, -s * 0.18);
      ctx.quadraticCurveTo(-s * 0.15, s * 0.10, -s * 0.55, s * 0.40);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (itemId === "shield") {
      // Glossy cyan bubble dome
      ctx.fillStyle = "rgba(48, 214, 255, 0.38)";
      ctx.strokeStyle = "#5ef0ff";
      ctx.lineWidth = Math.max(2.5, s * 0.16);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(-s * 0.26, -s * 0.28, s * 0.22, s * 0.11, -0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (itemId === "zap") {
      // Electric lightning bolt
      ctx.fillStyle = "#ffe135";
      ctx.strokeStyle = "#14304d";
      ctx.lineWidth = Math.max(2, s * 0.13);
      ctx.beginPath();
      ctx.moveTo(s * 0.18, -s * 0.88);
      ctx.lineTo(-s * 0.48, s * 0.06);
      ctx.lineTo(-s * 0.04, s * 0.06);
      ctx.lineTo(-s * 0.24, s * 0.88);
      ctx.lineTo(s * 0.50, -s * 0.14);
      ctx.lineTo(s * 0.06, -s * 0.14);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (itemId === "warp") {
      // 5-point prismatic rainbow star
      ctx.fillStyle = `hsl(${(performance.now() * 0.4) % 360}, 100%, 62%)`;
      ctx.strokeStyle = "#1e0c36";
      ctx.lineWidth = Math.max(2, s * 0.12);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? s * 0.86 : s * 0.36;
        const a = -Math.PI / 2 + i * (Math.PI / 5);
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-s * 0.12, -s * 0.14, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  drawCrate(ctx, img, x, y, size, time) {
    const bob = Math.sin(time * 4.5 + x * 0.05) * size * 0.14;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = "#081020";
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.42, size * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y - size * 0.62 + bob);
    const g = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.72);
    g.addColorStop(0, "rgba(255, 224, 90, 0.5)");
    g.addColorStop(1, "rgba(255, 160, 20, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.fill();
    if (img) ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  },

  drawCoin(ctx, x, y, size, time) {
    const spinW = Math.max(0.24, Math.abs(Math.cos(time * 5.2 + y * 0.03)));
    const bob = Math.sin(time * 4.2 + x * 0.04) * size * 0.18;
    ctx.save();
    ctx.translate(x, y - size * 0.65 + bob);
    ctx.scale(spinW, 1);
    ctx.fillStyle = "#ffd93b";
    ctx.strokeStyle = "#9e5c00";
    ctx.lineWidth = Math.max(1.5, size * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff8b0";
    ctx.beginPath();
    ctx.arc(-size * 0.08, -size * 0.08, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawHazard(ctx, x, y, size, type) {
    ctx.save();
    if (type === "slick") {
      // Shimmering rainbow-gloss oil puddle
      ctx.fillStyle = "#1c130a";
      ctx.strokeStyle = "#f2c118";
      ctx.lineWidth = Math.max(2, size * 0.06);
      ctx.beginPath();
      ctx.ellipse(x, y - size * 0.08, size * 0.60, size * 0.20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(110, 220, 255, 0.38)";
      ctx.beginPath();
      ctx.ellipse(x - size * 0.14, y - size * 0.10, size * 0.22, size * 0.07, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Bright yellow banana peel right in the center!
      this.drawItemIcon(ctx, "slick", x, y - size * 0.24, size * 0.72);
    }
    ctx.restore();
  },

  drawProjectile(ctx, x, y, size, type) {
    ctx.save();
    ctx.translate(x, y - size * 0.45);
    const glow = ctx.createRadialGradient(0, 0, size * 0.08, 0, 0, size * 0.85);
    glow.addColorStop(0, type === "bomb" ? "rgba(255,210,80,0.85)" : "rgba(255,110,40,0.9)");
    glow.addColorStop(1, "rgba(255,60,20,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.85, 0, Math.PI * 2);
    ctx.fill();
    this.drawItemIcon(ctx, type === "bomb" ? "bomb" : "rocket", 0, 0, size * 1.15);
    ctx.restore();
  }
};
