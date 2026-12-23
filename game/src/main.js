/* Tiba-tiba Kart — main entry: screens, race state machine, input, items, events.
   Classic script (loaded last by index.html); every subsystem arrives on
   window.TTK from the config/physics/ai/fx/render/audio scripts before it. */
(function main() {
  "use strict";

  var TTK = window.TTK || {};
  var W = 1280;
  var H = 720;
  var TOTAL_LAPS = (TTK.ROAD_CONFIG && TTK.ROAD_CONFIG.laps) || 3;
  var SEG_LEN = (TTK.ROAD_CONFIG && TTK.ROAD_CONFIG.segmentLength) || 200;
  var ROAD_W = (TTK.ROAD_CONFIG && TTK.ROAD_CONFIG.roadWidth) || 2100;
  var CAM_H = (TTK.ROAD_CONFIG && TTK.ROAD_CONFIG.cameraHeight) || 1100;
  var FOV = (TTK.ROAD_CONFIG && TTK.ROAD_CONFIG.fieldOfView) || 100;
  var JUICED_COIN_COST = 10;

  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");
  canvas.width = W;
  canvas.height = H;

  function el(id) { return document.getElementById(id); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function wrapZ(z, len) { return ((z % len) + len) % len; }
  function fmtTime(sec) {
    if (!isFinite(sec) || sec == null) return "--:--.---";
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(3);
  }
  function ordinal(n) { return n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"); }

  /* ---------------- assets ---------------- */
  var assets = { atlases: {}, skies: {}, props: {}, logo: null, ready: false };
  (function loadAssets() {
    var jobs = [];
    function queue(store, key, src) {
      var img = new Image();
      jobs.push(new Promise(function (resolve) {
        img.onload = resolve;
        img.onerror = resolve; /* a missing picture must never block the race */
      }));
      img.src = src;
      if (store) store[key] = img;
      return img;
    }
    (TTK.RACERS || []).forEach(function (r) {
      queue(assets.atlases, r.id, "./assets/" + r.id + "-atlas.png");
    });
    ["cove", "canyon", "frost"].forEach(function (k) {
      queue(assets.skies, k, "./assets/skies/" + k + ".jpg");
    });
    ["bounty-crate", "cactus-rock", "palm-tree", "snow-pine"].forEach(function (k) {
      queue(assets.props, k, "./assets/props/" + k + ".png");
    });
    assets.logo = queue(null, null, "./assets/logo.png");
    Promise.all(jobs).then(function () { assets.ready = true; });
  })();

  /* ---------------- shared fx / sound ---------------- */
  var sound = TTK.sound || null;
  var fx = TTK.createHitFeedback ? TTK.createHitFeedback() : null;
  var particles = TTK.createNitroParticles ? TTK.createNitroParticles(W, H) : null;

  /* ---------------- game state ---------------- */
  var mode = "title"; /* title | select | countdown | race | paused | finished */
  var selectedRacerId = TTK.RACERS && TTK.RACERS[0] ? TTK.RACERS[0].id : "vex";
  var selectedTrackId = TTK.TRACK_DEFS && TTK.TRACK_DEFS[0] ? TTK.TRACK_DEFS[0].id : "sunburstCove";

  var track = null;
  var karts = [];
  var player = null;
  var hazards = [];
  var projectiles = [];
  var raceClock = 0;
  var wallClock = 0;
  var eventState = { type: null, label: "", timer: 0 };
  var eventArmedForLap = 0;   /* next lap number that still owes an event */
  var eventDelay = 0;         /* seconds after GO / lap line before it fires */
  var lapBanner = { text: "", color: "#ffd93b", timer: 0 };
  var countdown = { active: false, display: "", step: 0, t: 0, lastBeep: 99 };
  var camera = { x: 0, y: CAM_H, z: 0, fov: FOV, pitchOffset: 0, skyOffset: 0 };
  var finishOrder = [];

  /* ---------------- kart factory ---------------- */
  function makeKart(racer, slot, isPlayer) {
    var lanes = [-0.55, 0.55, -0.28, 0.28];
    return {
      id: racer.id, racer: racer, isPlayer: !!isPlayer,
      x: lanes[slot % lanes.length],
      z: SEG_LEN + slot * SEG_LEN * 2, prevZ: SEG_LEN + slot * SEG_LEN * 2,
      speed: 0, steerVisual: 0, animTime: Math.random() * 10,
      lap: 1, lapDist: 0, lapStartTime: 0, bestLap: null, raceTime: 0,
      rank: slot + 1, coins: 0, totalCoins: 0,
      totalDistance: SEG_LEN + slot * SEG_LEN * 2,
      ownDistance: 0, ownLap: 1, finished: false, finishTime: null,
      item: null, pendingItem: null, rouletteTimer: 0,
      drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
      boostTimer: 0, boostTier: 0, boostCount: 0, boostPadCooldown: 0,
      shieldTimer: 0, bumperShield: false, invulnTimer: 0, spinTimer: 0,
      flashTimer: 0, warpTimer: 0, hopY: 0, hopVy: 0, hopCooldown: 0,
      offRoad: false, hasStarted: false, justFinishedLap: false, justHitPad: false,
      aiLane: lanes[slot % lanes.length], aiLaneTimer: 0, aiItemDelay: 2 + slot,
      rubberMult: 1
    };
  }

  function segmentAt(z) {
    if (!track || !track.segments.length) return null;
    var idx = Math.floor(wrapZ(z, track.trackLength) / SEG_LEN) % track.segments.length;
    return track.segments[idx];
  }

  function progressOf(k) {
    return (Math.max(1, k.lap) - 1) * (track ? track.trackLength : 1) + wrapZ(k.z, track ? track.trackLength : 1);
  }

  function refreshRanks() {
    var sorted = karts.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return progressOf(b) - progressOf(a);
    });
    sorted.forEach(function (k, i) { k.rank = i + 1; });
    return sorted;
  }

  /* ---------------- screens ---------------- */
  var SCREEN_IDS = ["screen-title", "screen-select", "screen-pause", "screen-finish"];
  function showScreen(id) {
    /* styles.css shows a screen only via .screen.active — inline
       display alone would leave select/pause/finish invisible. */
    SCREEN_IDS.forEach(function (sid) {
      var node = el(sid);
      if (node) {
        node.classList.toggle("active", sid === id);
        node.style.display = "";
      }
    });
    var racing = mode === "race" || mode === "countdown";
    var touch = el("touch-controls");
    if (touch) touch.classList.toggle("hidden", !(racing && isTouchDevice()));
    var pauseBtn = el("btn-pause-hud");
    if (pauseBtn) pauseBtn.classList.toggle("hidden", !racing);
  }
  function isTouchDevice() {
    return "ontouchstart" in window || navigator.maxTouchPoints > 0;
  }

  function buildSelectGrids() {
    var racerGrid = el("racer-grid");
    var trackGrid = el("track-grid");
    if (racerGrid) {
      racerGrid.innerHTML = "";
      (TTK.RACERS || []).forEach(function (r) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "select-card racer-card" + (r.id === selectedRacerId ? " selected" : "");
        b.style.outline = r.id === selectedRacerId ? "3px solid " + (r.accent || "#ffd93b") : "";
        b.innerHTML = "<strong class=\"racer-name\"></strong><div class=\"racer-title\"></div><div class=\"racer-desc\"></div>";
        b.querySelector("strong").textContent = r.name;
        b.querySelector(".racer-title").textContent = r.title || "";
        b.querySelector(".racer-desc").textContent =
          (r.passiveName ? r.passiveName + " — " : "") + (r.passiveDesc || "");
        b.addEventListener("click", function () {
          selectedRacerId = r.id;
          if (sound) sound.uiClick();
          buildSelectGrids();
          setupScene(); /* preview the pick on the road behind the panel */
        });
        racerGrid.appendChild(b);
      });
    }
    if (trackGrid) {
      trackGrid.innerHTML = "";
      (TTK.TRACK_DEFS || []).forEach(function (t) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "select-card track-card" + (t.id === selectedTrackId ? " selected" : "");
        b.style.outline = t.id === selectedTrackId ? "3px solid " + (t.accent || "#ffd93b") : "";
        b.innerHTML = "<strong class=\"track-name\"></strong><div class=\"track-sub\"></div><div class=\"track-diff\"></div>";
        b.querySelector("strong").textContent = t.name;
        b.querySelector(".track-sub").textContent = t.subtitle || "";
        b.querySelector(".track-diff").textContent = t.difficulty ? "Difficulty: " + t.difficulty : "";
        b.addEventListener("click", function () {
          selectedTrackId = t.id;
          if (sound) sound.uiClick();
          buildSelectGrids();
          setupScene();
        });
        trackGrid.appendChild(b);
      });
    }
  }

  /* ---------------- race setup ---------------- */
  function setupScene() {
    track = TTK.buildTrack ? TTK.buildTrack(selectedTrackId) : null;
    var roster = (TTK.RACERS || []).slice();
    var mine = TTK.getRacerById ? TTK.getRacerById(selectedRacerId) : roster[0];
    var rivals = roster.filter(function (r) { return r.id !== selectedRacerId; }).slice(0, 3);
    /* Player starts at the back of the grid (slot 0), rivals ahead
       under the gantry — slot order is z order is opening rank. */
    karts = [makeKart(mine, 0, true)];
    rivals.forEach(function (r, i) { karts.push(makeKart(r, i + 1, false)); });
    player = karts[0];
    hazards = [];
    projectiles = [];
    finishOrder = [];
    raceClock = 0;
    eventState = { type: null, label: "", timer: 0 };
    lapBanner = { text: "", color: "#ffd93b", timer: 0 };
    if (fx && fx.reset) fx.reset();
    if (particles) particles.clear();
    refreshRanks();
    snapCamera();
  }

  function startRace() {
    if (sound) sound.unlock();
    setupScene();
    mode = "countdown";
    countdown = { active: true, display: "3", step: 3, t: 3.6, lastBeep: 99 };
    accelHeldSince = null;
    accelPressedAt = null;
    eventArmedForLap = 1;
    eventDelay = 7; /* first tiba-tiba lands a few seconds into lap 1 */
    showScreen(null);
  }

  function toTitle() {
    mode = "title";
    setupScene();
    showScreen("screen-title");
  }

  function pauseRace() {
    if (mode !== "race" && mode !== "countdown") return;
    mode = "paused";
    showScreen("screen-pause");
    if (sound) sound.updateEngine(0, false, false);
  }
  function resumeRace() {
    if (mode !== "paused") return;
    mode = countdown.active ? "countdown" : "race";
    showScreen(null);
  }

  /* ---------------- input ---------------- */
  var keys = {};
  var touch = { left: false, right: false, gas: false, drift: false, item: false };
  var accelHeldSince = null;  /* countdown clock value when gas first went down */
  var accelPressedAt = null;  /* countdown clock value of the latest gas press */
  var itemQueued = false;

  function gasDown() { return !!(keys.KeyW || keys.ArrowUp || touch.gas); }
  function playerInput() {
    return {
      accel: gasDown(),
      brake: !!(keys.KeyS || keys.ArrowDown),
      left: !!(keys.KeyA || keys.ArrowLeft || touch.left),
      right: !!(keys.KeyD || keys.ArrowRight || touch.right),
      drift: !!(keys.ShiftLeft || keys.ShiftRight || touch.drift),
      item: itemQueued
    };
  }

  window.addEventListener("keydown", function (e) {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys[e.code] = true;
    if (sound) sound.unlock();
    if ((e.code === "KeyW" || e.code === "ArrowUp") && mode === "countdown") {
      accelPressedAt = countdown.t;
      if (accelHeldSince === null) accelHeldSince = countdown.t;
    }
    /* Title screen promises Space = item, Shift = drift (E also works). */
    if ((e.code === "KeyE" || e.code === "Space") && mode === "race") itemQueued = true;
    if (e.code === "KeyP" || e.code === "Escape") {
      if (mode === "paused") resumeRace(); else pauseRace();
    }
    if (e.code === "KeyR" && (mode === "race" || mode === "paused" || mode === "finished")) startRace();
    if (e.code === "KeyM") toggleMute();
    if (e.code === "Enter" && mode === "title") { mode = "select"; buildSelectGrids(); showScreen("screen-select"); }
  });
  window.addEventListener("keyup", function (e) {
    keys[e.code] = false;
    if (!gasDown()) accelHeldSince = null;
  });

  function bindTouch(id, flag) {
    var node = el(id);
    if (!node) return;
    function on(e) {
      e.preventDefault();
      if (sound) sound.unlock();
      if (flag === "item") { if (mode === "race") itemQueued = true; return; }
      touch[flag] = true;
      if (flag === "gas" && mode === "countdown") {
        accelPressedAt = countdown.t;
        if (accelHeldSince === null) accelHeldSince = countdown.t;
      }
    }
    function off(e) { e.preventDefault(); touch[flag] = false; if (!gasDown()) accelHeldSince = null; }
    node.addEventListener("pointerdown", on);
    node.addEventListener("pointerup", off);
    node.addEventListener("pointerleave", off);
    node.addEventListener("pointercancel", off);
    node.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  bindTouch("tc-left", "left");
  bindTouch("tc-right", "right");
  bindTouch("tc-gas", "gas");
  bindTouch("tc-drift", "drift");
  bindTouch("tc-item", "item");

  function toggleMute() {
    if (!sound) return;
    sound.setMuted(!sound.isMuted());
    var b = el("btn-mute");
    if (b) b.textContent = sound.isMuted() ? "🔇" : "🔊";
  }

  function wire(id, fn) {
    var node = el(id);
    if (node) node.addEventListener("click", function () {
      if (sound) { sound.unlock(); sound.uiClick(); }
      fn();
    });
  }
  wire("btn-quick-play", startRace);
  wire("btn-open-select", function () { mode = "select"; buildSelectGrids(); showScreen("screen-select"); });
  wire("btn-back-title", toTitle);
  wire("btn-start-race", startRace);
  wire("btn-pause-hud", function () { if (mode === "paused") resumeRace(); else pauseRace(); });
  wire("btn-mute", toggleMute);
  wire("btn-resume", resumeRace);
  wire("btn-restart-pause", startRace);
  wire("btn-quit-title", toTitle);
  wire("btn-race-again", startRace);
  wire("btn-finish-select", function () { mode = "select"; buildSelectGrids(); showScreen("screen-select"); });
  wire("btn-next-track", function () {
    var defs = TTK.TRACK_DEFS || [];
    var i = defs.findIndex(function (t) { return t.id === selectedTrackId; });
    if (defs.length) selectedTrackId = defs[(i + 1) % defs.length].id;
    startRace();
  });

  /* ---------------- items ---------------- */
  /* Use-callouts keyed by this codebase's item ids (slick = banana,
     zap = lightning); juicedText is the 10-coin upgraded variant. */
  var ITEM_CALLOUTS = {
    turbo:  { text: "TURBO!",           juicedText: "NITRO DEWA!",    color: "#4ce8ff" },
    rocket: { text: "ROKET CABAI!",     juicedText: "ROKET PENCARI!", color: "#ff5544" },
    bomb:   { text: "BOM NANAS!",       juicedText: "MEGA NANAS!",    color: "#ff9900" },
    slick:  { text: "MINYAK PISANG!",   juicedText: "BANJIR MINYAK!", color: "#f5c41a" },
    shield: { text: "PERISAI AKTIF!",   juicedText: "KUBAH BAJA!",    color: "#33d6ff" },
    warp:   { text: "BINTANG WARP!",    juicedText: "KOMBO WARP!",    color: "#ff66ee" },
    zap:    { text: "PETIR TIBA-TIBA!", juicedText: "BADAI PETIR!",   color: "#ffe135" }
  };

  function useItem(kart) {
    if (!kart.item || kart.finished || kart.spinTimer > 0) return;
    var id = kart.item;
    kart.item = null;
    var juiced = kart.coins >= JUICED_COIN_COST;
    if (juiced) kart.coins -= JUICED_COIN_COST;
    var callout = ITEM_CALLOUTS[id];
    if (kart.isPlayer && fx && callout) {
      fx.callout(juiced ? callout.juicedText : callout.text, callout.color);
    }
    var len = track.trackLength;
    if (id === "turbo") {
      if (TTK.kartPhysics) TTK.kartPhysics.applyBoost(kart, juiced ? 3 : 2, juiced ? 2.4 : 1.5);
      if (sound && kart.isPlayer) sound.boost(juiced ? 3 : 2);
    } else if (id === "rocket" || id === "bomb") {
      var count = juiced ? 3 : 1;
      for (var i = 0; i < count; i++) {
        projectiles.push({
          type: id, ownerId: kart.id,
          x: clamp(kart.x + (i - (count - 1) / 2) * 0.35, -1.4, 1.4),
          z: wrapZ(kart.z + SEG_LEN * 1.5, len),
          speed: kart.speed * (id === "bomb" ? 1.15 : 1.6) + (id === "bomb" ? 2500 : 4500),
          life: 7, maxLife: 7, radius: id === "bomb" ? (juiced ? 0.62 : 0.45) : 0.32
        });
      }
      if (sound && kart.isPlayer) sound.itemFire();
    } else if (id === "slick") {
      var drops = juiced ? [-0.6, 0, 0.6] : [0];
      drops.forEach(function (dx) {
        hazards.push({
          type: "slick", ownerId: kart.id,
          x: clamp(kart.x + dx, -1.4, 1.4),
          z: wrapZ(kart.z - SEG_LEN * 1.2, len),
          life: 25, maxLife: 25
        });
      });
      if (sound && kart.isPlayer) sound.itemFire();
    } else if (id === "shield") {
      kart.shieldTimer = juiced ? 16 : 9;
      kart.bumperShield = true;
      if (sound && kart.isPlayer) sound.crate();
    } else if (id === "zap") {
      karts.forEach(function (other) {
        if (other === kart || other.finished) return;
        if (!juiced && progressOf(other) < progressOf(kart)) return; /* plain zap only bites ahead */
        if (other.shieldTimer > 0) { other.shieldTimer = 0; other.bumperShield = false; return; }
        if (TTK.collisions) TTK.collisions.hitKart(other, fx, kart.isPlayer ? sound : null, "KESAMBAR!");
        other.spinTimer = Math.max(other.spinTimer, juiced ? 1.6 : 1.0);
        other.speed *= juiced ? 0.35 : 0.55;
      });
      if (fx) fx.flash("rgba(255,240,150,0.55)", 0.25);
      if (sound && kart.isPlayer) sound.zap();
    } else if (id === "warp") {
      kart.z = wrapZ(kart.z + len * (juiced ? 0.07 : 0.035), len);
      kart.prevZ = kart.z;
      kart.warpTimer = 1;
      kart.invulnTimer = Math.max(kart.invulnTimer, 1.5);
      if (fx && kart.isPlayer) fx.flash("rgba(160,120,255,0.5)", 0.3);
      if (sound && kart.isPlayer) sound.zap();
    }
    kart.aiItemDelay = 3 + Math.random() * 4;
  }

  function settleRoulette(kart, dt) {
    if (kart.rouletteTimer > 0) {
      kart.rouletteTimer = Math.max(0, kart.rouletteTimer - dt);
      if (kart.rouletteTimer === 0 && !kart.item) {
        kart.item = kart.pendingItem ||
          (TTK.pickRandomItem ? TTK.pickRandomItem(kart.rank) : "turbo");
        kart.pendingItem = null;
        if (kart.isPlayer && sound) sound.crate();
      }
    } else if (kart.pendingItem && !kart.item) {
      kart.item = kart.pendingItem;
      kart.pendingItem = null;
    }
  }

  /* ---------------- tiba-tiba events (one per lap) ---------------- */
  var EVENTS = [
    { type: "doubleCoins", label: "KOIN EMAS x2!" },
    { type: "nitroParty", label: "BADAI TURBO +12%!" },
    { type: "bonusCrate", label: "BONUS ITEM ACAK!" }
  ];
  var lastEventType = null;

  function fireEvent() {
    var pool = EVENTS.filter(function (e) { return e.type !== lastEventType; });
    var ev = pool[Math.floor(Math.random() * pool.length)];
    lastEventType = ev.type;
    eventState = { type: ev.type, label: ev.label, timer: 7.5 };
    if (fx) {
      fx.shake(6);
      fx.callout("TIBA-TIBA: " + ev.label, "#ffdf40");
    }
    if (sound) sound.zap();
    if (ev.type === "bonusCrate") {
      /* Everyone empty-handed rolls a random item, same roulette
         flow as driving through a crate. */
      karts.forEach(function (k) {
        if (k.item || k.rouletteTimer > 0) return;
        k.pendingItem = TTK.pickRandomItem ? TTK.pickRandomItem(k.rank) : "turbo";
        k.rouletteTimer = 0.9;
      });
    }
    /* doubleCoins is read live by the collisions module and
       nitroParty (+12% top speed) by kartPhysics, both via eventState */
  }

  /* ---------------- lap / finish bookkeeping ---------------- */
  function trackProgress(kart, dt) {
    var len = track.trackLength;
    var dz = wrapZ(kart.z - kart.prevZ, len);
    if (dz > len / 2) dz -= len; /* warped or pushed backwards */
    if (Math.abs(dz) < len * 0.25) kart.ownDistance += dz;
    kart.prevZ = kart.z;
    kart.raceTime = raceClock;

    /* kartPhysics counts laps at the gantry line (kart.lap, with a
       half-track guard so the grid start never counts); mirror that
       here so banner, events and finish all fire on the line itself,
       not at the grid slot a few seconds before it. */
    kart.ownLap = Math.min(kart.lap, TOTAL_LAPS);
    if (kart.justFinishedLap) {
      kart.justFinishedLap = false;
      if (kart.isPlayer && kart.lap <= TOTAL_LAPS) onPlayerLap(kart.lap);
    }
    if (!kart.finished && kart.lap > TOTAL_LAPS) {
      kart.finished = true;
      kart.finishTime = raceClock;
      finishOrder.push(kart);
      if (kart.isPlayer) finishRace();
    }
  }

  function onPlayerLap(lapNow) {
    if (lapNow > TOTAL_LAPS) return;
    var finalLap = lapNow === TOTAL_LAPS;
    lapBanner = {
      text: finalLap ? "LAP TERAKHIR!" : "LAP " + lapNow + " / " + TOTAL_LAPS,
      color: finalLap ? "#ff5d8f" : "#ffd93b",
      timer: 2.4
    };
    if (sound) sound.lap(finalLap);
    if (eventArmedForLap === lapNow) eventDelay = 4;
  }

  function finishRace() {
    mode = "finished";
    var standings = refreshRanks();
    if (sound) { sound.finish(player.rank === 1); sound.updateEngine(0, false, false); }
    var title = el("finish-title");
    var sub = el("finish-subtitle");
    var list = el("finish-standings");
    var stats = el("finish-stats");
    if (title) title.textContent = player.rank === 1 ? "JUARA! 🏆" : "FINIS " + ordinal(player.rank).toUpperCase();
    if (sub) sub.textContent = (track.def ? track.def.name : "") + " — " + TOTAL_LAPS + " lap selesai";
    if (list) {
      list.innerHTML = "";
      standings.forEach(function (k) {
        var row = document.createElement("div");
        row.className = "standing-row" + (k.isPlayer ? " me" : "");
        row.textContent =
          ordinal(k.rank) + "  " + k.racer.name +
          (k.finishTime != null ? "  —  " + fmtTime(k.finishTime) : "  —  masih balapan…");
        list.appendChild(row);
      });
    }
    if (stats) {
      stats.textContent =
        "Posisi " + player.rank + " dari " + karts.length +
        " • Waktu " + fmtTime(player.finishTime) +
        " • Lap terbaik " + fmtTime(player.bestLap) +
        " • Koin " + player.totalCoins +
        " • Boost " + player.boostCount + "x";
    }
    showScreen("screen-finish");
  }

  /* ---------------- countdown / perfect start ---------------- */
  function stepCountdown(dt) {
    countdown.t -= dt;
    var step = Math.ceil(countdown.t - 0.6); /* 3,2,1 then GO at t<=0.6 */
    if (countdown.t > 0.6) {
      countdown.step = clamp(step, 1, 3);
      countdown.display = String(countdown.step);
      if (countdown.step !== countdown.lastBeep) {
        countdown.lastBeep = countdown.step;
        if (sound) sound.countdown(false);
      }
      return;
    }
    /* GO */
    countdown.active = false;
    countdown.display = "GO!";
    countdown.step = 0;
    mode = "race";
    raceClock = 0;
    karts.forEach(function (k) { k.lapStartTime = 0; k.hasStarted = true; });
    if (sound) sound.countdown(true);
    lapBanner = { text: "GO!", color: "#7CFC00", timer: 1.1 };
    /* Perfect start: gas freshly pressed in the last beat before GO.
       Gas held down from early in the count bogs the kart instead. */
    var pressedLate = accelPressedAt !== null && accelPressedAt <= 1.0;
    var heldEarly = accelHeldSince !== null && accelHeldSince > 1.6;
    if (pressedLate && gasDown()) {
      if (TTK.kartPhysics) TTK.kartPhysics.applyBoost(player, 2, 1.8);
      if (fx) fx.callout("PERFECT START!", "#39ff88");
      if (sound) sound.boost(2);
    } else if (heldEarly && gasDown()) {
      player.spinTimer = Math.max(player.spinTimer, 0.7);
      player.speed = 0;
      if (fx) fx.callout("KECEPATAN GAS… BOGGED!", "#ff5d8f");
    }
    showScreen(null);
  }

  /* ---------------- per-frame simulation ---------------- */
  function simulate(dt) {
    raceClock += dt;
    if (lapBanner.timer > 0) lapBanner.timer -= dt;
    if (eventState.timer > 0) {
      eventState.timer -= dt;
      if (eventState.timer <= 0) eventState = { type: null, label: "", timer: 0 };
    }
    if (eventArmedForLap >= 1 && eventArmedForLap <= TOTAL_LAPS &&
        player.ownLap >= eventArmedForLap) {
      eventDelay -= dt;
      if (eventDelay <= 0) {
        fireEvent();
        eventArmedForLap += 1;
        eventDelay = 4;
      }
    }

    if (TTK.rubberBand) TTK.rubberBand.update(karts, player);

    var mine = playerInput();
    if (mine.item) { useItem(player); itemQueued = false; }

    karts.forEach(function (kart) {
      var seg = segmentAt(kart.z);
      var input;
      if (kart.isPlayer) {
        input = mine;
      } else if (TTK.rivalAI) {
        input = TTK.rivalAI.buildInput(kart, seg, karts, hazards, dt);
        if (input && input.item) useItem(kart);
      } else {
        input = { accel: true, brake: false, left: false, right: false, drift: false };
      }
      if (kart.finished) input = { accel: true, brake: false, left: false, right: false, drift: false };
      if (TTK.driftBoost) TTK.driftBoost.step(kart, input, dt);
      if (TTK.kartPhysics) {
        TTK.kartPhysics.step(kart, input, seg, track.trackLength, dt, eventState, false);
      }
      if (kart.justHitPad) {
        kart.justHitPad = false;
        if (kart.isPlayer && fx) fx.callout("BOOST PAD!", "#00f6ff");
      }
      settleRoulette(kart, dt);
      trackProgress(kart, dt);
    });

    if (TTK.collisions) {
      TTK.collisions.step(karts, track, hazards, projectiles, fx, sound, eventState, dt);
    }
    refreshRanks();

    /* exhaust / drift / dust flavour at the player's screen anchor */
    if (particles) {
      var px = W / 2 + player.steerVisual * 40;
      var py = H * 0.82;
      if (player.boostTimer > 0) particles.emitExhaust(px, py, player.boostTier || 1);
      if (player.drifting) {
        particles.emitDriftSparks(px - 46, py + 8, player.driftTier || 0, -1);
        particles.emitDriftSparks(px + 46, py + 8, player.driftTier || 0, 1);
      }
      if (player.offRoad && player.speed > 0) {
        particles.emitOffroadDust(px, py + 14, track.def ? track.def.groundFallback : "#c9a86a");
      }
    }
    if (sound) {
      var maxSpeed = (player.racer.stats && player.racer.stats.maxSpeed) || 1;
      sound.updateEngine(clamp(player.speed / maxSpeed, 0, 1.3), mode === "race", player.drifting);
    }
  }

  /* ---------------- camera + rendering ---------------- */
  function snapCamera() {
    if (!track || !player) return;
    camera.z = wrapZ(player.z - 640, track.trackLength);
    camera.x = player.x * 0.85;
    camera.y = CAM_H;
  }

  function followCamera(dt) {
    if (!track || !player) return;
    var seg = segmentAt(player.z);
    camera.z = wrapZ(player.z - 640, track.trackLength);
    camera.x += (player.x * 0.85 - camera.x) * Math.min(1, dt * 8);
    camera.y = CAM_H;
    camera.fov = FOV + (player.boostTimer > 0 ? 9 : 0);
    if (seg) {
      camera.skyOffset += seg.curve * (player.speed / 300) * dt * 0.35;
      var pitchTarget = clamp((seg.p2.world.y - seg.p1.world.y) * 0.14, -24, 24);
      camera.pitchOffset += (pitchTarget - camera.pitchOffset) * Math.min(1, dt * 5);
    }
  }

  function render(dt) {
    ctx.fillStyle = (track && track.def && track.def.fogColor) || "#87b7e8";
    ctx.fillRect(0, 0, W, H);
    if (!track) return;

    var shake = fx && fx.getShakeOffset ? fx.getShakeOffset() : { x: 0, y: 0 };
    ctx.save();
    ctx.translate(shake.x, shake.y);
    if (TTK.trackRenderer) {
      TTK.trackRenderer.render(
        ctx, W, H, track, camera, karts, assets, hazards, projectiles, wallClock, fx
      );
    }
    ctx.restore();

    /* trackRenderer deliberately skips the player; anchor it here,
       centre-bottom, at the scale rivals are capped against. */
    if (player && TTK.spriteRenderer &&
        (mode === "countdown" || mode === "race" ||
         mode === "paused" || mode === "finished")) {
      TTK.spriteRenderer.drawKart(
        ctx, assets, player,
        W / 2 + player.steerVisual * 40, H * 0.92,
        player.boostTimer > 0 ? 0.87 : 0.90, fx
      );
    }

    if (particles) {
      var weather = track.def ? track.def.weather : null;
      particles.update(dt, weather);
      particles.drawWeather(ctx, weather);
      particles.drawParticles(ctx);
      if (player && player.boostTimer > 0) {
        var maxSpeed = (player.racer.stats && player.racer.stats.maxSpeed) || 1;
        particles.drawSpeedLines(ctx, clamp(player.speed / maxSpeed - 0.55, 0, 0.8));
      }
    }

    if ((mode === "race" || mode === "countdown" || mode === "paused" || mode === "finished") &&
        TTK.hudRenderer) {
      TTK.hudRenderer.draw(ctx, W, H, {
        player: player,
        karts: karts,
        track: track,
        countdown: countdown,
        eventState: eventState,
        lapBanner: lapBanner,
        time: raceClock
      });
    }
    if (fx) {
      fx.drawFlash(ctx, W, H);
      fx.drawCallouts(ctx, W, 198); /* below HUD banner (y108-170), never stacked on it */
    }
  }

  /* ---------------- main loop ---------------- */
  var lastStamp = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0, (now - lastStamp) / 1000));
    lastStamp = now;
    wallClock += dt;

    if (fx && fx.update) fx.update(dt);
    var simDt = dt;
    if (fx && fx.consumeHitStop && fx.consumeHitStop(dt)) simDt = 0;

    if (mode === "countdown") {
      stepCountdown(dt);
      followCamera(dt);
    } else if (mode === "race") {
      if (simDt > 0) simulate(simDt);
      followCamera(dt);
    } else if (mode === "title" || mode === "select") {
      /* slow attract dolly down the home straight behind the panels */
      if (track) {
        camera.z = wrapZ(camera.z + SEG_LEN * 2.2 * dt, track.trackLength);
        camera.x = Math.sin(wallClock * 0.35) * 0.22;
        camera.y = CAM_H;
        camera.fov = FOV;
        camera.skyOffset += dt * 0.6;
      }
    } else if (mode === "finished") {
      if (simDt > 0) { /* let rivals roll home behind the results */
        karts.forEach(function (kart) {
          if (kart.isPlayer) return;
          var seg = segmentAt(kart.z);
          var input = TTK.rivalAI
            ? TTK.rivalAI.buildInput(kart, seg, karts, hazards, simDt)
            : { accel: true, left: false, right: false, drift: false, brake: false };
          if (TTK.kartPhysics) {
            TTK.kartPhysics.step(kart, input, seg, track.trackLength, simDt, eventState, false);
          }
          trackProgress(kart, simDt);
        });
        refreshRanks();
      }
      followCamera(dt);
    }
    /* paused: freeze the world, keep drawing the last scene */
    render(mode === "paused" ? 0 : dt);
  }

  /* ---------------- boot ---------------- */
  setupScene();
  buildSelectGrids();
  mode = "title";
  showScreen("screen-title");
  requestAnimationFrame(frame);
})();
