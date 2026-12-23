/* Tiba-tiba Kart — Exhaust flames, 3-tier drift sparks, smoke puffs, shockwaves, lightning bolts & weather */
window.TTK = window.TTK || {};

window.TTK.createNitroParticles = function createNitroParticles(width, height) {
  const particles = [];
  const rings = [];
  const bolts = [];
  const weather = [];

  for (let i = 0; i < 44; i++) {
    weather.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.5 + Math.random() * 2.8,
      vx: -25 + Math.random() * 50,
      vy: 45 + Math.random() * 90,
      a: 0.35 + Math.random() * 0.5
    });
  }

  function spawn(x, y, vx, vy, size, life, color, additive) {
    if (particles.length > 240) return;
    particles.push({ x, y, vx, vy, size, life, maxLife: life, color, additive: !!additive });
  }

  function emitDriftSparks(x, y, tier, side) {
    const colors = ["#fff3a0", "#ff9b1a", "#30d6ff", "#d84dff"];
    const col = colors[Math.min(3, tier)];
    const count = tier >= 3 ? 4 : tier >= 2 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      spawn(
        x + side * (48 + Math.random() * 14),
        y - 10 + (Math.random() - 0.5) * 8,
        side * (45 + Math.random() * 135) + (Math.random() - 0.5) * 55,
        -45 - Math.random() * 135,
        4.5 + tier * 2.3 + Math.random() * 3,
        0.24 + Math.random() * 0.16,
        col,
        true
      );
    }
    // Tire smoke puff right beside spinning rear tire
    spawn(
      x + side * (46 + Math.random() * 10),
      y - 6,
      side * (18 + Math.random() * 32),
      -18 - Math.random() * 28,
      10 + Math.random() * 9,
      0.32 + Math.random() * 0.14,
      "rgba(235, 240, 248, 0.55)",
      false
    );
  }

  function emitExhaust(x, y, tier) {
    const outer = tier >= 3 ? "#e05cff" : tier >= 2 ? "#2ed8ff" : "#ff6b1a";
    const inner = tier >= 3 ? "#b5ffff" : tier >= 2 ? "#d6faff" : "#fff078";
    for (let s = -1; s <= 1; s += 2) {
      // Glowing outer tongue
      spawn(
        x + s * 30,
        y - 48,
        (Math.random() - 0.5) * 28,
        95 + Math.random() * 110,
        14 + tier * 4 + Math.random() * 7,
        0.16 + Math.random() * 0.10,
        outer,
        true
      );
      // Bright white-hot core
      spawn(
        x + s * 30,
        y - 52,
        (Math.random() - 0.5) * 16,
        75 + Math.random() * 65,
        8 + tier * 2.2,
        0.10 + Math.random() * 0.06,
        inner,
        true
      );
    }
  }

  function emitWarpTrail(x, y) {
    const hue = (performance.now() * 0.65) % 360;
    for (let i = 0; i < 3; i++) {
      spawn(
        x + (Math.random() - 0.5) * 120,
        y - 30 - Math.random() * 80,
        (Math.random() - 0.5) * 90,
        40 + Math.random() * 80,
        9 + Math.random() * 10,
        0.30 + Math.random() * 0.16,
        `hsl(${(hue + i * 55) % 360}, 100%, 66%)`,
        true
      );
    }
  }

  function emitOffroadDust(x, y, color) {
    spawn(
      x + (Math.random() - 0.5) * 82,
      y - 8,
      (Math.random() - 0.5) * 95,
      -20 - Math.random() * 48,
      9 + Math.random() * 11,
      0.34 + Math.random() * 0.18,
      color || "#d8c39e",
      false
    );
  }

  function spawnShockwave(x, y, color, maxRadius) {
    rings.push({ x, y, r: 16, maxR: maxRadius || 210, life: 0.42, maxLife: 0.42, color: color || "#ffae2b" });
  }

  function spawnLightningBolt(targetX, targetY) {
    const pts = [{ x: targetX + (Math.random() - 0.5) * 90, y: 0 }];
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: targetX + (Math.random() - 0.5) * 78 * (1 - t * 0.5),
        y: t * targetY
      });
    }
    pts.push({ x: targetX, y: targetY });
    bolts.push({ pts, life: 0.34, maxLife: 0.34 });
  }

  function update(dt, weatherType) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.additive) p.vy += 80 * dt;
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      const p = 1 - r.life / r.maxLife;
      r.r = 16 + (r.maxR - 16) * (1 - Math.pow(1 - p, 2));
    }

    for (let i = bolts.length - 1; i >= 0; i--) {
      bolts[i].life -= dt;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }

    for (let i = 0; i < weather.length; i++) {
      const w = weather[i];
      if (weatherType === "embers") {
        w.x += w.vx * dt * 0.7;
        w.y -= w.vy * dt * 0.8;
        if (w.y < -10) { w.y = height + 10; w.x = Math.random() * width; }
      } else if (weatherType === "snow") {
        w.x += (w.vx + Math.sin(w.y * 0.02) * 18) * dt;
        w.y += w.vy * dt * 0.95;
        if (w.y > height + 10) { w.y = -10; w.x = Math.random() * width; }
      } else {
        w.x += w.vx * dt * 0.3;
        w.y += Math.sin(w.x * 0.02) * 10 * dt;
      }
      if (w.x < -10) w.x = width + 10;
      if (w.x > width + 10) w.x = -10;
    }
  }

  function drawParticles(ctx) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      if (p.additive) ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.45 + alpha * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Shockwave rings
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(2, 12 * alpha);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawLightning(ctx) {
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // Cyan outer glow
      ctx.strokeStyle = "#48f2ff";
      ctx.lineWidth = 14;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      // White-yellow core
      ctx.strokeStyle = "#fffbd0";
      ctx.lineWidth = 5;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWeather(ctx, weatherType, isRainEvent) {
    ctx.save();
    if (isRainEvent) {
      // Dramatic diagonal rain streaks sweeping across the viewport during HUJAN DERAS!
      ctx.fillStyle = "rgba(18, 42, 82, 0.16)";
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(175, 228, 255, 0.56)";
      ctx.lineWidth = 2;
      const t = performance.now() * 0.65;
      for (let i = 0; i < 64; i++) {
        const rx = ((i * 97 + t * 0.9) % (width + 180)) - 90;
        const ry = ((i * 61 + t * 2.1) % (height + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 34);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    for (let i = 0; i < weather.length; i++) {
      const w = weather[i];
      if (weatherType === "snow") {
        ctx.fillStyle = `rgba(255,255,255,${w.a * 0.85})`;
      } else if (weatherType === "embers") {
        ctx.fillStyle = `rgba(255,170,60,${w.a * 0.72})`;
      } else {
        ctx.fillStyle = `rgba(255,250,210,${w.a * 0.32})`;
      }
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSpeedLines(ctx, intensity) {
    if (intensity <= 0.05) return;
    ctx.save();
    const cx = width / 2;
    const cy = height * 0.48;
    const lines = Math.floor(14 + intensity * 16);
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.45, intensity * 0.38)})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < lines; i++) {
      const ang = (i / lines) * Math.PI * 2 + (performance.now() * 0.008 + i * 0.37) % 0.18;
      const r0 = 330 + ((i * 73) % 140);
      const r1 = 760;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.62);
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1 * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  function clear() {
    particles.length = 0;
    rings.length = 0;
    bolts.length = 0;
  }

  return {
    emitDriftSparks,
    emitExhaust,
    emitWarpTrail,
    emitOffroadDust,
    spawnShockwave,
    spawnLightningBolt,
    update,
    drawParticles,
    drawLightning,
    drawWeather,
    drawSpeedLines,
    clear
  };
};
