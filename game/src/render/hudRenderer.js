/* Tiba-tiba Kart — in-race HUD (canvas).
   Title / select / pause / finish are DOM screens owned by main.js;
   this module only draws the race overlay: rank, lap, coins, item slot,
   minimap + timer, speed, racer plate, banners, countdown. */
window.TTK = window.TTK || {};

window.TTK.hudRenderer = (function createHudRenderer() {
  "use strict";

  var FONT = "'Trebuchet MS', sans-serif";
  var INK = "#ffffff";
  var PANEL = "rgba(12, 20, 40, 0.78)";
  var PANEL_EDGE = "rgba(255, 255, 255, 0.25)";

  // Minimap outline is derived once per track object and reused.
  var mapCache = { track: null, points: null };

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function panel(ctx, x, y, w, h, radius, fill, edge) {
    var r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  }

  function text(ctx, str, x, y, weight, size, color, align, family) {
    ctx.font = weight + " " + size + "px " + (family || FONT);
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color || INK;
    ctx.fillText(str, x, y);
  }

  // Outlined variant for the lap banner, which sits over the world.
  function outlinedText(ctx, str, x, y, weight, size, color, align) {
    ctx.font = weight + " " + size + "px " + FONT;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(6, 10, 24, 0.85)";
    ctx.lineWidth = Math.max(3, size * 0.16);
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color || INK;
    ctx.fillText(str, x, y);
  }

  function ordinal(rank) {
    return rank + (rank === 1 ? "ST" : rank === 2 ? "ND" : rank === 3 ? "RD" : "TH");
  }

  function formatTime(seconds) {
    var t = Math.max(0, seconds || 0);
    var m = Math.floor(t / 60);
    var s = t - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  }

  /* ---- top-left: rank box, lap box, coins box ---- */
  function drawRankLapCoins(ctx, player, karts, totalLaps) {
    var rank = clamp(player.rank || karts.length || 1, 1, 99);
    panel(ctx, 22, 20, 128, 86, 18, "rgba(12, 20, 40, 0.78)", PANEL_EDGE);
    text(ctx, ordinal(rank), 86, 62, 900, 50, rank === 1 ? "#ffd93b" : INK, "center");

    var lap = clamp(player.lap || 1, 1, totalLaps);
    panel(ctx, 162, 24, 152, 42, 14, PANEL, PANEL_EDGE);
    text(ctx, "LAP", 178, 46, 800, 22, "rgba(255,255,255,0.75)", "left");
    text(ctx, lap + "/" + totalLaps, 300, 46, 800, 22, INK, "right");

    var coins = clamp(player.coins || 0, 0, 10);
    panel(ctx, 162, 74, 152, 32, 14, PANEL, PANEL_EDGE);
    ctx.beginPath();
    ctx.arc(182, 90, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd93b";
    ctx.fill();
    ctx.strokeStyle = "rgba(6,10,24,0.55)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, coins >= 10 ? coins + " JUICED" : coins + " / 10",
      199, 90, 900, 18, "#ffd93b", "left");
  }

  /* ---- top-center: item slot (icon only, no name card) ---- */
  function drawItemSlot(ctx, width, player, time) {
    var x = width / 2 - 44, y = 20;
    var items = window.TTK.ITEMS || {};
    var info = null;

    if (player.rouletteTimer > 0) {
      var keys = Object.keys(items);
      if (keys.length) info = items[keys[Math.floor(time * 14) % keys.length]];
    } else if (player.item) {
      info = items[player.item] || null;
    }

    panel(ctx, x, y, 88, 88, 20, "rgba(12, 20, 40, 0.82)", PANEL_EDGE);
    if (!info) {
      text(ctx, "ITEM", width / 2, y + 44, 700, 12, "rgba(255,255,255,0.65)", "center");
      return;
    }
    text(ctx, info.icon, width / 2, y + 38, 900, 46, INK, "center");
    text(ctx, "[E / ENTER]", width / 2, y + 70, 800, 11, "rgba(255,255,255,0.75)", "center");
  }

  /* ---- top-right: minimap (outline integrated from segment curves) + timer ---- */
  function minimapPoints(track) {
    if (mapCache.track === track && mapCache.points) return mapCache.points;
    var segments = (track && track.segments) || [];
    var points = [];
    var heading = -Math.PI / 2, px = 0, py = 0;
    var minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (var i = 0; i < segments.length; i++) {
      points.push({ x: px, y: py });
      heading += (segments[i].curve || 0) * 0.011;
      px += Math.cos(heading);
      py += Math.sin(heading);
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    var spanX = Math.max(1, maxX - minX), spanY = Math.max(1, maxY - minY);
    points.forEach(function (p) { p.x = (p.x - minX) / spanX; p.y = (p.y - minY) / spanY; });
    mapCache = { track: track, points: points };
    return points;
  }

  function drawMinimapTimer(ctx, width, player, karts, track) {
    var x = width - 166, y = 20, w = 144, h = 110;
    panel(ctx, x, y, w, h, 18, PANEL, PANEL_EDGE);

    var points = minimapPoints(track);
    var mx = x + 14, my = y + 12, mw = w - 28, mh = h - 24;
    if (points.length > 1) {
      ctx.beginPath();
      points.forEach(function (p, i) {
        var sx = mx + p.x * mw, sy = my + p.y * mh;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 5;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "rgba(20,32,60,0.9)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    var trackLength = (track && track.trackLength) || 1;
    var segLen = (window.TTK.ROAD_CONFIG && window.TTK.ROAD_CONFIG.segmentLength) || 200;
    karts.forEach(function (kart) {
      if (!points.length) return;
      var idx = Math.floor((((kart.z || 0) % trackLength) + trackLength) % trackLength / segLen);
      var p = points[clamp(idx, 0, points.length - 1)];
      ctx.beginPath();
      ctx.arc(mx + p.x * mw, my + p.y * mh, kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = (kart.racer && kart.racer.accent) || "#ffffff";
      ctx.fill();
      ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(6,10,24,0.7)";
      ctx.lineWidth = kart.isPlayer ? 2.5 : 1.5;
      ctx.stroke();
    });

    panel(ctx, width - 166, 138, 144, 30, 10, PANEL, PANEL_EDGE);
    text(ctx, formatTime(player.raceTime), width - 94, 154, 800, 16, INK, "center",
      "'Courier New', monospace");
  }

  /* ---- banners: TIBA-TIBA event strip + lap banner (no queue) ---- */
  function drawEventBanner(ctx, width, eventState) {
    /* eventState.timer is the 12s effect duration; banner only
       for its first beats, not the whole effect. */
    if (!eventState || !(eventState.timer > 0) || !eventState.label) return;
    var label = eventState.label.replace(/^TIBA-TIBA:\s*/, "");
    panel(ctx, width / 2 - 180, 118, 360, 40, 14, "rgba(204, 34, 102, 0.88)", "#ffd93b");
    text(ctx, "TIBA-TIBA! " + label, width / 2, 139, 900, 18, INK, "center");
  }

  function drawLapBanner(ctx, width, height, lapBanner) {
    if (!lapBanner || !(lapBanner.timer > 0) || !lapBanner.text) return;
    outlinedText(ctx, lapBanner.text, width / 2, height * 0.28, 900, 58,
      lapBanner.color || "#ffd93b", "center");
  }

  /* ---- bottom-left: racer name + passive + status ---- */
  function drawRacerPlate(ctx, height, player) {
    var racer = player.racer || {};
    panel(ctx, 22, height - 74, 240, 52, 14, PANEL, PANEL_EDGE);
    var title = (racer.name || "Pembalap") +
      (racer.passiveName ? " · " + racer.passiveName : "");
    text(ctx, title, 36, height - 54, 900, 17, INK, "left");

    var status = player.status || "", statusColor = "rgba(255,255,255,0.75)";
    if (player.spinTimer > 0) { status = "PUSING!"; statusColor = "#ff8a7a"; }
    else if (player.warpTimer > 0) { status = "WARP!"; statusColor = "#ff66ee"; }
    else if (player.shieldTimer > 0) { status = "PERISAI"; statusColor = "#33d6ff"; }
    else if (player.boostTimer > 0) { status = "TURBO!"; statusColor = "#4ce8ff"; }
    else if (player.offRoad) { status = "KELUAR JALAN"; statusColor = "#ffb020"; }
    if (status) text(ctx, status, 36, height - 35, 700, 12, statusColor, "left");
  }

  /* ---- bottom-right: speedometer + boost bar ---- */
  function drawSpeed(ctx, width, height, player) {
    var x = width - 210, y = height - 108;
    panel(ctx, x, y, 188, 86, 18, PANEL, PANEL_EDGE);
    // kart speed units -> km/h (racer maxSpeed 295 reads as ~158 km/h)
    var kmh = Math.max(0, Math.round((player.speed || 0) * 0.535));
    var boosting = player.boostTimer > 0 || player.warpTimer > 0;
    text(ctx, String(kmh), width - 86, height - 70, 900, 46,
      boosting ? "#4ce8ff" : INK, "right");
    text(ctx, "KM/H", width - 78, height - 58, 800, 16,
      "rgba(255,255,255,0.7)", "left");

    var maxSpeed = (player.racer && player.racer.stats && player.racer.stats.maxSpeed) || 300;
    var ratio = clamp((player.speed || 0) / maxSpeed, 0, 1);
    panel(ctx, x + 16, y + 62, 156, 10, 5, "rgba(255,255,255,0.18)", null);
    if (ratio > 0) {
      panel(ctx, x + 16, y + 62, 156 * ratio, 10, 5,
        boosting ? "#4ce8ff" : "#ffd93b", null);
    }
  }

  /* ---- countdown box: start-light dots + number ---- */
  function drawCountdown(ctx, width, height, countdown) {
    if (!countdown || !countdown.active || !countdown.display) return;
    var isGo = countdown.display.indexOf("GO") === 0;
    var cx = width / 2, cy = height * 0.42;

    panel(ctx, cx - 90, cy - 55, 180, 110, 20, "rgba(12, 20, 40, 0.82)", PANEL_EDGE);
    for (var i = 0; i < 3; i++) {
      var lit = isGo || (3 - i) >= (countdown.step || 0);
      ctx.beginPath();
      ctx.arc(cx - 44 + i * 44, cy - 28, 14, 0, Math.PI * 2);
      ctx.fillStyle = isGo ? "#39ff88" : (lit ? "#ff4444" : "rgba(255,255,255,0.18)");
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    text(ctx, countdown.display, cx, cy + 24, 900, 44,
      isGo ? "#39ff88" : "#ffd93b", "center");
  }

  function draw(ctx, width, height, state) {
    if (!ctx || !state || !state.player) return;
    var player = state.player;
    var karts = state.karts || [player];
    var totalLaps = (window.TTK.ROAD_CONFIG && window.TTK.ROAD_CONFIG.laps) || 3;
    var time = state.time || 0;

    ctx.save();
    drawRankLapCoins(ctx, player, karts, totalLaps);
    drawItemSlot(ctx, width, player, time);
    drawMinimapTimer(ctx, width, player, karts, state.track);
    drawEventBanner(ctx, width, state.eventState);
    drawLapBanner(ctx, width, height, state.lapBanner);
    drawRacerPlate(ctx, height, player);
    drawSpeed(ctx, width, height, player);
    drawCountdown(ctx, width, height, state.countdown);
    ctx.restore();
  }

  return { draw: draw };
})();
