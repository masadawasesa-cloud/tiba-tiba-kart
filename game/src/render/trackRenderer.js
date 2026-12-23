/* Tiba-tiba Kart — pseudo-3D world renderer.
 *
 * render(ctx, W, H, track, camera, karts, assets, hazards, projectiles,
 *        worldTime, hitFx)
 *
 * Draws everything behind the player kart: the mirror-tiled sky image
 * (the only scenery besides the roadside prop sprites), the segmented
 * road with rumble strips and lane paint, the checkered start/finish
 * paint on segments 11-12 under its gantry on segment 11, roadside
 * props, crates, coins, boost pads, hazards, projectiles and rival
 * karts. HUD and the player kart belong to other files.
 *
 * Projection is the classic segment model: each segment end is projected
 * with scale = cameraDepth / dz, and road half-width and sprite sizes
 * all derive from that one scale, so perspective stays continuous.
 * Rival scale is min(0.90, 0.90 * (640 / max(640, relZ))^0.52) for
 * relZ in (460, 42000), skipped at scale <= 0.12, so a rival can never
 * out-size the player.
 */
window.TTK = window.TTK || {};

window.TTK.trackRenderer = (function createTrackRenderer() {
  "use strict";

  var FINISH_SEGMENT = 11;      // gantry segment; checkered paint spans 11-12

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

  // Scenery comes only from the sky image (mirror-tiled so its edges
  // never seam) and the roadside prop sprites — nothing is drawn in
  // between. skyTint fills the whole frame, groundFallback sits below
  // the horizon, the sky tiles overlap 60px past it, and a fog gradient
  // softens the join.
  function drawSky(ctx, W, H, horizonY, def, assets, skyOffset) {
    ctx.fillStyle = def.skyTint || "#6dcbf5";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = def.groundFallback || "#888888";
    ctx.fillRect(0, horizonY, W, H - horizonY);

    var img = assets && assets.skies ? assets.skies[def.skyKey] : null;
    if (img && img.width) {
      var skyW = W * 1.25;
      var scrollX = ((-skyOffset * 420) % (2 * skyW) + 2 * skyW) % (2 * skyW);
      for (var i = -2; i <= 2; i++) {
        var x = scrollX + i * skyW;
        if (i % 2 !== 0) {
          ctx.save();
          ctx.translate(x + skyW, horizonY - 410);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, skyW, 470);
          ctx.restore();
        } else {
          ctx.drawImage(img, x, horizonY - 410, skyW, 470);
        }
      }
    }

    var fog = ctx.createLinearGradient(0, horizonY - 48, 0, horizonY + 86);
    fog.addColorStop(0, "rgba(0,0,0,0)");
    fog.addColorStop(0.5, def.fogColor || "rgba(255,255,255,0.35)");
    fog.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, horizonY - 48, W, 134);
  }

  /* ------------------------------------------------------------- road */

  // One road slice: verge, rumble strips, asphalt, lane paint, and the
  // checkered paint when this slice is the start/finish segment.
  function drawSegment(ctx, W, seg, p1, p2, isFinish) {
    var c = seg.color;
    ctx.fillStyle = c.grass;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);

    var r1 = p1.w / 8.5, r2 = p2.w / 8.5;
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
      // Checkered paint on segments 11-12 only: 10 tiles across, the
      // second segment offset by one tile so the pair reads as a
      // two-row checkerboard hugging the asphalt.
      var cols = 10;
      for (var col = 0; col < cols; col++) {
        var fA = -1 + (col / cols) * 2, fB = -1 + ((col + 1) / cols) * 2;
        polygon(ctx,
          p1.x + fA * p1.w, p1.y, p1.x + fB * p1.w, p1.y,
          p2.x + fB * p2.w, p2.y, p2.x + fA * p2.w, p2.y,
          (col + seg.index) % 2 === 0 ? "white" : "#1b1d24");
      }
      return; // no lane paint over the line
    }

    if (c.lane) {
      var lw1 = p1.w / 46, lw2 = p2.w / 46;
      [-1, 1].forEach(function (side) {
        polygon(ctx,
          p1.x + side * p1.w / 3 - lw1, p1.y, p1.x + side * p1.w / 3 + lw1, p1.y,
          p2.x + side * p2.w / 3 + lw2, p2.y, p2.x + side * p2.w / 3 - lw2, p2.y, c.lane);
      });
    }
  }

  // Boost pad painted on the asphalt: half-width 0.34 of the road
  // half-width, colour pulsing cyan / gold / pink.
  function drawBoostPad(ctx, p1, p2, pad, time, idx) {
    var colors = ["#00f6ff", "#ffd83d", "#ff5ed4"];
    var cx1 = p1.x + pad.offset * p1.w, cx2 = p2.x + pad.offset * p2.w;
    var hw1 = 0.34 * p1.w, hw2 = 0.34 * p2.w;
    polygon(ctx,
      cx1 - hw1, p1.y, cx1 + hw1, p1.y,
      cx2 + hw2, p2.y, cx2 - hw2, p2.y,
      colors[(Math.floor(time * 12) + idx) % 3]);
  }

  /* ------------------------------------------------- sprites in world */

  // Roadside prop sprite standing on the road plane: height is
  // sw * 0.96 * the prop's own scale (sw = road half-width on screen),
  // width follows the image aspect. Returns the dest rect for haze.
  function drawProp(ctx, img, centreX, groundY, sw, scale) {
    if (!img || !img.width) return null;
    var h = sw * 0.96 * scale;
    if (h < 2) return null;
    var dw = h * (img.width / img.height);
    ctx.drawImage(img, centreX - dw / 2, groundY - h, dw, h);
    return { x: centreX - dw / 2, y: groundY - h, w: dw, h: h };
  }

  function hazeWash(ctx, rect, haze, fogColor) {
    if (!rect || haze <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp(haze, 0, 0.42);
    ctx.fillStyle = fogColor;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }

  // Start/finish gantry over segment 11: red posts with three white
  // stripes just outside the road edges, navy banner with gold stroke,
  // checkered end caps and the game name in gold.
  function drawGantry(ctx, p) {
    var sx = p.x, sy = p.y, sw = p.w;
    var postW = Math.max(12, sw * 0.11);
    var archH = Math.max(72, sw * 0.68);
    var bH = Math.max(28, archH * 0.34);
    var topY = sy - archH;
    var bannerX = sx - sw - postW;
    var bannerW = 2 * sw + 2 * postW;
    ctx.save();
    [sx - sw - postW, sx + sw].forEach(function (postX) {
      ctx.fillStyle = "#e83e36";
      ctx.fillRect(postX, topY, postW, archH);
      ctx.fillStyle = "white";
      var stripeH = Math.max(6, postW * 0.38);
      for (var i = 0; i < 3; i++) {
        var stripeY = topY + bH + (archH - bH) * (i + 0.5) / 3 - stripeH / 2;
        ctx.fillRect(postX, stripeY, postW, stripeH);
      }
    });
    ctx.fillStyle = "#121c33";
    ctx.fillRect(bannerX, topY, bannerW, bH);
    [bannerX, bannerX + bannerW - bH].forEach(function (capX) {
      var cell = bH / 2;
      for (var row = 0; row < 2; row++) {
        for (var col = 0; col < 2; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? "white" : "#1b1d24";
          ctx.fillRect(capX + col * cell, topY + row * cell, cell, cell);
        }
      }
    });
    ctx.strokeStyle = "gold";
    ctx.lineWidth = Math.max(2, bH * 0.06);
    ctx.strokeRect(bannerX, topY, bannerW, bH);
    ctx.fillStyle = "#ffdf40";
    ctx.font = "900 " + (bH * 0.56) + "px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TIBA-TIBA KART", sx, topY + bH / 2);
    ctx.restore();
  }

  function drawCoin(ctx, x, groundY, size, time, seed) {
    var r = size / 2;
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

  function drawSlick(ctx, x, groundY, size, time) {
    var halfW = size / 2;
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

  function drawProjectile(ctx, pr, x, groundY, size, time) {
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
    var horizonY = Math.round(H * 0.50 + (camera.pitchOffset || 0));

    // Camera height rides the hill under the camera position.
    var camSegIdx = Math.floor(wrap(camera.z, track.trackLength) / segLen) % numSegs;
    var camSeg = segments[camSegIdx];
    var camFrac = (wrap(camera.z, track.trackLength) % segLen) / segLen;
    var camY = cfg.cameraHeight + lerp(camSeg.p1.world.y, camSeg.p2.world.y, camFrac);
    var camX = (camera.x || 0) * roadWidth;

    drawSky(ctx, W, H, horizonY, def, assets, camera.skyOffset || 0);

    /* Project the visible stretch of road, near to far, accumulating the
       curve so bends swing the whole road sideways. Each segment keeps
       its projected ends + hill clip for the sprite pass. */
    var baseIdx = camSegIdx;
    var x = 0, dx = -(camSeg.curve * camFrac);
    var maxY = H;
    var projected = []; // {seg, p1, p2, haze, clip, looped}
    for (var n = 0; n < drawDist; n++) {
      var seg = segments[(baseIdx + n) % numSegs];
      var looped = (baseIdx + n) >= numSegs;
      var zOff = looped ? track.trackLength : 0;

      var p1 = project(seg.p1.world, x, camX, camY, camera.z, zOff,
        cameraDepth, roadWidth, W, H, horizonY);
      var p2 = project(seg.p2.world, x + dx, camX, camY, camera.z, zOff,
        cameraDepth, roadWidth, W, H, horizonY);
      x += dx;
      dx += seg.curve;

      seg.p1.screen = p1;
      seg.p2.screen = p2;
      // Haze only past 62% of the draw distance, ramping to 0.42.
      var haze = n / drawDist > 0.62
        ? ((n / drawDist - 0.62) / 0.38) * 0.42 : 0;
      seg.haze = haze;
      seg.clip = maxY;

      if (p1.dz <= cameraDepth || p2.y >= p1.y || p2.y >= maxY) {
        continue; // behind camera, back-facing slice, or hidden by a hill
      }
      drawSegment(ctx, W, seg, p1, p2,
        seg.index === FINISH_SEGMENT || seg.index === FINISH_SEGMENT + 1);
      if (seg.boostPad) drawBoostPad(ctx, p1, p2, seg.boostPad, time, seg.index);
      if (haze > 0) {
        ctx.save();
        ctx.globalAlpha = haze;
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
        haze: seg.haze || 0,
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
        var rect = drawProp(ctx, img,
          p.x + d.spr.offset * p.w, p.y, p.w, d.spr.scale || 1);
        hazeWash(ctx, rect, d.seg.haze, def.fogColor);
      } else if (d.kind === "crate") {
        var cp = d.seg.p1.screen;
        var bobY = Math.sin(time * 2.6 + d.seg.index) * 26 * cp.scale * (W / 2) * 0.14;
        var crateImg = assets && assets.props ? assets.props["bounty-crate"] : null;
        var crateSize = cp.w * 0.30;
        var crect = null;
        if (crateImg && crateImg.width && crateSize >= 2) {
          crect = {
            x: cp.x + d.pk.offset * cp.w - crateSize / 2,
            y: cp.y - Math.abs(bobY) - crateSize,
            w: crateSize, h: crateSize
          };
          ctx.drawImage(crateImg, crect.x, crect.y, crateSize, crateSize);
        }
        hazeWash(ctx, crect, d.seg.haze, def.fogColor);
      } else if (d.kind === "coin") {
        var kp = d.seg.p1.screen;
        drawCoin(ctx, kp.x + d.pk.offset * kp.w, kp.y, kp.w * 0.17, time, d.seg.index);
      } else if (d.kind === "gantry") {
        drawGantry(ctx, d.seg.p1.screen);
      } else if (d.kind === "slick") {
        drawSlick(ctx, d.spot.x, d.spot.y, d.spot.halfW * 0.24, time);
      } else if (d.kind === "projectile") {
        drawProjectile(ctx, d.pr, d.spot.x, d.spot.y, d.spot.halfW * 0.24, time);
      } else if (d.kind === "kart" && d.spot.y <= H + 24) {
        /* a rival just behind the camera projects below the frame;
           without this its name tag floats alone at the bottom edge */
        var relZ = d.spot.rel;
        if (relZ > 460 && relZ < 42000) {
          var rivalScale = Math.min(0.90,
            0.90 * Math.pow(640 / Math.max(640, relZ), 0.52));
          if (rivalScale > 0.12) {
            window.TTK.spriteRenderer.drawKart(
              ctx, assets, d.kart, d.spot.x, d.spot.y, rivalScale, hitFx);
          }
        }
      }
      ctx.restore();
    });
  }

  // Project one segment end. curveX is the accumulated sideways bend in
  // world units; the camera sits at (camX, camY, cameraZ).
  function project(world, curveX, camX, camY, cameraZ, zOff, cameraDepth, roadWidth, W, H, horizonY) {
    var dz = (world.z + zOff) - cameraZ;
    var scale = cameraDepth / Math.max(1, dz);
    return {
      dz: dz,
      scale: scale,
      x: W / 2 + scale * (curveX - camX) * (W / 2),
      y: horizonY - scale * (world.y - camY) * (H / 2),
      w: scale * roadWidth * (W / 2)
    };
  }

  return { render: render };
})();
