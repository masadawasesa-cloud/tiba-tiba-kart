/* Tiba-tiba Kart — kart sprite drawing from per-racer atlases.
 *
 * One entry point: drawKart(ctx, assets, kart, x, y, scale, hitFx)
 *   x, y   screen anchor: horizontal centre, ground line under the kart
 *   scale  1.0 == 320px wide (the atlas cell width). The player is drawn
 *          by main.js at ~0.90; rivals get
 *          min(0.90, 0.90 * (640 / max(640, relZ))^0.52) from the track
 *          renderer for relZ in (460, 42000), and are skipped entirely
 *          at scale <= 0.12, so they never out-size the player.
 *
 * Frame choice comes from the kart state: drift > boost > turn > straight,
 * two frames per row in window.SPRITE_MANIFESTS[racerId].frame_layout.rows.
 */
window.TTK = window.TTK || {};

window.TTK.spriteRenderer = (function createSpriteRenderer() {
  "use strict";

  var BASE_W = 320; // atlas cell width; scale 1 draws this many px wide
  var BASE_H = 256; // atlas cell height

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // Which atlas row + horizontal flip fits the kart's current state.
  function pickRow(kart) {
    if (kart.spinTimer > 0) return { row: "drift", flip: kart.driftDir < 0 };
    if (kart.drifting) return { row: "drift", flip: kart.driftDir < 0 };
    if (kart.boostTimer > 0 || kart.warpTimer > 0) return { row: "boost", flip: false };
    if (Math.abs(kart.steerVisual || 0) > 0.32) {
      return { row: "turn", flip: kart.steerVisual < 0 };
    }
    return { row: "straight", flip: false };
  }

  // Two-frame cycle; faster kart, faster shuffle. Parked karts hold frame 0
  // with an occasional idle bounce handled by the bob in drawKart.
  function pickFrameIndex(kart, now) {
    var speed = Math.abs(kart.speed || 0);
    if (speed < 4 && !kart.drifting) return 0;
    var rate = 90 + speed * 0.55; // ms per frame at speed
    return Math.floor(now / rate) % 2;
  }

  function frameFor(kart) {
    var manifests = window.SPRITE_MANIFESTS || {};
    var mf = manifests[kart.racer.id];
    if (!mf || !mf.frame_layout || !mf.frame_layout.rows) return null;
    var pick = pickRow(kart);
    var rows = mf.frame_layout.rows;
    var frames = rows[pick.row] || rows.straight;
    if (!frames || !frames.length) return null;
    var idx = Math.min(pickFrameIndex(kart, performance.now()), frames.length - 1);
    return { rect: frames[idx], flip: pick.flip };
  }

  // Soft contact shadow; shrinks and fades while the kart is airborne.
  function drawShadow(ctx, x, groundY, w, hopPx) {
    var lift = clamp(hopPx / 90, 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.34 - lift * 0.16;
    ctx.fillStyle = "#10131c";
    ctx.beginPath();
    ctx.ellipse(x, groundY + w * 0.012, w * (0.40 - lift * 0.10), w * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShield(ctx, x, centreY, w, h, accent, now) {
    var pulse = 1 + Math.sin(now / 160) * 0.025;
    ctx.save();
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = accent || "#7ee7ff";
    ctx.beginPath();
    ctx.ellipse(x, centreY, w * 0.56 * pulse, h * 0.58 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    ctx.strokeStyle = "#eafcff";
    ctx.stroke();
    ctx.restore();
  }

  // Procedural stand-in if an atlas failed to load: a chunky rear-view kart
  // in the racer's accent colours, so the race never shows empty air.
  function drawFallbackKart(ctx, kart, w, h) {
    var accent = kart.racer.accent || "#ff7a18";
    var soft = kart.racer.accentSoft || "#ffd39b";
    ctx.save();
    ctx.translate(-w / 2, -h);
    // rear tyres
    ctx.fillStyle = "#15171d";
    roundRect(ctx, w * 0.02, h * 0.62, w * 0.20, h * 0.36, w * 0.05); ctx.fill();
    roundRect(ctx, w * 0.78, h * 0.62, w * 0.20, h * 0.36, w * 0.05); ctx.fill();
    // body shell
    ctx.fillStyle = accent;
    roundRect(ctx, w * 0.14, h * 0.52, w * 0.72, h * 0.40, w * 0.10); ctx.fill();
    ctx.fillStyle = soft;
    roundRect(ctx, w * 0.30, h * 0.58, w * 0.40, h * 0.16, w * 0.06); ctx.fill();
    // seat + driver helmet
    ctx.fillStyle = "#232733";
    roundRect(ctx, w * 0.34, h * 0.34, w * 0.32, h * 0.26, w * 0.08); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w * 0.50, h * 0.30, w * 0.155, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    roundRect(ctx, w * 0.40, h * 0.24, w * 0.20, h * 0.07, w * 0.03); ctx.fill();
    // spoiler
    ctx.fillStyle = "#232733";
    roundRect(ctx, w * 0.08, h * 0.40, w * 0.84, h * 0.07, w * 0.03); ctx.fill();
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // Small name pill above rival karts (never over the player, whose HUD
  // already says who they are). Only when big enough to read.
  function drawNameTag(ctx, kart, x, topY, w) {
    if (kart.isPlayer || w < 74) return;
    var label = (kart.racer.name || kart.id || "").toUpperCase();
    if (!label) return;
    var fontPx = clamp(w * 0.105, 10, 19);
    ctx.save();
    ctx.font = "800 " + fontPx + "px system-ui, sans-serif";
    var tw = ctx.measureText(label).width;
    var padX = fontPx * 0.55;
    var bw = tw + padX * 2;
    var bh = fontPx * 1.5;
    var bx = x - bw / 2;
    var by = topY - bh - fontPx * 0.45;
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = "#141824";
    roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = kart.racer.accent || "#ffffff";
    ctx.beginPath();
    ctx.arc(bx + padX * 0.72, by + bh / 2, fontPx * 0.30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx + padX * 1.35, by + bh / 2 + 1);
    ctx.restore();
  }

  function drawKart(ctx, assets, kart, x, y, scale, hitFx) {
    if (!kart || !kart.racer) return;
    if (!kart.isPlayer && scale <= 0.12) return;
    var now = performance.now();
    var w = BASE_W * scale;
    var h = BASE_H * scale;
    if (w < 3) return;

    var speedRatio = clamp(Math.abs(kart.speed || 0) / 320, 0, 1);
    // Engine-idle / road bob, scaled with the sprite so distant karts sit still.
    var bob = Math.sin(now / 95 + (kart.animTime || 0) * 7) * (0.6 + speedRatio * 1.7) * scale;
    var hopPx = Math.max(0, kart.hopY || 0) * scale * 2.2;
    var groundY = y;
    var bodyBottom = y - hopPx + bob;

    drawShadow(ctx, x, groundY, w, hopPx);

    // Blink while invulnerable after a hit; solid flash frame right at impact.
    var alpha = 1;
    if (kart.invulnTimer > 0 && kart.flashTimer <= 0) {
      alpha = (Math.floor(now / 70) % 2 === 0) ? 0.45 : 0.9;
    }

    var lean = clamp(kart.steerVisual || 0, -1, 1) * 0.055;
    if (kart.drifting) lean += (kart.driftDir || 0) * 0.16;
    var spin = 0;
    if (kart.spinTimer > 0) spin = (1 - clamp(kart.spinTimer / 1.1, 0, 1)) * Math.PI * 4;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, bodyBottom);
    ctx.rotate(lean + spin);

    var atlas = assets && assets.atlases ? assets.atlases[kart.racer.id] : null;
    var picked = atlas ? frameFor(kart) : null;
    if (atlas && picked) {
      var f = picked.rect;
      if (picked.flip) ctx.scale(-1, 1);
      ctx.drawImage(atlas, f.x, f.y, f.w, f.h, -w / 2, -h, w, h);
      if (picked.flip) ctx.scale(-1, 1);
      if (kart.flashTimer > 0) {
        // White-hot impact wash over the sprite bounds.
        ctx.globalAlpha = clamp(kart.flashTimer / 0.22, 0, 1) * 0.45;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.48, w * 0.46, h * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      drawFallbackKart(ctx, kart, w, h);
    }
    ctx.restore();

    if (kart.shieldTimer > 0) {
      drawShield(ctx, x, bodyBottom - h * 0.46, w, h, kart.racer.accent, now);
    }
    drawNameTag(ctx, kart, x, bodyBottom - h, w);
  }

  return { drawKart: drawKart };
})();
