/* Tiba-tiba Kart — Tiga trek pseudo-3D.
   Layout tiap trek adalah daftar ruas [jumlahSegmen, curve, naik]:
   curve positif membelok ke kanan, naik adalah total perubahan
   ketinggian ruas itu (jumlahnya selalu nol supaya trek menutup).
   buildTrack() mengembangkan ruas menjadi segmen yang dimakan
   renderer & fisika: p1/p2, color, sprites, pickups, boostPad. */
window.TTK = window.TTK || {};

window.TTK.ROAD_CONFIG = {
  segmentLength: 200,
  rumbleLength: 3,
  lanes: 3,
  roadWidth: 1000,
  cameraHeight: 1000,
  fieldOfView: 100,
  drawDistance: 160,
  laps: 3
};

window.TTK.TRACK_DEFS = [
  {
    id: "sunburstCove",
    name: "Sunburst Cove",
    subtitle: "Pantai palem & pasir emas",
    difficulty: 1,
    accent: "#ffb62e",
    skyKey: "cove",
    tileKey: "cove",
    weather: "pollen",
    skyTint: "#8fd8f2",
    groundFallback: "#e3cd8a",
    fogColor: "rgba(190, 235, 250, 0.55)",
    colors: {
      light: { grass: "#ecd28f", road: "#5b6470", rumble: "#ff5a4e", lane: "#fff6d8" },
      dark: { grass: "#e0c27c", road: "#525a66", rumble: "#f7f3e8", lane: null }
    },
    layout: [
      [24, 0, 0], [26, 1.4, 120], [22, -1.8, 80], [28, 0.6, -200],
      [24, 2.4, 160], [20, -2.6, -60], [30, 0, 220], [24, -1.5, -320],
      [26, 1.9, 0], [22, -0.8, 140], [28, 2.8, -140], [24, 0, 0]
    ],
    props: [
      { key: "palm-tree", every: 5, offset: 1.85, scale: 1.05 },
      { key: "palm-tree", every: 11, offset: 2.95, scale: 1.55 }
    ],
    boostPads: [
      { at: 74, offset: -0.45, width: 0.34 },
      { at: 168, offset: 0.4, width: 0.34 },
      { at: 252, offset: 0, width: 0.38 }
    ],
    coinArcs: [
      { at: 38, offset: -0.55, count: 6 },
      { at: 112, offset: 0.5, count: 6 },
      { at: 196, offset: -0.4, count: 7 },
      { at: 272, offset: 0.45, count: 6 }
    ],
    crateRows: [
      { at: 62, offsets: [-0.55, 0, 0.55] },
      { at: 150, offsets: [-0.55, 0, 0.55] },
      { at: 232, offsets: [-0.55, 0, 0.55] }
    ]
  },
  {
    id: "cinderCanyon",
    name: "Cinder Canyon",
    subtitle: "Ngarai mesa & bara beterbangan",
    difficulty: 2,
    accent: "#ff6b35",
    skyKey: "canyon",
    tileKey: "canyon",
    weather: "embers",
    skyTint: "#f2a65a",
    groundFallback: "#b85c30",
    fogColor: "rgba(242, 166, 90, 0.5)",
    colors: {
      light: { grass: "#c96f3b", road: "#4c4348", rumble: "#ffd23e", lane: "#ffe9b0" },
      dark: { grass: "#ba6231", road: "#443b41", rumble: "#8a3324", lane: null }
    },
    layout: [
      [28, 0, 0], [22, 2.6, 240], [20, -3.1, 120], [26, 1.2, -360],
      [22, -2.2, 180], [28, 3.0, -80], [20, 0, 300], [24, -2.8, -420],
      [26, 1.7, 60], [22, -1.4, 160], [28, 2.4, -200], [24, 0, 0]
    ],
    props: [
      { key: "cactus-rock", every: 5, offset: 1.9, scale: 1.0 },
      { key: "cactus-rock", every: 11, offset: 3.0, scale: 1.6 }
    ],
    boostPads: [
      { at: 84, offset: 0.45, width: 0.34 },
      { at: 176, offset: -0.4, width: 0.34 },
      { at: 256, offset: 0, width: 0.38 }
    ],
    coinArcs: [
      { at: 42, offset: 0.5, count: 6 },
      { at: 118, offset: -0.5, count: 6 },
      { at: 204, offset: 0.4, count: 7 },
      { at: 270, offset: -0.45, count: 6 }
    ],
    crateRows: [
      { at: 66, offsets: [-0.55, 0, 0.55] },
      { at: 152, offsets: [-0.55, 0, 0.55] },
      { at: 234, offsets: [-0.55, 0, 0.55] }
    ]
  },
  {
    id: "frostbiteCitadel",
    name: "Frostbite Citadel",
    subtitle: "Benteng salju di bawah aurora",
    difficulty: 3,
    accent: "#37c8e8",
    skyKey: "frost",
    tileKey: "frost",
    weather: "snow",
    skyTint: "#16264d",
    groundFallback: "#dfeefc",
    fogColor: "rgba(150, 200, 255, 0.45)",
    colors: {
      light: { grass: "#eaf4ff", road: "#3d4a63", rumble: "#37c8e8", lane: "#bfefff" },
      dark: { grass: "#d9e9fa", road: "#35425a", rumble: "#f4fbff", lane: null }
    },
    layout: [
      [26, 0, 0], [28, -1.6, 180], [24, 2.1, 100], [26, -2.4, -280],
      [22, 1.1, 220], [28, -1.9, -120], [24, 2.7, 60], [26, 0, -260],
      [24, -2.2, 140], [28, 1.5, -40], [22, -0.9, 0], [26, 0, 0]
    ],
    props: [
      { key: "snow-pine", every: 5, offset: 1.85, scale: 1.15 },
      { key: "snow-pine", every: 11, offset: 2.95, scale: 1.65 }
    ],
    boostPads: [
      { at: 92, offset: -0.45, width: 0.34 },
      { at: 188, offset: 0.4, width: 0.34 },
      { at: 268, offset: 0, width: 0.38 }
    ],
    coinArcs: [
      { at: 40, offset: -0.5, count: 6 },
      { at: 122, offset: 0.5, count: 6 },
      { at: 210, offset: -0.4, count: 7 },
      { at: 282, offset: 0.45, count: 6 }
    ],
    crateRows: [
      { at: 68, offsets: [-0.55, 0, 0.55] },
      { at: 158, offsets: [-0.55, 0, 0.55] },
      { at: 240, offsets: [-0.55, 0, 0.55] }
    ]
  }
];

