/* Tiba-tiba Kart — particle FX: nitro exhaust, drift sparks,
   off-road dust, track weather and boost speed lines. */
window.TTK = window.TTK || {};

window.TTK.createNitroParticles = function createNitroParticles(width, height) {
  "use strict";

  var MAX_PARTICLES = 420;
  var particles = [];      // sparks / flames / dust, in screen space
  var weatherMotes = [];   // ambient layer, reseeded when the weather changes
  var weatherKind = null;
  var speedStreaks = [];   // radial lines shown while boosting
  var elapsed = 0;

  var TIER_COLORS = ["#ffb020", "#3bf5ff", "#e46eff"]; // drift / boost tiers 1-3
  var FLAME_COLORS = [
    ["#fff3b0", "#ffb020", "#ff6b1a"],
    ["#e8fbff", "#4ce8ff", "#1a7aff"],
    ["#ffe8fb", "#ff66ee", "#8a2be2"]
  ];

  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function tierIndex(tier) { return clamp(Math.round(tier || 1), 1, 3) - 1; }

  function push(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }

  /* ---- emitters (called from main.js around the player kart) ---- */

  // Twin exhaust flames streaming down/back from the kart, hotter per tier.
  function emitExhaust(x, y, tier) {
    var t = tierIndex(tier);
    var colors = FLAME_COLORS[t];
    for (var side = -1; side <= 1; side += 2) {
      for (var i = 0; i < 2 + t; i++) {
        push({
          kind: "flame",
          x: x + side * rand(26, 40),
          y: y + rand(-6, 10),
          vx: side * rand(10, 46),
          vy: rand(190, 300) + t * 60,
          life: 0, ttl: rand(0.16, 0.3),
          size: rand(13, 22) + t * 4,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
    }
    // Occasional bright core spark inside the flame.
    if (Math.random() < 0.6) {
      push({
        kind: "spark", x: x + rand(-36, 36), y: y + rand(-4, 8),
        vx: rand(-30, 30), vy: rand(260, 380),
        life: 0, ttl: rand(0.14, 0.26), size: rand(2, 4), color: "#ffffff"
      });
    }
  }

  // Sparks thrown sideways from the tyres while drifting; colour = tier.
  function emitDriftSparks(x, y, tier, dir) {
    if (!tier || tier < 1) return;
    var t = tierIndex(tier);
    var side = dir < 0 ? -1 : 1;
    var count = 2 + t * 2;
    for (var i = 0; i < count; i++) {
      push({
        kind: "spark",
        x: x + side * rand(30, 58),
        y: y + rand(6, 26),
        vx: side * rand(120, 300) + rand(-40, 40),
        vy: rand(-190, -40),
        life: 0, ttl: rand(0.25, 0.55),
        size: rand(2, 4.5) + t,
        color: Math.random() < 0.25 ? "#ffffff" : TIER_COLORS[t]
      });
    }
  }

  // Soft dust puffs when running off the road surface.
  function emitOffroadDust(x, y, color) {
    for (var i = 0; i < 3; i++) {
      push({
        kind: "dust",
        x: x + rand(-56, 56),
        y: y + rand(10, 30),
        vx: rand(-70, 70),
        vy: rand(40, 130),
        life: 0, ttl: rand(0.45, 0.9),
        size: rand(10, 20),
        color: color || "#d8c49a"
      });
    }
  }

  /* ---- ambient weather: sparkle (cove) / embers (canyon) / snow (frost) ---- */
  function seedWeather(kind) {
    weatherKind = kind;
    weatherMotes = [];
    var count = kind === "snow" ? 130 : kind === "embers" ? 80 : 70;
    for (var i = 0; i < count; i++) {
      weatherMotes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: rand(1.2, kind === "snow" ? 4.2 : 3),
        phase: Math.random() * Math.PI * 2,
        speed: rand(0.5, 1.4)
      });
    }
  }

  function updateWeather(dt, kind) {
    if (kind !== weatherKind) seedWeather(kind);
    weatherMotes.forEach(function (m) {
      m.phase += dt * 2 * m.speed;
      if (kind === "snow") {
        m.y += 46 * m.speed * dt;
        m.x += Math.sin(m.phase) * 22 * dt - 12 * dt;
      } else if (kind === "embers") {
        m.y -= 58 * m.speed * dt;
        m.x += Math.sin(m.phase) * 30 * dt + 16 * dt;
      } else { // sparkle motes drift gently
        m.y += Math.sin(m.phase) * 10 * dt;
        m.x -= 14 * m.speed * dt;
      }
      if (m.y > height + 8) { m.y = -8; m.x = Math.random() * width; }
      if (m.y < -8) { m.y = height + 8; m.x = Math.random() * width; }
      if (m.x < -8) m.x = width + 8;
      if (m.x > width + 8) m.x = -8;
    });
  }

  /* ---- simulation ---- */
  function update(dt, weather) {
    elapsed += dt;
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life += dt;
      if (p.life >= p.ttl) { particles.splice(i, 1); continue; }
      if (p.kind === "spark") p.vy += 620 * dt;          // gravity arc
      if (p.kind === "dust") { p.vx *= (1 - dt * 1.6); p.size += 26 * dt; }
      if (p.kind === "flame") p.vx *= (1 - dt * 3);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    updateWeather(dt, weather || "sparkle");

    // Speed streaks advance outward; new ones spawn at the frame edges.
    for (var j = speedStreaks.length - 1; j >= 0; j--) {
      speedStreaks[j].r += dt * 2.6;
      if (speedStreaks[j].r > 1.15) speedStreaks.splice(j, 1);
    }
  }

  /* ---- drawing ---- */
  function drawParticles(ctx) {
    ctx.save();
    particles.forEach(function (p) {
      var fade = 1 - p.life / p.ttl;
      if (p.kind === "flame") {
        // Teardrop flame: wide glowing head, tapering tail behind the kart.
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.75 * fade;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.55 * fade + 2, p.size * (0.7 + fade * 0.7), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9 * fade;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - p.size * 0.3, p.size * 0.22 * fade + 1, p.size * 0.34 * fade + 1, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "spark") {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = fade;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else { // dust stays soft and translucent, never a solid block
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.34 * fade;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawWeather(ctx, weather) {
    if (weather && weather !== weatherKind) seedWeather(weather);
    ctx.save();
    weatherMotes.forEach(function (m) {
      var twinkle = 0.45 + 0.55 * Math.abs(Math.sin(m.phase * 1.7));
      if (weatherKind === "snow") {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = "#ffffff";
      } else if (weatherKind === "embers") {
        ctx.globalAlpha = 0.75 * twinkle;
        ctx.fillStyle = Math.sin(m.phase) > 0 ? "#ffb020" : "#ff6b1a";
      } else {
        ctx.globalAlpha = 0.55 * twinkle;
        ctx.fillStyle = "#fff6d8";
      }
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Radial streaks from the screen edges; amount 0..1 (boost / near top speed).
  function drawSpeedLines(ctx, amount) {
    var amt = clamp(amount || 0, 0, 1);
    if (amt <= 0.02) { speedStreaks.length = 0; return; }
    while (speedStreaks.length < Math.floor(26 * amt)) {
      speedStreaks.push({ angle: Math.random() * Math.PI * 2, r: rand(0.55, 0.95) });
    }
    var cx = width / 2, cy = height * 0.46;
    ctx.save();
    ctx.lineCap = "round";
    speedStreaks.forEach(function (s) {
      var inner = 0.34 + s.r * 0.5;
      var outer = inner + 0.16 + amt * 0.12;
      ctx.globalAlpha = 0.4 * amt * clamp((1.1 - s.r) * 2.4, 0, 1);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(s.angle) * inner * width * 0.62,
                 cy + Math.sin(s.angle) * inner * height * 0.72);
      ctx.lineTo(cx + Math.cos(s.angle) * outer * width * 0.62,
                 cy + Math.sin(s.angle) * outer * height * 0.72);
      ctx.stroke();
    });
    ctx.restore();
  }

  function clear() {
    particles.length = 0;
    speedStreaks.length = 0;
  }

  return {
    clear: clear,
    update: update,
    emitExhaust: emitExhaust,
    emitDriftSparks: emitDriftSparks,
    emitOffroadDust: emitOffroadDust,
    drawParticles: drawParticles,
    drawWeather: drawWeather,
    drawSpeedLines: drawSpeedLines
  };
};
