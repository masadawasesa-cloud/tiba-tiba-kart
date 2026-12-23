/* Tiba-tiba Kart — in-race HUD (canvas).
   Title / select / pause / finish are DOM screens owned by main.js;
   this module only draws the race overlay: position, lap, coins,
   item slot, minimap + timer, speed, racer plate, banners, countdown. */
window.TTK = window.TTK || {};

window.TTK.hudRenderer = (function createHudRenderer() {
  "use strict";

  var FONT = "'Trebuchet MS', system-ui, sans-serif";
  var INK = "#ffffff";
  var PANEL = "rgba(10, 18, 38, 0.62)";
  var PANEL_EDGE = "rgba(255, 255, 255, 0.28)";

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

  // Bold label with a dark outline so it stays readable over sky and road.
  function label(ctx, text, x, y, size, color, align) {
    ctx.font = "900 " + size + "px " + FONT;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(6, 10, 24, 0.85)";
    ctx.lineWidth = Math.max(3, size * 0.16);
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color || INK;
    ctx.fillText(text, x, y);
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

  /* ---- top-left: position / lap / coins / live standings ---- */
  function drawPositionBlock(ctx, player, karts, totalLaps) {
    var rank = clamp(player.rank || karts.length || 1, 1, 99);
    var rankColor = rank === 1 ? "#ffd83d" : rank === 2 ? "#e8f2ff" : rank === 3 ? "#ffb37a" : "#ffffff";

    panel(ctx, 16, 14, 196, 118, 16, PANEL, PANEL_EDGE);
    label(ctx, ordinal(rank), 32, 52, 54, rankColor, "left");
    label(ctx, "/ " + (karts.length || 4), 150, 66, 20, "rgba(255,255,255,0.75)", "left");

    var lap = clamp(player.lap || 1, 1, totalLaps);
    label(ctx, "LAP " + lap + "/" + totalLaps, 32, 102, 24, INK, "left");
    if (lap === totalLaps) label(ctx, "FINAL!", 150, 102, 15, "#ff5c7c", "left");

    // Coins: filled pips up to 10; a full row means items turn Juiced.
    var coins = clamp(player.coins || 0, 0, 10);
    label(ctx, "🪙 " + coins + "/10", 32, 152, 24, coins >= 10 ? "#ffd83d" : "#ffe9a8", "left");
    for (var i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.arc(38 + i * 17, 176, 6, 0, Math.PI * 2);
      ctx.fillStyle = i < coins ? "#ffd83d" : "rgba(255,255,255,0.22)";
      ctx.fill();
      ctx.strokeStyle = "rgba(6,10,24,0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (coins >= 10) label(ctx, "JUICED!", 216, 152, 17, "#ffd83d", "left");

    // Compact standings so the player can see who is ahead / behind.
    var sorted = karts.slice().sort(function (a, b) { return (a.rank || 9) - (b.rank || 9); });
    panel(ctx, 16, 194, 196, 22 + sorted.length * 24, 12, "rgba(10,18,38,0.45)", null);
    sorted.forEach(function (kart, idx) {
      var y = 218 + idx * 24;
      ctx.beginPath();
      ctx.arc(36, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = (kart.racer && kart.racer.accent) || "#ffffff";
      ctx.fill();
      ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(6,10,24,0.6)";
      ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
      ctx.stroke();
      label(ctx, (idx + 1) + ". " + ((kart.racer && kart.racer.name) || "?") + (kart.isPlayer ? "  ◀" : ""),
        52, y, 17, kart.isPlayer ? "#ffd83d" : "rgba(255,255,255,0.88)", "left");
    });
  }

  /* ---- top-center: item slot (empty / roulette / held, Juiced at 10 coins) ---- */
  function drawItemSlot(ctx, width, player, time) {
    var w = 216, h = 82, x = width / 2 - w / 2, y = 14;
    var items = window.TTK.ITEMS || {};
    var juiced = (player.coins || 0) >= 10;
    var info = null, spinning = false;

    if (player.rouletteTimer > 0) {
      var keys = Object.keys(items);
      if (keys.length) info = items[keys[Math.floor(time * 14) % keys.length]];
      spinning = true;
    } else if (player.item) {
      info = items[player.item] || null;
    }

    var edge = info ? info.color : PANEL_EDGE;
    if (juiced && info && !spinning) {
      ctx.save();
      ctx.shadowColor = "#ffd83d";
      ctx.shadowBlur = 18 + Math.sin(time * 8) * 6;
      panel(ctx, x, y, w, h, 16, PANEL, "#ffd83d");
      ctx.restore();
    } else {
      panel(ctx, x, y, w, h, 16, PANEL, edge);
    }

    if (!info) {
      label(ctx, "🎁", x + 42, y + h / 2, 36, INK, "center");
      label(ctx, "ITEM KOSONG", x + 76, y + 30, 17, "rgba(255,255,255,0.8)", "left");
      label(ctx, "ambil peti hadiah!", x + 76, y + 56, 14, "rgba(255,255,255,0.55)", "left");
      return;
    }

    var bob = spinning ? Math.sin(time * 30) * 3 : Math.sin(time * 4) * 2;
    label(ctx, info.icon, x + 44, y + h / 2 + bob, 42, INK, "center");
    var name = spinning ? "???" : (juiced && info.juicedName ? info.juicedName : info.name);
    label(ctx, name, x + 80, y + 30, name.length > 14 ? 16 : 19, juiced && !spinning ? "#ffd83d" : INK, "left");
    label(ctx, spinning ? "mengundi…" : (juiced ? "JUICED · tekan Space" : "tekan Space untuk pakai"),
      x + 80, y + 57, 13, "rgba(255,255,255,0.65)", "left");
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

  function drawMinimap(ctx, width, player, karts, track) {
    var w = 172, h = 132, x = width - w - 16, y = 14;
    panel(ctx, x, y, w, h + 58, 16, PANEL, PANEL_EDGE);
    label(ctx, (track && track.def && track.def.name) || "Lintasan", x + w / 2, y + 16, 14,
      (track && track.def && track.def.accent) || INK, "center");

    var points = minimapPoints(track);
    var mx = x + 16, my = y + 30, mw = w - 32, mh = h - 40;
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
      // Start/finish tick.
      label(ctx, "🏁", mx + points[0].x * mw, my + points[0].y * mh, 13, INK, "center");
    }

    var trackLength = (track && track.trackLength) || 1;
    var segLen = (window.TTK.ROAD_CONFIG && window.TTK.ROAD_CONFIG.segmentLength) || 200;
    karts.forEach(function (kart) {
      if (!points.length) return;
      var idx = Math.floor((((kart.z || 0) % trackLength) + trackLength) % trackLength / segLen);
      var p = points[clamp(idx, 0, points.length - 1)];
      ctx.beginPath();
      ctx.arc(mx + p.x * mw, my + p.y * mh, kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = (kart.racer && kart.racer.accent) || "#ffffff";
      ctx.fill();
      ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(6,10,24,0.7)";
      ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
      ctx.stroke();
    });

    // Timer under the map; pause / mute are DOM buttons, mirrored as key hints.
    label(ctx, "⏱ " + formatTime(player.raceTime), x + w / 2, y + h + 18, 22, INK, "center");
    var muted = window.TTK.sound && window.TTK.sound.isMuted && window.TTK.sound.isMuted();
    label(ctx, "⏸ P    " + (muted ? "🔇" : "🔊") + " M" +
      (player.bestLap > 0 ? "   best " + formatTime(player.bestLap) : ""),
      x + w / 2, y + h + 44, 13, "rgba(255,255,255,0.7)", "center");
  }

  /* ---- one banner at a time: lap banner first, then the TIBA-TIBA event.
     Callouts (MINI-TURBO! / BOOST PAD! …) live in hitFeedback's own queue
     lower on screen, so the two never overlap. ---- */
  function drawBanner(ctx, width, eventState, lapBanner, time) {
    var text = null, sub = null, color = "#ffd93b";
    if (lapBanner && lapBanner.timer > 0 && lapBanner.text) {
      text = lapBanner.text;
      color = lapBanner.color || color;
    } else if (eventState && eventState.timer > 8.5 && eventState.label) {
      /* eventState.timer is the 12s effect duration; banner only
         for its first beats, not the whole effect. */
      text = "TIBA-TIBA!";
      sub = eventState.label.replace(/^TIBA-TIBA:\s*/, "");
      color = "#ffdf40";
    }
    if (!text) return;

    var w = sub ? 380 : 320, h = sub ? 62 : 52;
    var x = width / 2 - w / 2, y = 108;
    var pulse = 1 + Math.sin(time * 10) * 0.02;
    ctx.save();
    ctx.translate(width / 2, y + h / 2);
    ctx.scale(pulse, pulse);
    ctx.translate(-width / 2, -(y + h / 2));
    panel(ctx, x, y, w, h, 14, "rgba(24,10,44,0.78)", color);
    label(ctx, text, width / 2, y + (sub ? 20 : h / 2), sub ? 26 : 30, color, "center");
    if (sub) label(ctx, sub, width / 2, y + 46, 19, INK, "center");
    ctx.restore();
  }

  /* ---- bottom-left: racer name + passive + active status ---- */
  function drawRacerPlate(ctx, height, player) {
    var racer = player.racer || {};
    var w = 252, h = 76, x = 16, y = height - h - 16;
    panel(ctx, x, y, w, h, 16, PANEL, racer.accent || PANEL_EDGE);
    ctx.beginPath();
    ctx.arc(x + 34, y + h / 2, 20, 0, Math.PI * 2);
    ctx.fillStyle = racer.accent || "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    ctx.stroke();
    label(ctx, (racer.name || "?").charAt(0), x + 34, y + h / 2 + 1, 24, "#10182e", "center");
    label(ctx, racer.name || "Pembalap", x + 66, y + 24, 22, INK, "left");
    label(ctx, "✦ " + (racer.passiveName || ""), x + 66, y + 52, 15,
      racer.accentSoft || "rgba(255,255,255,0.75)", "left");

    var status = null, statusColor = INK;
    if (player.spinTimer > 0) { status = "💫 PUSING!"; statusColor = "#ff8a7a"; }
    else if (player.warpTimer > 0) { status = "⭐ WARP!"; statusColor = "#ff66ee"; }
    else if (player.shieldTimer > 0) { status = "🛡️ PERISAI"; statusColor = "#33d6ff"; }
    else if (player.boostTimer > 0) { status = "🔥 TURBO!"; statusColor = "#4ce8ff"; }
    else if (player.offRoad) { status = "⚠ KELUAR JALAN"; statusColor = "#ffb020"; }
    if (status) label(ctx, status, x + 6, y - 18, 18, statusColor, "left");

    // Drift charge pips above the plate.
    if (player.drifting || player.driftTier > 0) {
      var tierColors = ["#ffb020", "#3bf5ff", "#e46eff"];
      for (var i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x + 196 + i * 22, y - 18, 8, 0, Math.PI * 2);
        ctx.fillStyle = i < player.driftTier ? tierColors[i] : "rgba(255,255,255,0.2)";
        ctx.fill();
        ctx.strokeStyle = "rgba(6,10,24,0.6)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  /* ---- bottom-right: speedometer ---- */
  function drawSpeed(ctx, width, height, player) {
    var w = 208, h = 96, x = width - w - 16, y = height - h - 16;
    panel(ctx, x, y, w, h, 16, PANEL, PANEL_EDGE);
    // kart speed units -> km/h (racer maxSpeed 295 reads as ~158 km/h)
    var kmh = Math.max(0, Math.round((player.speed || 0) * 0.535));
    var boosting = player.boostTimer > 0 || player.warpTimer > 0;
    label(ctx, String(kmh), x + w - 76, y + 42, 52, boosting ? "#4ce8ff" : INK, "right");
    label(ctx, "km/h", x + w - 62, y + 52, 18, "rgba(255,255,255,0.7)", "left");

    var maxSpeed = (player.racer && player.racer.stats && player.racer.stats.maxSpeed) || 300;
    var ratio = clamp((player.speed || 0) / maxSpeed, 0, 1.25);
    panel(ctx, x + 16, y + h - 24, w - 32, 10, 5, "rgba(255,255,255,0.18)", null);
    if (ratio > 0) {
      panel(ctx, x + 16, y + h - 24, (w - 32) * Math.min(1, ratio), 10, 5,
        boosting ? "#4ce8ff" : "#ffd83d", null);
    }
    if (boosting) label(ctx, "BOOST!", x + 16, y - 16, 16, "#4ce8ff", "left");
  }

  /* ---- countdown 3-2-1-GO with start lights ---- */
  function drawCountdown(ctx, width, height, countdown) {
    if (!countdown || !countdown.active || !countdown.display) return;
    var isGo = countdown.display.indexOf("GO") === 0;
    var cx = width / 2, cy = height * 0.42;

    for (var i = 0; i < 3; i++) {
      var lit = isGo || (3 - i) >= (countdown.step || 0);
      ctx.beginPath();
      ctx.arc(cx - 56 + i * 56, cy - 108, 20, 0, Math.PI * 2);
      ctx.fillStyle = isGo ? "#39ff88" : (lit ? "#ff4444" : "rgba(20,26,44,0.75)");
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    /* main.js countdown carries t (3.6 -> 0.6 at GO) and step;
       frac is progress through the current one-second beat. */
    var frac = isFinite(countdown.t)
      ? clamp(1 - ((countdown.t - 0.6) % 1), 0, 1) : 0;
    var scale = 1.35 - 0.35 * clamp(frac, 0, 1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    label(ctx, countdown.display, 0, 0, isGo ? 104 : 128, isGo ? "#39ff88" : "#ffd83d", "center");
    ctx.restore();
    if (!isGo) label(ctx, "tahan ↑ / W untuk PERFECT START!", cx, cy + 96, 19,
      "rgba(255,255,255,0.9)", "center");
  }

  function draw(ctx, width, height, state) {
    if (!ctx || !state || !state.player) return;
    var player = state.player;
    var karts = state.karts || [player];
    var totalLaps = (window.TTK.ROAD_CONFIG && window.TTK.ROAD_CONFIG.laps) || 3;
    var time = state.time || 0;

    ctx.save();
    drawPositionBlock(ctx, player, karts, totalLaps);
    drawItemSlot(ctx, width, player, time);
    drawMinimap(ctx, width, player, karts, state.track);
    drawBanner(ctx, width, state.eventState, state.lapBanner, time);
    drawRacerPlate(ctx, height, player);
    drawSpeed(ctx, width, height, player);
    drawCountdown(ctx, width, height, state.countdown);
    ctx.restore();
  }

  return { draw: draw };
})();
