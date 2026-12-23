/* Tiba-tiba Kart — Hit-stop, screen shake, flash overlay, stun stars & callouts */
window.TTK = window.TTK || {};

window.TTK.createHitFeedback = function createHitFeedback() {
  let hitStopTimer = 0;
  let shakeMag = 0;
  let flashColor = "#ffffff";
  let flashAlpha = 0;
  let flashTimer = 0;
  const callouts = [];

  return {
    hitStop(sec) { hitStopTimer = Math.max(hitStopTimer, sec || 0.06); },
    shake(mag) { shakeMag = Math.max(shakeMag, mag || 8); },
    flash(color, dur) {
      flashColor = color || "#ff3b30";
      flashTimer = dur || 0.18;
      flashAlpha = 0.45;
    },
    callout(text, color) {
      callouts.push({ text, color: color || "#ffe14d", life: 1.45, maxLife: 1.45 });
      if (callouts.length > 2) callouts.shift();
    },
    consumeHitStop(dt) {
      if (hitStopTimer > 0) {
        hitStopTimer = Math.max(0, hitStopTimer - dt);
        return true;
      }
      return false;
    },
    update(dt) {
      shakeMag = Math.max(0, shakeMag - dt * 36);
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        flashAlpha = Math.max(0, (flashTimer / 0.2) * 0.42);
      } else {
        flashAlpha = 0;
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
    },
    getShakeOffset() {
      if (shakeMag <= 0.2) return { x: 0, y: 0 };
      return {
        x: (Math.random() * 2 - 1) * shakeMag,
        y: (Math.random() * 2 - 1) * shakeMag * 0.75
      };
    },
    drawFlash(ctx, w, h) {
      if (flashAlpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    },
    drawCallouts(ctx, w, baseY) {
      const startY = baseY || 178;
      for (let i = 0; i < callouts.length; i++) {
        const c = callouts[i];
        const p = 1 - (c.life / c.maxLife);
        const y = startY + i * 48 - p * 22;
        const alpha = c.life < 0.3 ? c.life / 0.3 : 1;
        const pop = p < 0.14 ? 0.72 + (p / 0.14) * 0.38 : 1.0;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(w / 2, y);
        ctx.scale(pop, pop);
        ctx.font = "900 34px 'Trebuchet MS', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 8;
        ctx.strokeStyle = "rgba(15, 22, 42, 0.94)";
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
      }
    },
    drawStunStars(ctx, x, y, scale, t) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = t * 6.5 + i * ((Math.PI * 2) / 3);
        const sx = x + Math.cos(a) * 52 * scale;
        const sy = y - 188 * scale + Math.sin(a) * 14 * scale;
        ctx.fillStyle = i % 2 === 0 ? "#ffe44d" : "#ffffff";
        ctx.strokeStyle = "#3a2500";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 8 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    },
    reset() {
      hitStopTimer = 0; shakeMag = 0; flashAlpha = 0; flashTimer = 0; callouts.length = 0;
    }
  };
};
