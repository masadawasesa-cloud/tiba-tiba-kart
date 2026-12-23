/* Tiba-tiba Kart — Tiga trek pseudo-3D.
   Layout tiap trek adalah daftar ruas
   [enter, hold, leave, curve, height]: curve masuk perlahan
   selama enter segmen, penuh selama hold, keluar selama leave;
   curve positif membelok ke kanan. height adalah total perubahan
   ketinggian ruas itu dalam satuan segmentLength.
   Nilai at pada coinArcs/crateRows/boostPads adalah fraksi
   panjang trek (0..1).
   buildTrack() mengembangkan ruas menjadi segmen yang dimakan
   renderer & fisika: p1/p2, color, sprites, pickups, boostPad. */
window.TTK = window.TTK || {};

window.TTK.ROAD_CONFIG = {
  segmentLength: 200,
  rumbleLength: 3,
  lanes: 3,
  roadWidth: 2100,
  cameraHeight: 1100,
  fieldOfView: 100,
  drawDistance: 240,
  laps: 3
};

window.TTK.TRACK_DEFS = [
  {
    id: "sunburstCove",
    name: "Sunburst Cove",
    subtitle: "Pantai Tropis Cepat",
    difficulty: 1,
    accent: "#ffb62e",
    skyKey: "cove",
    tileKey: "cove",
    weather: "pollen",
    skyTint: "#6dcbf5",
    groundFallback: "#f0d394",
    fogColor: "rgba(255,224,178,0.36)",
    colors: {
      light: { grass: "#2db37a", road: "#5f6875", rumble: "#ff5c4d", lane: "#fff6d8" },
      dark: { grass: "#239d69", road: "#525b67", rumble: "#fff8eb", lane: null }
    },
    layout: [
      [18, 22, 18, 0, 0], [20, 30, 20, 2.2, 8], [15, 18, 15, 0, -6],
      [22, 32, 22, -2.5, 4], [16, 20, 16, 1.4, -6], [20, 34, 20, 3.0, 12],
      [16, 22, 16, -2.2, -10], [18, 28, 18, -3.1, -4], [14, 20, 14, 1.8, 6]
    ],
    props: [
      { key: "palm-tree", side: -1, mod: 5, rem: 0 },
      { key: "palm-tree", side: 1, mod: 6, rem: 2 },
      { key: "palm-tree", distant: true, mod: 17, rem: 0 }
    ],
    boostPads: [
      { at: 0.16, offset: 0, width: 0.34 },
      { at: 0.42, offset: 0.32, width: 0.34 },
      { at: 0.64, offset: -0.32, width: 0.34 },
      { at: 0.91, offset: 0, width: 0.34 }
    ],
    coinArcs: [
      { at: 0.05, offset: 0, count: 4 },
      { at: 0.22, offset: 0.35, count: 5 },
      { at: 0.45, offset: -0.35, count: 4 },
      { at: 0.68, offset: 0, count: 5 },
      { at: 0.89, offset: -0.25, count: 4 }
    ],
    crateRows: [
      { at: 0.11, offsets: [-0.52, 0, 0.52] },
      { at: 0.34, offsets: [-0.52, 0, 0.52] },
      { at: 0.59, offsets: [-0.52, 0, 0.52] },
      { at: 0.83, offsets: [-0.52, 0, 0.52] }
    ]
  },
  {
    id: "cinderCanyon",
    name: "Cinder Canyon",
    subtitle: "Ngarai Senja Berliku",
    difficulty: 2,
    accent: "#ff6b35",
    skyKey: "canyon",
    tileKey: "canyon",
    weather: "embers",
    skyTint: "#d96c45",
    groundFallback: "#b85535",
    fogColor: "rgba(255,150,92,0.34)",
    colors: {
      light: { grass: "#c9663c", road: "#5a4b49", rumble: "#ffb703", lane: "#ffe4b5" },
      dark: { grass: "#b35430", road: "#4b3e3c", rumble: "#3b231d", lane: null }
    },
    layout: [
      [16, 18, 16, 0, 0], [18, 30, 18, -3.6, 14], [14, 16, 14, 3.8, -10],
      [20, 34, 20, 2.8, 18], [16, 20, 16, -4.2, -16], [18, 28, 18, 0, 12],
      [18, 32, 18, -3.5, -14], [16, 24, 16, 4.0, 6], [14, 18, 14, -2.0, -4]
    ],
    props: [
      { key: "cactus-rock", side: -1, mod: 5, rem: 0 },
      { key: "cactus-rock", side: 1, mod: 6, rem: 2 },
      { key: "cactus-rock", distant: true, mod: 17, rem: 0 }
    ],
    boostPads: [
      { at: 0.14, offset: -0.25, width: 0.34 },
      { at: 0.35, offset: 0.3, width: 0.34 },
      { at: 0.55, offset: 0, width: 0.34 },
      { at: 0.76, offset: -0.3, width: 0.34 },
      { at: 0.92, offset: 0.22, width: 0.34 }
    ],
    coinArcs: [
      { at: 0.04, offset: -0.3, count: 4 },
      { at: 0.19, offset: 0.4, count: 5 },
      { at: 0.39, offset: -0.4, count: 5 },
      { at: 0.58, offset: 0.25, count: 4 },
      { at: 0.79, offset: 0, count: 5 }
    ],
    crateRows: [
      { at: 0.09, offsets: [-0.52, 0, 0.52] },
      { at: 0.29, offsets: [-0.52, 0, 0.52] },
      { at: 0.51, offsets: [-0.52, 0, 0.52] },
      { at: 0.72, offsets: [-0.52, 0, 0.52] },
      { at: 0.88, offsets: [-0.52, 0, 0.52] }
    ]
  },
  {
    id: "frostbiteCitadel",
    name: "Frostbite Citadel",
    subtitle: "Benteng Es Aurora",
    difficulty: 3,
    accent: "#37c8e8",
    skyKey: "frost",
    tileKey: "frost",
    weather: "snow",
    skyTint: "#1c4069",
    groundFallback: "#c9e6f5",
    fogColor: "rgba(130,224,255,0.30)",
    colors: {
      light: { grass: "#c7e4f2", road: "#455a75", rumble: "#3ce5ff", lane: "#e8fbff" },
      dark: { grass: "#aecfe3", road: "#394a63", rumble: "#ffffff", lane: null }
    },
    layout: [
      [14, 16, 14, 0, 0], [18, 28, 18, 4.1, 16], [16, 24, 16, -4.4, -14],
      [14, 18, 14, 3.6, 10], [20, 34, 20, -4.6, -18], [14, 20, 14, 0, 16],
      [18, 30, 18, 4.2, -12], [16, 26, 16, -3.8, 10], [18, 22, 18, 2.5, -10]
    ],
    props: [
      { key: "snow-pine", side: -1, mod: 5, rem: 0 },
      { key: "snow-pine", side: 1, mod: 6, rem: 2 },
      { key: "snow-pine", distant: true, mod: 17, rem: 0 }
    ],
    boostPads: [
      { at: 0.13, offset: 0, width: 0.34 },
      { at: 0.31, offset: -0.3, width: 0.34 },
      { at: 0.50, offset: 0.3, width: 0.34 },
      { at: 0.69, offset: 0, width: 0.34 },
      { at: 0.89, offset: 0.25, width: 0.34 }
    ],
    coinArcs: [
      { at: 0.05, offset: 0.35, count: 4 },
      { at: 0.21, offset: -0.38, count: 5 },
      { at: 0.41, offset: 0.35, count: 4 },
      { at: 0.61, offset: 0, count: 5 },
      { at: 0.80, offset: -0.3, count: 4 }
    ],
    crateRows: [
      { at: 0.10, offsets: [-0.52, 0, 0.52] },
      { at: 0.27, offsets: [-0.52, 0, 0.52] },
      { at: 0.47, offsets: [-0.52, 0, 0.52] },
      { at: 0.67, offsets: [-0.52, 0, 0.52] },
      { at: 0.85, offsets: [-0.52, 0, 0.52] }
    ]
  }
];

