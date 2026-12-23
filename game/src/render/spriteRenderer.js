/* Tiba-tiba Kart — Manifest-driven HD kart sprite renderer + world props/pickups */
window.TTK = window.TTK || {};

window.TTK.spriteRenderer = {
  /**
   * Draws a kart frame directly from manifest.frame_layout anchored at rear tires.
   * Mirrors cleanly around center X so left/right turns never jump!
   */
  drawKart(ctx, assets, kart, x, y, scale, hitFx) {
    const id = kart.racer.id;
    const img = assets.atlases[id];
    const manifest = window.SPRITE_MANIFESTS && window.SPRITE_MANIFESTS[id];
    if (!img || !manifest) return;

    // Pick animation state row
    let state = "straight";
    let facing = 1;
    if (kart.spinTimer > 0) {
      state = "drift";
      facing = Math.sin(kart.spinTimer * 18) >= 0 ? 1 : -1;
    } else if (kart.boostTimer > 0 || kart.warpTimer > 0) {
      state = "boost";
      facing = kart.steerVisual < 0 ? -1 : 1;
    } else if (kart.drifting) {
      state = "drift";
      facing = kart.driftDir >= 0 ? 1 : -1;
    } else if (kart.steerVisual !== 0) {
      state = "turn";
      facing = kart.steerVisual >= 0 ? 1 : -1;
    }

    const row = manifest.frame_layout.rows[state];
    const animInfo = manifest.animation.rows[state] || { fps: 10 };
    const frameIdx = Math.floor(kart.animTime * animInfo.fps) % row.length;
    const r = row[frameIdx];

    const anchorX = manifest.cell.width / 2;
    const anchorY = manifest.cell.height - manifest.cell.safe_margin_y;
    const hopOffset = (kart.hopY || 0) * scale * 1.15;

    // 1. Contact shadow beneath kart
    ctx.save();
    const shadowScale = Math.max(0.55, 1 - (kart.hopY || 0) / 140);
    ctx.globalAlpha = 0.36 * shadowScale;
    ctx.fillStyle = "#08101f";
    ctx.beginPath();
    ctx.ellipse(x, y - 4 * scale, 96 * scale * shadowScale, 20 * scale * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Subtle rainbow aura when Warp Star is active
    if (kart.warpTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const hue = (performance.now() * 0.45) % 360;
      ctx.fillStyle = `hsla(${hue}, 100%, 65%, 0.35)`;
      ctx.beginPath();
      ctx.arc(x, y - 92 * scale - hopOffset, 108 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Draw kart frame anchored at rear tires
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(Math.round(x), Math.round(y - hopOffset));
    ctx.scale(facing * scale, scale);
    ctx.drawImage(img, r.x, r.y, r.w, r.h, -anchorX, -anchorY, r.w, r.h);

    // Hit flash tint
    if (kart.flashTimer > 0) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-anchorX + 30, -anchorY + 30, r.w - 60, r.h - 40);
    }
    ctx.restore();

    // 4. Bubble shield dome
    if (kart.shieldTimer > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(80, 235, 255, 0.92)";
      ctx.fillStyle = "rgba(50, 200, 255, 0.22)";
      ctx.lineWidth = Math.max(2, 4 * scale);
      ctx.beginPath();
      ctx.ellipse(x, y - 96 * scale - hopOffset, 102 * scale, 98 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Spinning stun stars
    if (kart.spinTimer > 0 && hitFx) {
      hitFx.drawStunStars(ctx, x, y - hopOffset, scale, performance.now() / 1000);
    }

    // 6. Small name badge above rival karts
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
    // Gentle golden glow behind crate
    const g = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.72);
    g.addColorStop(0, "rgba(255, 224, 90, 0.5)");
    g.addColorStop(1, "rgba(255, 160, 20, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    }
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
      ctx.fillStyle = "#1c130a";
      ctx.strokeStyle = "#f2c118";
      ctx.lineWidth = Math.max(2, size * 0.06);
      ctx.beginPath();
      ctx.ellipse(x, y - size * 0.08, size * 0.56, size * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },

  drawProjectile(ctx, x, y, size, type) {
    ctx.save();
    ctx.translate(x, y - size * 0.45);
    const col = type === "bomb" ? "#ff9900" : "#ff3344";
    const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.72);
    glow.addColorStop(0, "rgba(255,240,120,0.85)");
    glow.addColorStop(1, "rgba(255,60,20,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.strokeStyle = "#2b0d0d";
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
};
