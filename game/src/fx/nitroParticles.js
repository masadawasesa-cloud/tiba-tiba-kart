/* Tiba-tiba Kart — Exhaust flames, 3-color drift sparks, speed lines & weather */
window.TTK = window.TTK || {};

window.TTK.createNitroParticles = function createNitroParticles(width, height) {
  const particles = [];
  const weather = [];

  for (let i = 0; i < 42; i++) {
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
    if (particles.length > 180) return;
    particles.push({ x, y, vx, vy, size, life, maxLife: life, color, additive: !!additive });
  }

  function emitDriftSparks(x, y, tier, side) {
    const colors = ["#fff3a0", "#ff9b1a", "#30d6ff", "#d84dff"];
    const col = colors[Math.min(3, tier)];
    const count = tier >= 3 ? 3 : tier >= 2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      spawn(
        x + side * (46 + Math.random() * 16),
        y - 12 + (Math.random() - 0.5) * 8,
        side * (40 + Math.random() * 110) + (Math.random() - 0.5) * 50,
        -40 - Math.random() * 120,
        4 + tier * 2.2 + Math.random() * 3,
        0.24 + Math.random() * 0.16,
        col,
        true
      );
    }
  }

  function emitExhaust(x, y, tier) {
    const cols = tier >= 3 ? ["#ff9bff", "#8ff8ff"] : tier >= 2 ? ["#5ce6ff", "#ffffff"] : ["#ff9f1c", "#ffec6e"];
    for (let s = -1; s <= 1; s += 2) {
      spawn(
        x + s * 28,
        y - 52,
        (Math.random() - 0.5) * 35,
        90 + Math.random() * 95,
        12 + tier * 3 + Math.random() * 6,
        0.16 + Math.random() * 0.12,
        cols[Math.floor(Math.random() * cols.length)],
        true
      );
    }
  }

  function emitOffroadDust(x, y, color) {
    spawn(
      x + (Math.random() - 0.5) * 78,
      y - 8,
      (Math.random() - 0.5) * 90,
      -20 - Math.random() * 45,
      8 + Math.random() * 10,
      0.34 + Math.random() * 0.18,
      color || "#d8c39e",
      false
    );
  }

  function update(dt, weatherType) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.additive) p.vy += 120 * dt;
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
  }

  function drawWeather(ctx, weatherType) {
    ctx.save();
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

  function clear() { particles.length = 0; }

  return { emitDriftSparks, emitExhaust, emitOffroadDust, update, drawParticles, drawWeather, drawSpeedLines, clear };
};
