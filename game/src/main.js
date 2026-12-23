/* Tiba-tiba Kart — Main game loop, asset loader, screen flow & item execution */
(function () {
  "use strict";

  const WIDTH = 1280;
  const HEIGHT = 720;
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const screens = {
    title: document.getElementById("screen-title"),
    select: document.getElementById("screen-select"),
    pause: document.getElementById("screen-pause"),
    finish: document.getElementById("screen-finish")
  };
  const hudTouch = document.getElementById("touch-controls");
  const muteBtn = document.getElementById("btn-mute");
  const pauseBtn = document.getElementById("btn-pause-hud");

  const assets = {
    atlases: {},
    props: {},
    skies: {},
    logo: null,
    ready: false
  };

  let mode = "title"; // "title" | "select" | "race" | "pause" | "finish"
  let selectedRacerId = "vex";
  let selectedTrackId = "sunburstCove";

  let track = window.TTK.buildTrack(selectedTrackId);
  let karts = [];
  let player = null;
  let hazards = [];
  let projectiles = [];
  let eventState = { type: null, label: "", timer: 0 };
  let lapBanner = { text: "", color: "#ffd93b", timer: 0 };
  let countdown = { active: false, timer: 0, step: 3, display: "3", goHold: 0, startBoostChecked: false };
  let camera = { x: 0, z: 0, fov: 100, skyOffset: 0, pitchOffset: 0 };
  let worldTime = 0;
  let lastFrame = performance.now();
  let lastCountdownStep = -1;

  const fx = window.TTK.createNitroParticles(WIDTH, HEIGHT);
  const hitFx = window.TTK.createHitFeedback();
  const sound = window.TTK.sound;

  const keys = {
    accel: false, brake: false, left: false, right: false, drift: false, item: false
  };
  let itemJustPressed = false;

  // --- Asset Preloading (offline-safe relative paths) ---
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function preloadAll() {
    const tasks = [];
    window.TTK.RACERS.forEach((r) => {
      tasks.push(loadImage(`./assets/${r.id}-atlas.png`).then((im) => { assets.atlases[r.id] = im; }));
    });
    ["palm-tree", "bounty-crate", "cactus-rock", "snow-pine"].forEach((p) => {
      tasks.push(loadImage(`./assets/props/${p}.png`).then((im) => { assets.props[p] = im; }));
    });
    ["cove", "canyon", "frost"].forEach((s) => {
      tasks.push(loadImage(`./assets/skies/${s}.jpg`).then((im) => { assets.skies[s] = im; }));
    });
    tasks.push(loadImage("./assets/logo.png").then((im) => { assets.logo = im; }));
    await Promise.all(tasks);
    assets.ready = true;
    renderSelectCards();
    initRace(true);
    requestAnimationFrame(loop);
  }

  // --- Race Initialization ---
  function createKart(racer, isPlayer, gridIdx) {
    const startX = [-0.46, 0.46, 0.22, 0.0][gridIdx] || 0;
    const startZ = [1680, 1480, 960, 80][gridIdx] || 80;
    return {
      id: racer.id,
      racer: racer,
      isPlayer: !!isPlayer,
      x: startX,
      z: startZ,
      prevZ: startZ,
      totalDistance: startZ,
      lapDist: 0,
      speed: 0,
      hopY: 0,
      hopVy: 0,
      hopCooldown: 0,
      drifting: false,
      driftDir: 0,
      driftCharge: 0,
      driftTier: 0,
      steerVisual: 0,
      boostTimer: 0,
      boostTier: 0,
      boostPadCooldown: 0,
      boostCount: 0,
      warpTimer: 0,
      shieldTimer: 0,
      bumperShield: racer.stats.shieldChargesPerLap,
      spinTimer: 0,
      invulnTimer: 0,
      flashTimer: 0,
      offRoad: false,
      coins: 0,
      totalCoins: 0,
      item: null,
      pendingItem: null,
      rouletteTimer: 0,
      lap: 1,
      rank: 4 - gridIdx,
      hasStarted: false,
      raceTime: 0,
      lapStartTime: 0,
      bestLap: 0,
      finished: false,
      finishTime: 0,
      justFinishedLap: false,
      justHitPad: false,
      rubberMult: 1.0,
      animTime: Math.random() * 10,
      aiLane: startX,
      aiLaneTimer: 1.2 + Math.random() * 1.8,
      aiItemDelay: 1.5
    };
  }

  function initRace(isAttract) {
    track = window.TTK.buildTrack(selectedTrackId);
    hazards = [];
    projectiles = [];
    fx.clear();
    hitFx.reset();
    eventState = { type: null, label: "", timer: 0 };
    lapBanner = { text: "", color: "#ffd93b", timer: 0 };

    const playerRacer = window.TTK.getRacerById(selectedRacerId);
    const others = window.TTK.RACERS.filter((r) => r.id !== playerRacer.id);
    karts = [
      createKart(others[0], false, 0),
      createKart(others[1], false, 1),
      createKart(others[2], false, 2),
      createKart(playerRacer, true, 3)
    ];
    player = karts[3];
    // Accurate grid starting rank (4TH at start line behind rivals)
    karts.slice().sort((a, b) => b.totalDistance - a.totalDistance).forEach((k, idx) => { k.rank = idx + 1; });

    camera.z = ((player.z - 620) % track.trackLength + track.trackLength) % track.trackLength;
    camera.x = player.x;
    camera.fov = window.TTK.ROAD_CONFIG.fieldOfView;
    camera.skyOffset = 0;

    if (isAttract) {
      countdown = { active: false, timer: 0, step: 0, display: "", goHold: 0, startBoostChecked: true };
      karts.forEach((k) => { k.speed = k.racer.stats.maxSpeed * 0.72; k.hasStarted = true; });
    } else {
      countdown = { active: true, timer: 2.55, step: 3, display: "3", goHold: 0.75, startBoostChecked: false };
      lastCountdownStep = 4;
      karts.forEach((k) => { k.speed = 0; k.hasStarted = false; });
    }
  }

  // --- "TIBA-TIBA!" Random Lap Event ---
  function triggerSurpriseEvent() {
    const events = [
      { type: "doubleCoins", label: "KOIN EMAS x2!" },
      { type: "nitroParty",  label: "BADAI TURBO +12%!" },
      { type: "bonusCrate",  label: "BONUS ITEM ACAK!" }
    ];
    const pick = events[Math.floor(Math.random() * events.length)];
    eventState = { type: pick.type, label: pick.label, timer: 7.5 };
    hitFx.callout(`TIBA-TIBA: ${pick.label}`, "#ffdf40");
    if (pick.type === "bonusCrate" && !player.item && !player.rouletteTimer) {
      player.item = window.TTK.pickRandomItem(player.rank || 2);
      sound.crate();
    }
  }

  // --- Use Equipped Item (7 items + Juiced 10-coin upgrades!) ---
  function useItem(kart) {
    if (!kart.item) return;
    const itemId = kart.item;
    const juiced = kart.coins >= 10;
    kart.item = null;
    const trackLen = track.trackLength;

    if (itemId === "turbo") {
      window.TTK.kartPhysics.applyBoost(kart, juiced ? 3 : 2, juiced ? 2.4 : 1.75);
      if (kart.isPlayer) {
        sound.boost(juiced ? 3 : 2);
        hitFx.callout(juiced ? "NITRO DEWA!" : "TURBO!", "#4ce8ff");
        hitFx.shake(7);
      }
    } else if (itemId === "rocket") {
      projectiles.push({
        type: "rocket",
        ownerId: kart.id,
        x: kart.x,
        z: (kart.z + 240) % trackLen,
        speed: 42 * (kart.racer.stats.maxSpeed * 1.95),
        homing: juiced,
        radius: juiced ? 0.40 : 0.30,
        life: 3.4,
        maxLife: 3.4
      });
      if (kart.isPlayer) {
        sound.itemFire();
        hitFx.callout(juiced ? "ROKET PENCARI!" : "ROKET CABAI!", "#ff5544");
      }
    } else if (itemId === "bomb") {
      projectiles.push({
        type: "bomb",
        ownerId: kart.id,
        x: kart.x,
        z: (kart.z + 220) % trackLen,
        speed: 42 * (kart.racer.stats.maxSpeed * 1.38),
        homing: false,
        radius: juiced ? 0.72 : 0.50,
        life: 2.2,
        maxLife: 2.2
      });
      if (kart.isPlayer) {
        sound.itemFire();
        hitFx.callout(juiced ? "MEGA NANAS!" : "BOM NANAS!", "#ff9900");
      }
    } else if (itemId === "slick") {
      const count = juiced ? 3 : 1;
      for (let i = 0; i < count; i++) {
        hazards.push({
          type: "slick",
          ownerId: kart.id,
          x: Math.max(-0.9, Math.min(0.9, kart.x + (i - (count - 1) / 2) * 0.36)),
          z: (kart.z - 220 + trackLen) % trackLen,
          life: 16,
          maxLife: 16
        });
      }
      if (kart.isPlayer) {
        sound.uiClick();
        hitFx.callout(juiced ? "BANJIR MINYAK!" : "MINYAK PISANG!", "#f5c41a");
      }
    } else if (itemId === "shield") {
      kart.shieldTimer = juiced ? 10.0 : 6.5;
      if (kart.isPlayer) {
        sound.boost(1);
        hitFx.callout(juiced ? "KUBAH BAJA!" : "PERISAI AKTIF!", "#33d6ff");
      }
    } else if (itemId === "warp") {
      kart.warpTimer = juiced ? 5.2 : 3.8;
      if (kart.isPlayer) {
        sound.boost(3);
        hitFx.callout(juiced ? "KOMBO WARP!" : "BINTANG WARP!", "#ff66ee");
        hitFx.flash("#ff66ee", 0.22);
      }
    } else if (itemId === "zap") {
      sound.zap();
      hitFx.flash("#fff176", 0.24);
      hitFx.shake(12);
      if (kart.isPlayer) hitFx.callout(juiced ? "BADAI PETIR!" : "PETIR TIBA-TIBA!", "#ffe135");
      karts.forEach((other) => {
        if (other.id !== kart.id) {
          window.TTK.collisions.hitKart(other, hitFx, sound, "KESETRUM!");
          if (juiced) other.speed *= 0.65;
        }
      });
    }
  }

  // --- Update Simulation Step ---
  function update(dt) {
    worldTime += dt;
    const isAttract = (mode === "title" || mode === "select");
    if (mode === "pause") {
      sound.updateEngine(0, false, false);
      return;
    }

    hitFx.update(dt);
    if (hitFx.consumeHitStop(dt)) return;

    if (eventState.timer > 0) eventState.timer = Math.max(0, eventState.timer - dt);
    if (lapBanner.timer > 0) lapBanner.timer = Math.max(0, lapBanner.timer - dt);

    // Handle 3-2-1-GO countdown
    if (mode === "race" && countdown.active) {
      countdown.timer -= dt;
      if (countdown.timer > 0) {
        const s = Math.ceil(countdown.timer / 0.85);
        countdown.step = Math.max(1, Math.min(3, s));
        countdown.display = String(countdown.step);
        if (countdown.step !== lastCountdownStep) {
          lastCountdownStep = countdown.step;
          sound.countdown(false);
        }
        // Still animate camera & exhaust idle
        fx.update(dt, track.def.weather);
        sound.updateEngine(0.15 + (keys.accel ? 0.35 : 0), true, false);
        return;
      } else {
        if (!countdown.startBoostChecked) {
          countdown.startBoostChecked = true;
          countdown.display = "GO!";
          sound.countdown(true);
          karts.forEach((k) => { k.hasStarted = true; });
          if (keys.accel) {
            window.TTK.kartPhysics.applyBoost(player, 2, 1.15);
            sound.boost(2);
            hitFx.callout("PERFECT START!", "#39ff88");
            hitFx.shake(6);
          }
        }
        countdown.goHold -= dt;
        if (countdown.goHold <= 0) countdown.active = false;
      }
    }

    const segLen = window.TTK.ROAD_CONFIG.segmentLength;
    const numSegs = track.segments.length;

    // Rubber-banding for thrilling pack racing
    window.TTK.rubberBand.update(karts, player);

    // Update each kart
    for (let i = 0; i < karts.length; i++) {
      const k = karts[i];
      const seg = track.segments[((Math.floor(k.z / segLen) % numSegs) + numSegs) % numSegs];
      if (!isAttract && mode === "race" && !k.finished) {
        k.raceTime += dt;
      }

      // Roulette slot countdown
      if (k.rouletteTimer > 0) {
        k.rouletteTimer -= dt;
        if (k.rouletteTimer <= 0) {
          k.rouletteTimer = 0;
          k.item = k.pendingItem;
          k.pendingItem = null;
          k.aiItemDelay = 1.4 + Math.random() * 2.5;
        }
      }
      if (!k.isPlayer && k.item && k.aiItemDelay > 0) k.aiItemDelay -= dt;

      const useAI = isAttract || !k.isPlayer || k.finished;
      const inp = useAI
        ? window.TTK.rivalAI.buildInput(k, seg, karts, hazards, dt)
        : {
            accel: keys.accel,
            brake: keys.brake,
            left: keys.left,
            right: keys.right,
            drift: keys.drift,
            item: itemJustPressed
          };

      const driftRes = window.TTK.driftBoost.step(k, inp, dt);
      if (k.isPlayer && !isAttract) {
        if (driftRes && driftRes.hopped) sound.hop();
        if (driftRes && driftRes.releasedTier > 0) {
          sound.boost(driftRes.releasedTier);
          const lbl = driftRes.releasedTier === 3 ? "ULTRA TURBO!" : driftRes.releasedTier === 2 ? "SUPER TURBO!" : "MINI-TURBO!";
          const col = driftRes.releasedTier === 3 ? "#e46eff" : driftRes.releasedTier === 2 ? "#3bf5ff" : "#ffb020";
          hitFx.callout(lbl, col);
          hitFx.shake(driftRes.releasedTier * 3.5);
        }
      }

      window.TTK.kartPhysics.step(k, inp, seg, track.trackLength, dt, eventState, isAttract);

      if (k.justHitPad) {
        k.justHitPad = false;
        if (k.isPlayer && !isAttract) {
          sound.boost(2);
          hitFx.callout("BOOST PAD!", "#00f6ff");
          hitFx.shake(5);
        }
      }

      if (inp.item && k.item) {
        useItem(k);
      }

      if (k.justFinishedLap) {
        k.justFinishedLap = false;
        if (k.isPlayer && !isAttract) {
          const totalLaps = window.TTK.ROAD_CONFIG.laps;
          if (k.lap > totalLaps && !k.finished) {
            k.finished = true;
            k.finishTime = k.raceTime;
            finishRace();
          } else if (k.lap === totalLaps) {
            sound.lap(true);
            lapBanner = { text: "FINAL LAP!", color: "#ff5c7c", timer: 2.2 };
            triggerSurpriseEvent();
          } else {
            sound.lap(false);
            lapBanner = { text: `LAP ${k.lap}`, color: "#ffd93b", timer: 1.8 };
            triggerSurpriseEvent();
          }
        } else if (!k.isPlayer && k.lap > window.TTK.ROAD_CONFIG.laps && !k.finished) {
          k.finished = true;
          k.finishTime = k.raceTime;
        }
      }
    }
    itemJustPressed = false;

    // Collisions & pickups
    window.TTK.collisions.step(karts, track, hazards, projectiles, hitFx, sound, eventState, dt);

    // Update live rankings (1st–4th)
    const sorted = karts.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalDistance - a.totalDistance;
    });
    sorted.forEach((k, idx) => { k.rank = idx + 1; });

    // Camera follow player smoothly + dynamic FOV boost pull-back
    const targetFov = window.TTK.ROAD_CONFIG.fieldOfView + (player.boostTimer > 0 || player.warpTimer > 0 ? 11 : 0);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
    camera.z = (player.z - 640 + track.trackLength) % track.trackLength;
    camera.x += (player.x * 0.85 - camera.x) * Math.min(1, dt * 8);
    const curSeg = track.segments[((Math.floor(player.z / segLen) % numSegs) + numSegs) % numSegs];
    camera.skyOffset += (curSeg.curve || 0) * (player.speed / 300) * dt * 0.35;
    camera.pitchOffset += (Math.max(-24, Math.min(24, (curSeg.p2.world.y - curSeg.p1.world.y) * 0.14)) - camera.pitchOffset) * Math.min(1, dt * 5);

    // Emit player VFX particles
    const px = WIDTH / 2;
    const py = HEIGHT - 56;
    if (player.drifting && player.driftTier > 0) {
      fx.emitDriftSparks(px, py, player.driftTier, -player.driftDir);
      fx.emitDriftSparks(px, py, player.driftTier, player.driftDir);
    }
    if (player.boostTimer > 0 || player.warpTimer > 0) {
      fx.emitExhaust(px, py, player.boostTier || 2);
    }
    if (player.offRoad && Math.abs(player.speed) > 40) {
      fx.emitOffroadDust(px, py, track.def.groundFallback);
    }
    fx.update(dt, track.def.weather);

    // Update procedural engine hum
    sound.updateEngine(
      Math.max(0, Math.min(1, player.speed / player.racer.stats.maxSpeed)),
      mode === "race" && !isAttract,
      player.drifting
    );
  }

  // --- Render Frame ---
  function render() {
    ctx.save();
    const shake = hitFx.getShakeOffset();
    ctx.translate(shake.x, shake.y);

    // 1. Track, parallax sky, props, pickups, hazards, projectiles & rivals
    window.TTK.trackRenderer.render(
      ctx, WIDTH, HEIGHT, track, camera, karts, assets, hazards, projectiles, worldTime, hitFx
    );

    // 2. Player Kart anchored cleanly at bottom-center with slight lean
    const leanX = player.steerVisual * 14;
    const px = WIDTH / 2 + leanX;
    const py = HEIGHT - 54;
    const speedRatio = Math.max(0, player.speed / player.racer.stats.maxSpeed);
    const playerScale = 0.90 - (player.boostTimer > 0 ? 0.03 : 0);

    // Back-layer particles behind player exhaust
    fx.drawParticles(ctx);

    window.TTK.spriteRenderer.drawKart(ctx, assets, player, px, py, playerScale, hitFx);

    // 3. Weather + speed lines overlay
    fx.drawWeather(ctx, track.def.weather);
    const speedLineAmt = (player.boostTimer > 0 || player.warpTimer > 0) ? 1.0 : Math.max(0, (speedRatio - 0.88) * 3.5);
    fx.drawSpeedLines(ctx, speedLineAmt);

    // 4. Hit flash + Callouts
    hitFx.drawFlash(ctx, WIDTH, HEIGHT);
    ctx.restore();

    if (mode === "race" || mode === "pause") {
      window.TTK.hudRenderer.draw(ctx, WIDTH, HEIGHT, {
        player, karts, track, countdown, eventState, lapBanner, time: worldTime
      });
      hitFx.drawCallouts(ctx, WIDTH, countdown.active ? 218 : 178);
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // --- Screen Navigation ---
  function setScreen(nextMode) {
    mode = nextMode;
    Object.keys(screens).forEach((k) => {
      screens[k].classList.toggle("active", k === nextMode);
    });
    const inRace = nextMode === "race";
    pauseBtn.classList.toggle("hidden", !inRace);
    hudTouch.classList.toggle("hidden", !inRace);
    const toolsEl = document.querySelector(".top-tools");
    if (toolsEl) toolsEl.classList.toggle("in-race", inRace);
  }

  function finishRace() {
    sound.finish(player.rank === 1);
    const sorted = karts.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalDistance - a.totalDistance;
    });

    const titleEl = document.getElementById("finish-title");
    const subEl = document.getElementById("finish-subtitle");
    const listEl = document.getElementById("finish-standings");
    const statsEl = document.getElementById("finish-stats");

    const medal = player.rank === 1 ? "JUARA 1! 🏆" : player.rank === 2 ? "POSISI 2! 🥈" : player.rank === 3 ? "POSISI 3! 🥉" : "FINIS!";
    titleEl.textContent = medal;
    subEl.textContent = `${track.def.name} · ${player.racer.name}`;

    listEl.innerHTML = sorted.map((k, idx) => `
      <div class="standing-row ${k.isPlayer ? "me" : ""}">
        <span class="pos">#${idx + 1}</span>
        <span class="dot" style="background:${k.racer.accent}"></span>
        <span class="name">${k.racer.name}${k.isPlayer ? " (KAMU)" : ""}</span>
        <span class="time">${k.finished ? formatTime(k.finishTime) : "BALAP..."}</span>
      </div>
    `).join("");

    statsEl.innerHTML = `
      <div><span>Waktu Total</span><strong>${formatTime(player.finishTime)}</strong></div>
      <div><span>Lap Terbaik</span><strong>${player.bestLap > 0 ? formatTime(player.bestLap) : "-"}</strong></div>
      <div><span>Boost Drift</span><strong>${player.boostCount}×</strong></div>
      <div><span>Total Koin</span><strong>${player.totalCoins}</strong></div>
    `;
    setScreen("finish");
  }

  function formatTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const cs = Math.floor((t % 1) * 100);
    return `${m}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  }

  // --- Dynamic Select Cards using real atlas thumbnails & sky previews ---
  function renderSelectCards() {
    const racerGrid = document.getElementById("racer-grid");
    racerGrid.innerHTML = window.TTK.RACERS.map((r) => `
      <button type="button" class="racer-card ${r.id === selectedRacerId ? "selected" : ""}" data-racer="${r.id}" style="--accent:${r.accent}">
        <canvas class="racer-thumb" width="160" height="128" data-thumb="${r.id}"></canvas>
        <div class="racer-meta">
          <div class="racer-name">${r.name}</div>
          <div class="racer-title">${r.title}</div>
          <div class="racer-passive">⚡ ${r.passiveName}</div>
          <div class="racer-desc">${r.passiveDesc}</div>
          <div class="stat-row"><span>SPD</span>${dots(r.bars.speed)}</div>
          <div class="stat-row"><span>ACC</span>${dots(r.bars.accel)}</div>
          <div class="stat-row"><span>DRF</span>${dots(r.bars.drift)}</div>
        </div>
      </button>
    `).join("");

    // Draw each racer's real drift frame from its atlas!
    racerGrid.querySelectorAll("canvas[data-thumb]").forEach((cv) => {
      const id = cv.getAttribute("data-thumb");
      const c2 = cv.getContext("2d");
      const img = assets.atlases[id];
      const mf = window.SPRITE_MANIFESTS[id];
      if (img && mf) {
        const f = mf.frame_layout.rows.drift[0];
        c2.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, cv.width, cv.height);
      }
    });

    racerGrid.querySelectorAll(".racer-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        sound.uiClick();
        selectedRacerId = btn.getAttribute("data-racer");
        renderSelectCards();
      });
    });

    const trackGrid = document.getElementById("track-grid");
    trackGrid.innerHTML = window.TTK.TRACK_DEFS.map((t) => `
      <button type="button" class="track-card ${t.id === selectedTrackId ? "selected" : ""}" data-track="${t.id}" style="--accent:${t.accent}">
        <img src="./assets/skies/${t.skyKey}.jpg" alt="${t.name}" />
        <div class="track-overlay">
          <div class="track-name">${t.name}</div>
          <div class="track-sub">${t.subtitle}</div>
          <div class="track-diff">${"★".repeat(t.difficulty)}${"☆".repeat(3 - t.difficulty)}</div>
        </div>
      </button>
    `).join("");

    trackGrid.querySelectorAll(".track-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        sound.uiClick();
        selectedTrackId = btn.getAttribute("data-track");
        track = window.TTK.buildTrack(selectedTrackId);
        renderSelectCards();
      });
    });
  }

  function dots(n) {
    let out = '<span class="bars">';
    for (let i = 1; i <= 5; i++) out += `<i class="${i <= n ? "on" : ""}"></i>`;
    return out + "</span>";
  }

  // --- Wire UI Buttons ---
  document.getElementById("btn-quick-play").addEventListener("click", () => {
    sound.unlock(); sound.uiClick();
    initRace(false);
    setScreen("race");
  });
  document.getElementById("btn-open-select").addEventListener("click", () => {
    sound.unlock(); sound.uiClick();
    renderSelectCards();
    setScreen("select");
  });
  document.getElementById("btn-back-title").addEventListener("click", () => {
    sound.uiClick();
    setScreen("title");
  });
  document.getElementById("btn-start-race").addEventListener("click", () => {
    sound.unlock(); sound.uiClick();
    initRace(false);
    setScreen("race");
  });
  document.getElementById("btn-resume").addEventListener("click", () => {
    sound.uiClick();
    setScreen("race");
  });
  document.getElementById("btn-restart-pause").addEventListener("click", () => {
    sound.uiClick();
    initRace(false);
    setScreen("race");
  });
  document.getElementById("btn-quit-title").addEventListener("click", () => {
    sound.uiClick();
    initRace(true);
    setScreen("title");
  });
  document.getElementById("btn-race-again").addEventListener("click", () => {
    sound.uiClick();
    initRace(false);
    setScreen("race");
  });
  document.getElementById("btn-next-track").addEventListener("click", () => {
    sound.uiClick();
    const idx = window.TTK.TRACK_DEFS.findIndex((t) => t.id === selectedTrackId);
    selectedTrackId = window.TTK.TRACK_DEFS[(idx + 1) % window.TTK.TRACK_DEFS.length].id;
    initRace(false);
    setScreen("race");
  });
  document.getElementById("btn-finish-select").addEventListener("click", () => {
    sound.uiClick();
    renderSelectCards();
    setScreen("select");
  });
  pauseBtn.addEventListener("click", () => {
    if (mode === "race") setScreen("pause");
  });
  muteBtn.addEventListener("click", () => {
    const next = !sound.isMuted();
    sound.setMuted(next);
    muteBtn.textContent = next ? "🔇" : "🔊";
  });

  // --- Keyboard Controls ---
  window.addEventListener("keydown", (e) => {
    const c = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(c)) e.preventDefault();
    if (c === "ArrowUp" || c === "KeyW") keys.accel = true;
    if (c === "ArrowDown" || c === "KeyS") keys.brake = true;
    if (c === "ArrowLeft" || c === "KeyA") keys.left = true;
    if (c === "ArrowRight" || c === "KeyD") keys.right = true;
    if (c === "Space" || c === "ShiftLeft" || c === "ShiftRight") keys.drift = true;
    if (c === "KeyE" || c === "Enter" || c === "KeyF") {
      if (mode === "race" && !e.repeat) itemJustPressed = true;
      keys.item = true;
    }
    if ((c === "Escape" || c === "KeyP") && (mode === "race" || mode === "pause")) {
      setScreen(mode === "race" ? "pause" : "race");
    }
    if (c === "KeyR" && mode === "race") {
      initRace(false);
    }
    if (c === "KeyM") {
      const next = !sound.isMuted();
      sound.setMuted(next);
      muteBtn.textContent = next ? "🔇" : "🔊";
    }
  });

  window.addEventListener("keyup", (e) => {
    const c = e.code;
    if (c === "ArrowUp" || c === "KeyW") keys.accel = false;
    if (c === "ArrowDown" || c === "KeyS") keys.brake = false;
    if (c === "ArrowLeft" || c === "KeyA") keys.left = false;
    if (c === "ArrowRight" || c === "KeyD") keys.right = false;
    if (c === "Space" || c === "ShiftLeft" || c === "ShiftRight") keys.drift = false;
    if (c === "KeyE" || c === "Enter" || c === "KeyF") keys.item = false;
  });

  // --- Touch / Pointer Controls ---
  function bindTouch(id, prop, isItem) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      if (isItem) itemJustPressed = true;
      keys[prop] = true;
      el.classList.add("down");
    });
    const up = () => { keys[prop] = false; el.classList.remove("down"); };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  }
  bindTouch("tc-left", "left");
  bindTouch("tc-right", "right");
  bindTouch("tc-gas", "accel");
  bindTouch("tc-drift", "drift");
  bindTouch("tc-item", "item", true);

  // Boot!
  preloadAll();
})();