function easeIn(t) {
  return t * t;
}

function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

window.TTK.buildTrack = function buildTrack(trackId) {
  const def = window.TTK.TRACK_DEFS.find((t) => t.id === trackId)
    || window.TTK.TRACK_DEFS[0];
  const cfg = window.TTK.ROAD_CONFIG;
  const segLen = cfg.segmentLength;

  /* Ketinggian di setiap titik batas segmen. Curve masuk dengan
     easeIn selama enter, penuh selama hold, keluar dengan
     easeInOut selama leave; ketinggian bertransisi easeInOut
     sepanjang seluruh ruas menuju startY + height * segLen. */
  const heights = [0];
  const curves = [];
  let y = 0;
  for (const [enter, hold, leave, curve, height] of def.layout) {
    const sectionTotal = enter + hold + leave;
    const startY = y;
    const endY = y + height * segLen;
    let done = 0;
    const pushSection = (count, curveAt) => {
      for (let i = 0; i < count; i++) {
        curves.push(curveAt(i));
        done++;
        heights.push(startY + (endY - startY) * easeInOut(done / sectionTotal));
      }
    };
    pushSection(enter, (i) => curve * easeIn(i / enter));
    pushSection(hold, () => curve);
    pushSection(leave, (i) => curve * (1 - easeInOut(i / leave)));
    y = endY;
  }
  /* Ruas penutup: 30 segmen lurus yang menurunkan ketinggian
     kembali ke nol supaya sambungan lap mulus. */
  for (let i = 1; i <= 30; i++) {
    curves.push(0);
    heights.push(y + (0 - y) * easeInOut(i / 30));
  }

  const total = curves.length;
  const segments = [];
  for (let i = 0; i < total; i++) {
    const band = Math.floor(i / cfg.rumbleLength) % 2 === 0;
    segments.push({
      index: i,
      curve: curves[i],
      p1: {
        world: { y: heights[i], z: i * segLen },
        camera: {},
        screen: {}
      },
      p2: {
        world: { y: heights[i + 1], z: (i + 1) * segLen },
        camera: {},
        screen: {}
      },
      color: band ? def.colors.light : def.colors.dark,
      sprites: [],
      pickups: [],
      cars: [],
      boostPad: null,
      clip: 0
    });
  }

  /* Properti pinggir jalan, deterministik per indeks segmen n:
     kiri n%5==0, kanan n%6==2, dan pasangan jauh n%17==0. */
  for (let n = 0; n < total; n++) {
    for (const rule of def.props) {
      if (n % rule.mod !== rule.rem) continue;
      if (rule.distant) {
        segments[n].sprites.push({
          key: rule.key,
          offset: -3.4 - ((n * 19) % 5) * 0.25,
          scale: 1.24
        });
        segments[n].sprites.push({
          key: rule.key,
          offset: 3.3 + ((n * 23) % 5) * 0.25,
          scale: 1.22
        });
      } else if (rule.side < 0) {
        segments[n].sprites.push({
          key: rule.key,
          offset: -1.78 - ((n * 13) % 7) * 0.18,
          scale: 0.96 + ((n * 3) % 4) * 0.09
        });
      } else {
        segments[n].sprites.push({
          key: rule.key,
          offset: 1.78 + ((n * 17) % 7) * 0.18,
          scale: 0.96 + ((n * 5) % 4) * 0.09
        });
      }
    }
  }

  /* Koin melengkung mengikuti garis balap. */
  for (const arc of def.coinArcs) {
    const start = Math.round(arc.at * total);
    for (let n = 0; n < arc.count; n++) {
      const idx = (start + n * 3) % total;
      segments[idx].pickups.push({
        type: "coin",
        offset: arc.offset,
        respawnTimer: 0
      });
    }
  }

  /* Baris kotak hadiah melintang jalan. */
  for (const row of def.crateRows) {
    for (const offset of row.offsets) {
      segments[Math.round(row.at * total) % total].pickups.push({
        type: "crate",
        offset,
        respawnTimer: 0
      });
    }
  }

  /* Pad boost tiga segmen berturut-turut. */
  for (const pad of def.boostPads) {
    const start = Math.round(pad.at * total);
    for (let n = 0; n < 3; n++) {
      segments[(start + n) % total].boostPad = {
        offset: pad.offset,
        width: pad.width
      };
    }
  }

  return { def, segments, trackLength: total * segLen };
};
