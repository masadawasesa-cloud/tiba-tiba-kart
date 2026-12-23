/* Tiba-tiba Kart — pseudo-3D world renderer.
 *
 * render(ctx, W, H, track, camera, karts, assets, hazards, projectiles,
 *        worldTime, hitFx)
 *
 * Draws everything behind the player kart: parallax sky + themed midground
 * (cove sea/ship/palms, canyon mesas/arch, frost aurora/mountains/castle),
 * the segmented road with rumble strips and lane paint, the single
 * checkered start/finish line under its gantry (segment 11), roadside
 * props, crates, coins, boost pads, hazards, projectiles and rival karts.
 * HUD and the player kart belong to other files.
 *
 * Projection is the classic segment model: each segment end is projected
 * with scale = cameraDepth / dz, road half-width and sprite sizes all
 * derive from that one scale, so perspective stays continuous — a rival
 * beside the player (same dz from camera) is exactly player-sized, and
 * the rival scale is clamped so it can never exceed the player's.
 */
window.TTK = window.TTK || {};

window.TTK.trackRenderer = (function createTrackRenderer() {
  "use strict";

  var FINISH_SEGMENT = 11;      // start/finish line lives on this segment
  var KART_WORLD_W = 343;       // world width that projects to player size
  var PLAYER_SCALE_CAP = 0.62;  // rival ceiling: never bigger than player (main draws player at 0.60)
  var PROP_WORLD_W = {          // world widths for roadside prop images
    "palm-tree": 1050,
    "cactus-rock": 980,
    "snow-pine": 900,
    "bounty-crate": 430
  };

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function wrap(v, len) { return ((v % len) + len) % len; }

  function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  /* ---------------------------------------------------------------- sky */

  // Sky photograph (assets/skies/<skyKey>.jpg) stretched over the top of
  // the frame, drifting slowly against the steering; gradient fallback in
  // the track's tint when the image has not loaded.
  function drawSky(ctx, W, horizonY, def, assets, skyOffset) {
    var img = assets && assets.skies ? assets.skies[def.skyKey] : null;
    var bandH = horizonY + 46;
    if (img && img.width) {
      var scale = Math.max(W / img.width, bandH / img.height) * 1.12;
      var dw = img.width * scale;
      var dh = img.height * scale;
      var shift = wrap(-skyOffset * 54, dw);
      var y = bandH - dh;
      for (var x = shift - dw; x < W; x += dw) {
        ctx.drawImage(img, x, y, dw, dh);
      }
    } else {
      var grad = ctx.createLinearGradient(0, 0, 0, bandH);
      grad.addColorStop(0, def.skyTint || "#6dcbf5");
      grad.addColorStop(1, def.groundFallback || "#f0d394");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, bandH);
    }
  }

  // Repeating silhouette layer: fn(ctx, x, horizonY, unit) paints one tile
  // of width `unit`; tiles scroll with parallax and wrap seamlessly.
  function tileLayer(ctx, W, horizonY, unit, offsetPx, fn) {
    var start = wrap(-offsetPx, unit) - unit;
    for (var x = start; x < W + unit; x += unit) fn(ctx, x, horizonY, unit);
  }

  function mesa(ctx, x, baseY, w, h, fill, strata) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + w * 0.10, baseY - h * 0.72);
    ctx.lineTo(x + w * 0.20, baseY - h);
    ctx.lineTo(x + w * 0.80, baseY - h);
    ctx.lineTo(x + w * 0.92, baseY - h * 0.66);
    ctx.lineTo(x + w, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = strata;
    ctx.fillRect(x + w * 0.16, baseY - h * 0.78, w * 0.68, h * 0.07);
    ctx.fillRect(x + w * 0.12, baseY - h * 0.52, w * 0.76, h * 0.06);
  }

  function palmSilhouette(ctx, x, baseY, h, fill, lean) {
    ctx.strokeStyle = fill;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, h * 0.045);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + lean * h * 0.10, baseY - h * 0.62, x + lean * h * 0.30, baseY - h);
    ctx.stroke();
    var tx = x + lean * h * 0.30;
    var ty = baseY - h;
    ctx.lineWidth = Math.max(2, h * 0.030);
    for (var i = 0; i < 6; i++) {
      var a = Math.PI * (0.08 + i * 0.17);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(
        tx + Math.cos(a) * h * 0.34, ty - Math.sin(a) * h * 0.30,
        tx + Math.cos(a) * h * 0.52, ty - Math.sin(a) * h * 0.30 + h * 0.20
      );
      ctx.stroke();
    }
  }

  function pineSilhouette(ctx, x, baseY, h, fill) {
    ctx.fillStyle = fill;
    for (var i = 0; i < 3; i++) {
      var w = h * (0.52 - i * 0.13);
      var yBase = baseY - h * i * 0.26;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, yBase);
      ctx.lineTo(x, yBase - h * 0.46);
      ctx.lineTo(x + w / 2, yBase);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(x - h * 0.035, baseY - h * 0.10, h * 0.07, h * 0.10);
  }

  /* ------------------------------------------------------- midgrounds */

  function midgroundCove(ctx, W, H, horizonY, skyOffset, time) {
    // Sea band with moving sparkle, sitting just above the sand horizon.
    var seaTop = horizonY - H * 0.085;
    var grad = ctx.createLinearGradient(0, seaTop, 0, horizonY + 8);
    grad.addColorStop(0, "#1d7fb8");
    grad.addColorStop(1, "#39c2c9");
    ctx.fillStyle = grad;
    ctx.fillRect(0, seaTop, W, horizonY + 8 - seaTop);
    ctx.fillStyle = "rgba(255,246,200,0.75)";
    for (var i = 0; i < 46; i++) {
      var sx = wrap(i * 173.3 - skyOffset * 210 - time * 26, W + 40) - 20;
      var sy = seaTop + 6 + ((i * 37) % Math.max(8, (horizonY - seaTop - 10)));
      ctx.fillRect(sx, sy, 12 + (i % 4) * 7, 2);
    }
    // Distant headland + a tall ship riding the parallax.
    tileLayer(ctx, W, horizonY, 1500, skyOffset * 150, function (c, x, hy) {
      c.fillStyle = "#2e8f6e";
      c.beginPath();
      c.moveTo(x + 60, hy + 4);
      c.quadraticCurveTo(x + 300, hy - 92, x + 560, hy + 4);
      c.closePath();
      c.fill();
      // ship
      var sx2 = x + 980, sy2 = hy - 26;
      c.fillStyle = "#5a3a26";
      c.beginPath();
      c.moveTo(sx2 - 74, sy2);
      c.lineTo(sx2 + 78, sy2);
      c.lineTo(sx2 + 52, sy2 + 26);
      c.lineTo(sx2 - 46, sy2 + 26);
      c.closePath();
      c.fill();
      c.strokeStyle = "#4a2f1f";
      c.lineWidth = 5;
      [-34, 4, 40].forEach(function (mx) {
        c.beginPath(); c.moveTo(sx2 + mx, sy2); c.lineTo(sx2 + mx, sy2 - 104); c.stroke();
      });
      c.fillStyle = "#fff4dc";
      [[-34, 52], [4, 64], [40, 46]].forEach(function (m) {
        c.beginPath();
        c.moveTo(sx2 + m[0], sy2 - 102);
        c.quadraticCurveTo(sx2 + m[0] + m[1], sy2 - 58, sx2 + m[0], sy2 - 16);
        c.closePath();
        c.fill();
      });
      c.fillStyle = "#ff5c4d";
      c.beginPath();
      c.moveTo(sx2 + 4, sy2 - 104);
      c.lineTo(sx2 + 34, sy2 - 96);
      c.lineTo(sx2 + 4, sy2 - 88);
      c.closePath();
      c.fill();
    });
    // Near palm silhouettes framing the road.
    tileLayer(ctx, W, horizonY + 26, 760, skyOffset * 330, function (c, x, hy) {
      palmSilhouette(c, x + 90, hy, 168, "#1e7a52", 1);
      palmSilhouette(c, x + 620, hy, 128, "#24915f", -1);
    });
  }

  function midgroundCanyon(ctx, W, H, horizonY, skyOffset) {
    // Low sun glow.
    var sunX = W * 0.78 - wrap(skyOffset * 40, 260);
    var glow = ctx.createRadialGradient(sunX, horizonY - 120, 8, sunX, horizonY - 120, 210);
    glow.addColorStop(0, "rgba(255,214,140,0.95)");
    glow.addColorStop(0.25, "rgba(255,160,90,0.55)");
    glow.addColorStop(1, "rgba(255,140,80,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 220, horizonY - 340, 440, 380);
    // Far mesa range, then a nearer range with the great stone arch.
    tileLayer(ctx, W, horizonY + 6, 1280, skyOffset * 130, function (c, x, hy) {
      mesa(c, x - 40, hy, 520, 148, "#a04a30", "rgba(255,190,130,0.35)");
      mesa(c, x + 520, hy, 640, 104, "#b35536", "rgba(255,200,140,0.30)");
    });
    tileLayer(ctx, W, horizonY + 14, 1640, skyOffset * 260, function (c, x, hy) {
      mesa(c, x - 120, hy, 560, 196, "#8c3d28", "rgba(255,180,120,0.28)");
      // natural arch: two pillars and a lintel, sky showing through
      c.fillStyle = "#7e3623";
      c.fillRect(x + 880, hy - 150, 64, 150);
      c.fillRect(x + 1148, hy - 150, 64, 150);
      c.beginPath();
      c.moveTo(x + 852, hy - 138);
      c.quadraticCurveTo(x + 1046, hy - 238, x + 1240, hy - 138);
      c.lineTo(x + 1240, hy - 104);
      c.quadraticCurveTo(x + 1046, hy - 186, x + 852, hy - 104);
      c.closePath();
      c.fill();
      c.fillStyle = "rgba(255,190,130,0.30)";
      c.fillRect(x + 880, hy - 96, 64, 9);
      c.fillRect(x + 1148, hy - 96, 64, 9);
      mesa(c, x + 1330, hy, 460, 150, "#93402a", "rgba(255,180,120,0.25)");
    });
  }

  function midgroundFrost(ctx, W, H, horizonY, skyOffset, time) {
    // Aurora ribbons breathing over the citadel.
    for (var band = 0; band < 3; band++) {
      var baseY = 44 + band * 34;
      var grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 90);
      grad.addColorStop(0, band === 1 ? "rgba(150,110,255,0)" : "rgba(80,255,190,0)");
      grad.addColorStop(0.5, band === 1 ? "rgba(150,110,255,0.34)" : "rgba(80,255,190,0.38)");
      grad.addColorStop(1, "rgba(80,255,190,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-40, baseY + Math.sin(time * 0.4 + band) * 12);
      for (var x = 0; x <= W + 80; x += 80) {
        ctx.lineTo(x, baseY + Math.sin(x / 240 + time * 0.55 + band * 1.7 - skyOffset * 0.6) * 26);
      }
      for (var x2 = W + 80; x2 >= -40; x2 -= 80) {
        ctx.lineTo(x2, baseY + 74 + Math.sin(x2 / 240 + time * 0.55 + band * 1.7 - skyOffset * 0.6) * 26);
      }
      ctx.closePath();
      ctx.fill();
    }
    // Snow mountain range.
    tileLayer(ctx, W, horizonY + 8, 1360, skyOffset * 140, function (c, x, hy) {
      [[-60, 560, 210], [430, 620, 168], [940, 540, 232]].forEach(function (m) {
        c.fillStyle = "#33507a";
        c.beginPath();
        c.moveTo(x + m[0], hy);
        c.lineTo(x + m[0] + m[1] / 2, hy - m[2]);
        c.lineTo(x + m[0] + m[1], hy);
        c.closePath();
        c.fill();
        c.fillStyle = "#eaf6ff";
        c.beginPath();
        var px = x + m[0] + m[1] / 2, py = hy - m[2];
        c.moveTo(px - m[1] * 0.13, py + m[2] * 0.30);
        c.lineTo(px, py);
        c.lineTo(px + m[1] * 0.13, py + m[2] * 0.30);
        c.lineTo(px + m[1] * 0.04, py + m[2] * 0.22);
        c.lineTo(px - m[1] * 0.04, py + m[2] * 0.26);
        c.closePath();
        c.fill();
      });
    });
    // Ice castle on its crag + near pines.
    tileLayer(ctx, W, horizonY + 16, 1720, skyOffset * 270, function (c, x, hy) {
      var cx = x + 1080;
      c.fillStyle = "#274a73";
      c.beginPath();
      c.moveTo(cx - 210, hy);
      c.lineTo(cx - 90, hy - 92);
      c.lineTo(cx + 120, hy - 92);
      c.lineTo(cx + 230, hy);
      c.closePath();
      c.fill();
      c.fillStyle = "#bfe6fb";
      c.fillRect(cx - 96, hy - 168, 192, 80);
      [[-96, 44, 128], [-26, 52, 168], [52, 44, 118]].forEach(function (t) {
        c.fillStyle = "#d6f0fd";
        c.fillRect(cx + t[0], hy - 88 - t[2], t[1], t[2]);
        c.fillStyle = "#3ce5ff";
        c.beginPath();
        c.moveTo(cx + t[0] - 7, hy - 88 - t[2]);
        c.lineTo(cx + t[0] + t[1] / 2, hy - 88 - t[2] - 58);
        c.lineTo(cx + t[0] + t[1] + 7, hy - 88 - t[2]);
        c.closePath();
        c.fill();
      });
      c.fillStyle = "#ffe9a3";
      for (var wy = 0; wy < 3; wy++) {
        for (var wx = 0; wx < 4; wx++) {
          if ((wx + wy) % 2 === 0) c.fillRect(cx - 76 + wx * 44, hy - 148 + wy * 26, 11, 15);
        }
      }
      pineSilhouette(c, x + 180, hy, 150, "#173d33");
      pineSilhouette(c, x + 330, hy, 112, "#1d4a3c");
      pineSilhouette(c, x + 1500, hy, 138, "#173d33");
    });
  }

  function drawMidground(ctx, W, H, horizonY, def, skyOffset, time) {
    if (def.id === "cinderCanyon") midgroundCanyon(ctx, W, H, horizonY, skyOffset);
    else if (def.id === "frostbiteCitadel") midgroundFrost(ctx, W, H, horizonY, skyOffset, time);
    else midgroundCove(ctx, W, H, horizonY, skyOffset, time);
  }

  /* ------------------------------------------------------------- road */

  // One road slice: verge, rumble strips, asphalt, lane paint, and the
  // checkered paint when this slice is the start/finish segment.
  function drawSegment(ctx, W, seg, p1, p2, isFinish) {
    var c = seg.color;
    ctx.fillStyle = c.grass;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);

    var r1 = p1.w * 0.16, r2 = p2.w * 0.16;
    polygon(ctx,
      p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y,
      p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
    polygon(ctx,
      p1.x + p1.w, p1.y, p1.x + p1.w + r1, p1.y,
      p2.x + p2.w + r2, p2.y, p2.x + p2.w, p2.y, c.rumble);
    polygon(ctx,
      p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
      p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);

    if (isFinish) {
      // Single checkered band across the full road width, two rows deep,
      // interpolated in perspective so it hugs the asphalt.
      var cols = 10, rows = 2;
      for (var row = 0; row < rows; row++) {
        var tA = row / rows, tB = (row + 1) / rows;
        var yA = lerp(p1.y, p2.y, tA), yB = lerp(p1.y, p2.y, tB);
        var xA = lerp(p1.x, p2.x, tA), xB = lerp(p1.x, p2.x, tB);
        var wA = lerp(p1.w, p2.w, tA), wB = lerp(p1.w, p2.w, tB);
        for (var col = 0; col < cols; col++) {
          var fA = -1 + (col / cols) * 2, fB = -1 + ((col + 1) / cols) * 2;
          polygon(ctx,
            xA + fA * wA, yA, xA + fB * wA, yA,
            xB + fB * wB, yB, xB + fA * wB, yB,
            (col + row) % 2 === 0 ? "#f7f7f2" : "#171a21");
        }
      }
      return; // no lane paint over the line
    }

    if (c.lane) {
      var lw1 = Math.max(1, p1.w * 0.016), lw2 = Math.max(1, p2.w * 0.016);
      [-1 / 3, 1 / 3].forEach(function (f) {
        polygon(ctx,
          p1.x + f * p1.w - lw1, p1.y, p1.x + f * p1.w + lw1, p1.y,
          p2.x + f * p2.w + lw2, p2.y, p2.x + f * p2.w - lw2, p2.y, c.lane);
      });
    }
  }

  // Glowing chevron pad painted on the asphalt.
  function drawBoostPad(ctx, p1, p2, pad, time) {
    var pulse = 0.55 + Math.sin(time * 7) * 0.25;
    var cx1 = p1.x + pad.offset * p1.w, cx2 = p2.x + pad.offset * p2.w;
    var hw1 = pad.width * p1.w, hw2 = pad.width * p2.w;
    ctx.save();
    ctx.globalAlpha = pulse;
    polygon(ctx,
      cx1 - hw1, p1.y, cx1 + hw1, p1.y,
      cx2 + hw2, p2.y, cx2 - hw2, p2.y, "#19c8e8");
    ctx.globalAlpha = Math.min(1, pulse + 0.35);
    ctx.fillStyle = "#d9fbff";
    ctx.beginPath();
    ctx.moveTo(cx1 - hw1 * 0.62, p1.y);
    ctx.lineTo(cx1, lerp(p1.y, p2.y, 0.55));
    ctx.lineTo(cx1 + hw1 * 0.62, p1.y);
    ctx.lineTo(cx1 + hw1 * 0.62, lerp(p1.y, p2.y, 0.30));
    ctx.lineTo(cx1, lerp(p1.y, p2.y, 0.82));
    ctx.lineTo(cx1 - hw1 * 0.62, lerp(p1.y, p2.y, 0.30));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------------------------- sprites in world */

  // Draw an image standing on the road plane: centre x, ground y, world
  // width projected through the segment scale. Returns the dest rect.
  function drawWorldImage(ctx, img, centreX, groundY, worldW, scale, W, maxDw) {
    var dw = worldW * scale * (W / 2);
    if (maxDw && dw > maxDw) dw = maxDw; /* near-camera props must not swallow the frame */
    if (dw < 2 || !img || !img.width) return null;
    var dh = dw * (img.height / img.width);
    ctx.drawImage(img, centreX - dw / 2, groundY - dh, dw, dh);
    return { x: centreX - dw / 2, y: groundY - dh, w: dw, h: dh };
  }

  function fogWash(ctx, rect, fog, fogColor) {
    if (!rect || fog < 0.04) return;
    ctx.save();
    ctx.globalAlpha = clamp(fog, 0, 0.85);
    ctx.fillStyle = fogColor;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }

  // Start/finish gantry: twin posts, checkered banner with the track
  // name, standing directly over the checkered line on segment 11.
  function drawGantry(ctx, def, p, time) {
    var postX = p.w * 1.30;
    var beamH = p.w * 0.62;
    var beamY = p.y - beamH;
    var postW = Math.max(3, p.w * 0.055);
    ctx.save();
    // posts
    [-1, 1].forEach(function (side) {
      var x = p.x + side * postX;
      ctx.fillStyle = "#2a2f3d";
      ctx.fillRect(x - postW / 2, beamY, postW, beamH);
      ctx.fillStyle = def.skyTint || "#ffb703";
      for (var i = 0; i < 4; i++) {
        ctx.fillRect(x - postW / 2, beamY + beamH * (0.14 + i * 0.22), postW, beamH * 0.09);
      }
      ctx.fillStyle = "#171a21";
      ctx.fillRect(x - postW * 0.95, p.y - postW * 0.5, postW * 1.9, postW * 0.5);
    });
    // banner beam
    var bx = p.x - postX - postW;
    var bw = postX * 2 + postW * 2;
    var bh = Math.max(10, p.w * 0.17);
    ctx.fillStyle = "#1d2230";
    ctx.fillRect(bx, beamY - bh, bw, bh);
    // checkered trim along the banner's lower edge
    var cell = bh * 0.34;
    for (var cx = bx, k = 0; cx < bx + bw - 1; cx += cell, k++) {
      ctx.fillStyle = k % 2 === 0 ? "#f7f7f2" : "#171a21";
      ctx.fillRect(cx, beamY - cell, Math.min(cell, bx + bw - cx), cell);
    }
    // track name + start lights
    if (bh > 20) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 " + Math.round(bh * 0.46) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((def.name || "TIBA-TIBA KART").toUpperCase(),
        p.x, beamY - bh + (bh - cell) / 2 + 1);
    }
    var lampR = Math.max(2, bh * 0.13);
    [-1, 0, 1].forEach(function (i) {
      var lx = p.x + i * lampR * 3.4;
      var lit = Math.sin(time * 2.4 + i * 1.3) > -0.2;
      ctx.fillStyle = lit ? "#37e08b" : "#14532d";
      ctx.beginPath();
      ctx.arc(lx, beamY + lampR * 1.7, lampR, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawCoin(ctx, x, groundY, worldW, scale, W, time, seed) {
    var r = Math.min(34, (worldW * scale * (W / 2)) / 2);
    if (r < 1.5) return;
    var bob = Math.sin(time * 3.2 + seed * 1.7) * r * 0.22;
    var cy = groundY - r * 1.55 + bob;
    var squish = Math.abs(Math.cos(time * 3.6 + seed)) * 0.82 + 0.18;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(x, groundY, r * 0.72, r * 0.20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(x, cy);
    ctx.scale(squish, 1);
    ctx.fillStyle = "#ffcf2e";
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.strokeStyle = "#e89b00";
    ctx.stroke();
    ctx.fillStyle = "#ffe98a";
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e89b00";
    ctx.font = "900 " + Math.round(r * 0.95) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", 0, r * 0.05);
    ctx.restore();
  }

  function drawSlick(ctx, x, groundY, halfW, time) {
    if (halfW < 3) return;
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = "#14161f";
    ctx.beginPath();
    ctx.ellipse(x, groundY, halfW, halfW * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#7a4fd0";
    ctx.beginPath();
    ctx.ellipse(x - halfW * 0.28, groundY - halfW * 0.05,
      halfW * 0.42, halfW * 0.10, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2ec5d8";
    ctx.beginPath();
    ctx.ellipse(x + halfW * 0.30, groundY + halfW * 0.04,
      halfW * 0.30, halfW * 0.08, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawProjectile(ctx, pr, x, groundY, scale, W, time) {
    var size = 300 * scale * (W / 2);
    if (size < 3) return;
    var cy = groundY - size * 0.55;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(x, groundY, size * 0.4, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    if (pr.type === "bomb") {
      ctx.fillStyle = "#1b1e28";
      ctx.beginPath(); ctx.arc(x, cy, size * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc(x - size * 0.15, cy - size * 0.16, size * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8a6a3b";
      ctx.lineWidth = Math.max(1.5, size * 0.05);
      ctx.beginPath();
      ctx.moveTo(x + size * 0.10, cy - size * 0.40);
      ctx.quadraticCurveTo(x + size * 0.34, cy - size * 0.62, x + size * 0.30, cy - size * 0.78);
      ctx.stroke();
      var spark = size * (0.10 + Math.abs(Math.sin(time * 26)) * 0.10);
      ctx.fillStyle = "#ffb703";
      ctx.beginPath();
      ctx.arc(x + size * 0.30, cy - size * 0.80, spark, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // chili rocket: red body, fins, flickering flame cone behind
      var flame = size * (0.55 + Math.sin(time * 34 + x) * 0.16);
      ctx.fillStyle = "#ff8a1e";
      ctx.beginPath();
      ctx.moveTo(x - size * 0.20, cy + size * 0.30);
      ctx.lineTo(x, cy + size * 0.30 + flame);
      ctx.lineTo(x + size * 0.20, cy + size * 0.30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd23e";
      ctx.beginPath();
      ctx.moveTo(x - size * 0.11, cy + size * 0.30);
      ctx.lineTo(x, cy + size * 0.30 + flame * 0.62);
      ctx.lineTo(x + size * 0.11, cy + size * 0.30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e63b2e";
      ctx.beginPath();
      ctx.ellipse(x, cy, size * 0.27, size * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff7a5c";
      ctx.beginPath();
      ctx.ellipse(x - size * 0.09, cy - size * 0.14, size * 0.10, size * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2a2f3d";
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        ctx.moveTo(x + side * size * 0.20, cy + size * 0.08);
        ctx.lineTo(x + side * size * 0.46, cy + size * 0.44);
        ctx.lineTo(x + side * size * 0.18, cy + size * 0.40);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = "#37b24d";
      ctx.beginPath();
      ctx.ellipse(x, cy - size * 0.48, size * 0.16, size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------ render */

  function render(ctx, W, H, track, camera, karts, assets, hazards, projectiles, worldTime, hitFx) {
    var cfg = window.TTK.ROAD_CONFIG;
    var def = track.def;
    var segments = track.segments;
    var numSegs = segments.length;
    var segLen = cfg.segmentLength;
    var roadWidth = cfg.roadWidth;
    var drawDist = cfg.drawDistance;
    var time = worldTime || 0;

    var cameraDepth = 1 / Math.tan((camera.fov / 2) * Math.PI / 180);
    var horizonY = H / 2 + (camera.pitchOffset || 0);

    // Camera height rides the hill under the camera position.
    var camSegIdx = Math.floor(wrap(camera.z, track.trackLength) / segLen) % numSegs;
    var camSeg = segments[camSegIdx];
    var camFrac = (wrap(camera.z, track.trackLength) % segLen) / segLen;
    var camY = cfg.cameraHeight + lerp(camSeg.p1.world.y, camSeg.p2.world.y, camFrac);
    var camX = (camera.x || 0) * roadWidth;

    drawSky(ctx, W, horizonY, def, assets, camera.skyOffset || 0);
    drawMidground(ctx, W, H, horizonY, def, camera.skyOffset || 0, time);

    // Ground base under the horizon; segment verges paint over it.
    ctx.fillStyle = def.groundFallback || "#888888";
    ctx.fillRect(0, horizonY, W, H - horizonY);

    /* Project the visible stretch of road, near to far, accumulating the
       curve so bends swing the whole road sideways. Each segment keeps
       its projected ends + hill clip for the sprite pass. */
    var baseIdx = camSegIdx;
    var x = 0, dx = -(camSeg.curve * camFrac);
    var maxY = H;
    var projected = []; // {seg, p1, p2, fog, clip, looped}
    for (var n = 0; n < drawDist; n++) {
      var seg = segments[(baseIdx + n) % numSegs];
      var looped = (baseIdx + n) >= numSegs;
      var zOff = looped ? track.trackLength : 0;

      var p1 = project(seg.p1.world, x, camX, camY, camera.z, zOff,
        cameraDepth, roadWidth, W, H, camera.pitchOffset || 0);
      var p2 = project(seg.p2.world, x + dx, camX, camY, camera.z, zOff,
        cameraDepth, roadWidth, W, H, camera.pitchOffset || 0);
      x += dx;
      dx += seg.curve;

      seg.p1.screen = p1;
      seg.p2.screen = p2;
      var fog = Math.pow(n / drawDist, 2.1) * 0.92;
      seg.fog = fog;
      seg.clip = maxY;

      if (p1.dz <= cameraDepth || p2.y >= p1.y || p2.y >= maxY) {
        continue; // behind camera, back-facing slice, or hidden by a hill
      }
      drawSegment(ctx, W, seg, p1, p2, seg.index === FINISH_SEGMENT);
      if (seg.boostPad) drawBoostPad(ctx, p1, p2, seg.boostPad, time);
      if (fog > 0.02) {
        ctx.save();
        ctx.globalAlpha = fog;
        ctx.fillStyle = def.fogColor;
        ctx.fillRect(0, p2.y, W, p1.y - p2.y);
        ctx.restore();
      }
      projected.push(seg);
      maxY = p1.y;
    }

    /* Sprite pass: gather everything standing on the road, sort far to
       near, then paint with each segment's hill clip applied. */
    var drawables = [];
    projected.forEach(function (seg) {
      var p1 = seg.p1.screen;
      var relZ = p1.dz;
      (seg.sprites || []).forEach(function (spr) {
        drawables.push({ kind: "prop", z: relZ, seg: seg, spr: spr });
      });
      (seg.pickups || []).forEach(function (pk) {
        if (pk.respawnTimer > 0) return;
        drawables.push({ kind: pk.type, z: relZ, seg: seg, pk: pk });
      });
      if (seg.index === FINISH_SEGMENT) {
        drawables.push({ kind: "gantry", z: relZ, seg: seg });
      }
    });

    // Free-moving things resolve their road position by interpolation
    // inside whichever segment they currently occupy.
    function placeOnRoad(worldX, worldZ) {
      var rel = wrap(worldZ - camera.z, track.trackLength);
      if (rel < 140 || rel > drawDist * segLen) return null;
      var idx = Math.floor(wrap(worldZ, track.trackLength) / segLen) % numSegs;
      var seg = segments[idx];
      if (!seg.p1.screen || !seg.p2.screen) return null;
      var frac = (wrap(worldZ, track.trackLength) % segLen) / segLen;
      var a = seg.p1.screen, b = seg.p2.screen;
      // Segment may hold stale projection from a previous lap view; the
      // dz check keeps only geometry projected this frame in range.
      if (Math.abs(a.dz - rel) > segLen * 2.5) return null;
      var centreX = lerp(a.x, b.x, frac);
      var halfW = lerp(a.w, b.w, frac);
      return {
        x: centreX + worldX * halfW,
        y: lerp(a.y, b.y, frac),
        scale: lerp(a.scale, b.scale, frac),
        halfW: halfW,
        clip: seg.clip == null ? H : seg.clip,
        fog: seg.fog || 0,
        rel: rel
      };
    }

    (hazards || []).forEach(function (hz) {
      var spot = placeOnRoad(hz.x, hz.z);
      if (spot) drawables.push({ kind: "slick", z: spot.rel, spot: spot, hz: hz });
    });
    (projectiles || []).forEach(function (pr) {
      var spot = placeOnRoad(pr.x, pr.z);
      if (spot) drawables.push({ kind: "projectile", z: spot.rel, spot: spot, pr: pr });
    });
    (karts || []).forEach(function (kart) {
      if (kart.isPlayer) return; // main.js anchors the player last
      var spot = placeOnRoad(kart.x, kart.z);
      if (spot) drawables.push({ kind: "kart", z: spot.rel, spot: spot, kart: kart });
    });

    drawables.sort(function (a, b) { return b.z - a.z; });

    drawables.forEach(function (d) {
      var clipY = d.spot ? d.spot.clip : (d.seg.clip == null ? H : d.seg.clip);
      ctx.save();
      if (clipY < H) {
        ctx.beginPath();
        ctx.rect(0, 0, W, clipY);
        ctx.clip();
      }
      if (d.kind === "prop") {
        var p = d.seg.p1.screen;
        var img = assets && assets.props ? assets.props[d.spr.key] : null;
        var worldW = (PROP_WORLD_W[d.spr.key] || 900) * (d.spr.scale || 1);
        var rect = drawWorldImage(ctx, img,
          p.x + d.spr.offset * p.w, p.y, worldW, p.scale, W);
        fogWash(ctx, rect, d.seg.fog, def.fogColor);
      } else if (d.kind === "crate") {
        var cp = d.seg.p1.screen;
        var bobY = Math.sin(time * 2.6 + d.seg.index) * 26 * cp.scale * (W / 2) * 0.14;
        var crateImg = assets && assets.props ? assets.props["bounty-crate"] : null;
        var crect = drawWorldImage(ctx, crateImg,
          cp.x + d.pk.offset * cp.w, cp.y - Math.abs(bobY),
          PROP_WORLD_W["bounty-crate"], cp.scale, W, 150);
        fogWash(ctx, crect, d.seg.fog, def.fogColor);
      } else if (d.kind === "coin") {
        var kp = d.seg.p1.screen;
        drawCoin(ctx, kp.x + d.pk.offset * kp.w, kp.y, 270, kp.scale, W, time, d.seg.index);
      } else if (d.kind === "gantry") {
        drawGantry(ctx, def, d.seg.p1.screen, time);
      } else if (d.kind === "slick") {
        drawSlick(ctx, d.spot.x, d.spot.y, d.spot.halfW * 0.30, time);
      } else if (d.kind === "projectile") {
        drawProjectile(ctx, d.pr, d.spot.x, d.spot.y, d.spot.scale, W, time);
      } else if (d.kind === "kart" && d.spot.y <= H + 24) {
        /* a rival just behind the camera projects below the frame;
           without this its name tag floats alone at the bottom edge */
        // Perspective-true rival size: same dz as the player (640 world
        // units behind the camera) projects to exactly player width.
        // The cap guarantees a rival alongside or just ahead can never
        // loom larger than the player's own kart.
        var rivalScale = Math.min(PLAYER_SCALE_CAP,
          (KART_WORLD_W * d.spot.scale * (W / 2)) / 320);
        if (d.spot.rel < 300) ctx.globalAlpha = clamp((d.spot.rel - 140) / 160, 0, 1);
        window.TTK.spriteRenderer.drawKart(
          ctx, assets, d.kart, d.spot.x, d.spot.y, rivalScale, hitFx);
      }
      ctx.restore();
    });
  }

  // Project one segment end. curveX is the accumulated sideways bend in
  // world units; the camera sits at (camX, camY, cameraZ).
  function project(world, curveX, camX, camY, cameraZ, zOff, cameraDepth, roadWidth, W, H, pitch) {
    var dz = (world.z + zOff) - cameraZ;
    var scale = cameraDepth / Math.max(1, dz);
    return {
      dz: dz,
      scale: scale,
      x: W / 2 + scale * (curveX - camX) * (W / 2),
      y: H / 2 + pitch - scale * (world.y - camY) * (H / 2),
      w: scale * roadWidth * (W / 2)
    };
  }

  return { render: render };
})();
