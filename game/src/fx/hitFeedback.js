/* Tiba-tiba Kart — impact feedback: screen shake, hit flash, hit-stop,
   queued event callouts (one banner at a time, never overlapping)
   and stun stars over a spinning kart. */
window.TTK = window.TTK || {};

window.TTK.createHitFeedback = function createHitFeedback() {
  "use strict";

  var FONT = "'Trebuchet MS', system-ui, sans-serif";
  var MAX_QUEUED = 4;

  var trauma = 0;              // 0..~18, decays; drives shake amplitude
  var flashColor = "#ffffff";
  var flashAlpha = 0;          // capped low so the kart never whites out
  var hitStopTimer = 0;
  var current = null;          // callout on screen: {text, color, life, ttl}
  var queue = [];              // callouts waiting their turn

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function reset() {
    trauma = 0;
    flashAlpha = 0;
    hitStopTimer = 0;
    current = null;
    queue.length = 0;
  }

  /* ---- triggers ---- */
  function shake(amount) {
    trauma = clamp(Math.max(trauma, amount || 0), 0, 18);
  }

  function flash(color, alpha) {
    flashColor = color || "#ffffff";
    flashAlpha = clamp(Math.max(flashAlpha, alpha || 0.18), 0, 0.32);
  }

  function hitStop(seconds) {
    hitStopTimer = Math.max(hitStopTimer, seconds || 0.05);
  }

  // Queue a banner. Identical repeats are dropped, the queue is capped,
  // and only one banner is ever drawn at a time — MINI-TURBO!, BOOST PAD!
  // and TIBA-TIBA events can no longer stack on top of each other.
  function callout(text, color) {
    if (!text) return;
    if (current && current.text === text) return;
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].text === text) return;
    }
    if (queue.length >= MAX_QUEUED) queue.shift();
    queue.push({ text: String(text), color: color || "#ffd83d" });
  }

  /* ---- per-frame ---- */
  function update(dt) {
    trauma = Math.max(0, trauma - dt * 34);
    flashAlpha = Math.max(0, flashAlpha - dt * 1.9);

    if (!current && queue.length) {
      var next = queue.shift();
      current = {
        text: next.text,
        color: next.color,
        life: 0,
        ttl: clamp(0.95 + next.text.length * 0.028, 1.1, 1.7)
      };
    }
    if (current) {
      current.life += dt;
      if (current.life >= current.ttl) current = null;
    }
  }

  // True while the simulation should freeze for impact weight.
  // Decremented here (not in update) so it is consumed exactly once per frame.
  function consumeHitStop(dt) {
    if (hitStopTimer <= 0) return false;
    hitStopTimer -= dt;
    return true;
  }

  function getShakeOffset() {
    if (trauma <= 0.05) return { x: 0, y: 0 };
    var amp = trauma * clamp(trauma / 10, 0.35, 1);
    return {
      x: (Math.random() * 2 - 1) * amp,
      y: (Math.random() * 2 - 1) * amp * 0.72
    };
  }

  /* ---- drawing ---- */
  function drawFlash(ctx, width, height) {
    if (flashAlpha <= 0.004) return;
    ctx.save();
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  function drawCallouts(ctx, width, y) {
    if (!current) return;
    var t = current.life / current.ttl;
    var pop = t < 0.16 ? 0.72 + (t / 0.16) * 0.36 : 1.08 - clamp((t - 0.16) / 0.2, 0, 1) * 0.08;
    var alpha = t > 0.78 ? clamp((1 - t) / 0.22, 0, 1) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(width / 2, y);
    ctx.scale(pop, pop);

    // Fit the text: shrink the font instead of spilling off screen.
    var size = 40;
    ctx.font = "900 " + size + "px " + FONT;
    var textWidth = ctx.measureText(current.text).width;
    var maxWidth = width * 0.82;
    if (textWidth > maxWidth) {
      size = Math.max(20, Math.floor(size * maxWidth / textWidth));
      ctx.font = "900 " + size + "px " + FONT;
      textWidth = ctx.measureText(current.text).width;
    }

    var pillW = textWidth + 52, pillH = size + 30;
    ctx.beginPath();
    var r = pillH / 2, x = -pillW / 2, top = -pillH / 2;
    ctx.moveTo(x + r, top);
    ctx.arcTo(x + pillW, top, x + pillW, top + pillH, r);
    ctx.arcTo(x + pillW, top + pillH, x, top + pillH, r);
    ctx.arcTo(x, top + pillH, x, top, r);
    ctx.arcTo(x, top, x + pillW, top, r);
    ctx.closePath();
    ctx.fillStyle = "rgba(12, 14, 34, 0.72)";
    ctx.fill();
    ctx.strokeStyle = current.color;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(6, 10, 24, 0.9)";
    ctx.lineWidth = 7;
    ctx.strokeText(current.text, 0, 2);
    ctx.fillStyle = current.color;
    ctx.fillText(current.text, 0, 2);
    ctx.restore();
  }

  // Solid orbiting stars above a stunned kart. The kart sprite itself is
  // drawn untouched by spriteRenderer — feedback orbits it, never replaces
  // it with a translucent box.
  function drawStunStars(ctx, x, y, scale, time) {
    var s = scale || 1;
    var orbitX = 52 * s, orbitY = 15 * s, lift = 74 * s;
    ctx.save();
    for (var i = 0; i < 4; i++) {
      var angle = time * 6.2 + i * (Math.PI / 2);
      var sx = x + Math.cos(angle) * orbitX;
      var sy = y - lift + Math.sin(angle) * orbitY;
      var depth = 0.72 + 0.28 * Math.sin(angle); // nearer stars read bigger
      drawStar(ctx, sx, sy, 13 * s * depth, time * 3 + i);
    }
    ctx.restore();
  }

  function drawStar(ctx, cx, cy, radius, rotation) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? radius : radius * 0.46;
      var a = rotation + i * Math.PI / 5 - Math.PI / 2;
      var px = cx + Math.cos(a) * r;
      var py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffd83d";
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 52, 0, 0.9)";
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  return {
    reset: reset,
    update: update,
    callout: callout,
    shake: shake,
    flash: flash,
    hitStop: hitStop,
    consumeHitStop: consumeHitStop,
    getShakeOffset: getShakeOffset,
    drawFlash: drawFlash,
    drawCallouts: drawCallouts,
    drawStunStars: drawStunStars
  };
};