/* RNG kecil ber-seed dari id trek: dekorasi sama di setiap muat,
   jadi screenshot & balapan bisa diulang persis. */
function trackRng(seedText) {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return function next() {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519);
    seed ^= seed >>> 13;
    return ((seed >>> 0) % 10000) / 10000;
  };
}

function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

/* Amplop trapesium: curve masuk/keluar perlahan di ujung ruas,
   penuh di tengah — tikungan terasa dibelokkan, bukan disentak. */
function curveEnvelope(t) {
  const ramp = 0.25;
  if (t < ramp) return easeInOut(t / ramp);
  if (t > 1 - ramp) return easeInOut((1 - t) / ramp);
  return 1;
}

window.TTK.buildTrack = function buildTrack(trackId) {
  const def = window.TTK.TRACK_DEFS.find((t) => t.id === trackId)
    || window.TTK.TRACK_DEFS[0];
  const cfg = window.TTK.ROAD_CONFIG;
  const segLen = cfg.segmentLength;
  const rand = trackRng(def.id);

  /* Ketinggian di setiap titik batas segmen. */
  const heights = [0];
  const curves = [];
  let y = 0;
  for (const [len, curve, rise] of def.layout) {
    for (let i = 0; i < len; i++) {
      curves.push(curve * curveEnvelope((i + 0.5) / len));
      heights.push(y + rise * easeInOut((i + 1) / len));
    }
    y += rise;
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

  /* Properti pinggir jalan: dua baris kedalaman, sisi bergantian,
     sesekali bolong supaya tidak terasa seperti pagar. */
  for (const rule of def.props) {
    let side = rand() < 0.5 ? -1 : 1;
    for (let i = 4; i < total; i += rule.every) {
      side = -side;
      if (i > 6 && i < 18) continue; // jangan tutupi gantry start
      if (rand() < 0.14) continue;
      segments[i].sprites.push({
        key: rule.key,
        offset: side * (rule.offset + rand() * 0.45),
        scale: rule.scale * (0.85 + rand() * 0.4)
      });
    }
  }

  /* Koin melengkung mengikuti garis balap. */
  for (const arc of def.coinArcs) {
    for (let n = 0; n < arc.count; n++) {
      const idx = (arc.at + n * 2) % total;
      segments[idx].pickups.push({
        type: "coin",
        offset: arc.offset + Math.sin((n / Math.max(1, arc.count - 1)) * Math.PI) * 0.22,
        respawnTimer: 0
      });
    }
  }

  /* Baris kotak hadiah melintang jalan. */
  for (const row of def.crateRows) {
    for (const offset of row.offsets) {
      segments[row.at % total].pickups.push({
        type: "crate",
        offset,
        respawnTimer: 0
      });
    }
  }

  /* Pad boost tiga segmen berturut-turut. */
  for (const pad of def.boostPads) {
    for (let n = 0; n < 3; n++) {
      segments[(pad.at + n) % total].boostPad = {
        offset: pad.offset,
        width: pad.width
      };
    }
  }

  return { def, segments, trackLength: total * segLen };
};
