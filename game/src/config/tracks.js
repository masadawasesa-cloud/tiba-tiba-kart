/* Tiba-tiba Kart — 3 procedural pseudo-3D tracks built from segment specs */
window.TTK = window.TTK || {};

window.TTK.ROAD_CONFIG = {
  segmentLength: 200,
  roadWidth: 2100,
  rumbleLength: 3,
  lanes: 3,
  drawDistance: 240,
  fieldOfView: 100,
  cameraHeight: 1100,
  laps: 3
};

/**
 * Generates an array of road segments with smooth curves, hills,
 * boost pads, bounty crates, gold coins, and roadside props.
 */
function buildTrackSegments(theme) {
  const cfg = window.TTK.ROAD_CONFIG;
  const segLen = cfg.segmentLength;
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      p1: { world: { y: lastY, z: n * segLen }, camera: {}, screen: {} },
      p2: { world: { y: y, z: (n + 1) * segLen }, camera: {}, screen: {} },
      curve: curve,
      color: Math.floor(n / cfg.rumbleLength) % 2 ? theme.colors.dark : theme.colors.light,
      sprites: [],
      pickups: [],
      boostPad: null,
      cars: []
    });
    lastY = y;
  }

  function easeIn(a, b, p) { return a + (b - a) * Math.pow(p, 2); }
  function easeInOut(a, b, p) { return a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5); }

  function addRoad(enter, hold, leave, curve, y) {
    const startY = lastY;
    const endY = startY + y * segLen;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
  }

  // Build unique layout per track
  for (let i = 0; i < theme.layout.length; i++) {
    const step = theme.layout[i];
    addRoad(step[0], step[1], step[2], step[3], step[4]);
  }
  // Smoothly return elevation to 0 for seamless lap wrap
  const closeCount = 30;
  const startY = lastY;
  for (let n = 0; n < closeCount; n++) {
    addSegment(0, easeInOut(startY, 0, (n + 1) / closeCount));
  }

  // Decorate roadside props (spaced nicely outside curb so wide drifts never occlude camera)
  const propKeys = theme.props;
  for (let n = 4; n < segments.length - 4; n++) {
    const seg = segments[n];
    if (n % 5 === 0) {
      const pLeft = propKeys[(n * 7) % propKeys.length];
      seg.sprites.push({ key: pLeft, offset: -1.78 - ((n * 13) % 7) * 0.18, scale: 0.96 + ((n * 3) % 4) * 0.09 });
    }
    if (n % 6 === 2) {
      const pRight = propKeys[(n * 11 + 1) % propKeys.length];
      seg.sprites.push({ key: pRight, offset: 1.78 + ((n * 17) % 7) * 0.18, scale: 0.96 + ((n * 5) % 4) * 0.09 });
    }
    // Occasional distant scenic props
    if (n % 17 === 0) {
      seg.sprites.push({ key: propKeys[0], offset: -3.4 - ((n * 19) % 5) * 0.25, scale: 1.24 });
      seg.sprites.push({ key: propKeys[0], offset: 3.3 + ((n * 23) % 5) * 0.25, scale: 1.22 });
    }
  }

  // Place Bounty Crates across full road rows
  const totalSegs = segments.length;
  for (let i = 0; i < theme.crateRows.length; i++) {
    const rowIdx = Math.floor(theme.crateRows[i] * totalSegs);
    const lanes = [-0.52, 0, 0.52];
    for (let l = 0; l < lanes.length; l++) {
      if (segments[rowIdx]) {
        segments[rowIdx].pickups.push({
          type: "crate",
          offset: lanes[l],
          respawnTimer: 0
        });
      }
    }
  }

  // Place glowing gold Coin arcs
  for (let i = 0; i < theme.coinArcs.length; i++) {
    const [frac, lane, count] = theme.coinArcs[i];
    const startIdx = Math.floor(frac * totalSegs);
    for (let c = 0; c < count; c++) {
      const s = segments[(startIdx + c * 3) % totalSegs];
      s.pickups.push({
        type: "coin",
        offset: lane,
        respawnTimer: 0
      });
    }
  }

  // Place animated Turbo Boost Pads
  for (let i = 0; i < theme.boostPads.length; i++) {
    const [frac, lane] = theme.boostPads[i];
    const idx = Math.floor(frac * totalSegs);
    for (let k = 0; k < 3; k++) {
      const s = segments[(idx + k) % totalSegs];
      s.boostPad = { offset: lane, width: 0.34 };
    }
  }

  return segments;
}

window.TTK.TRACK_DEFS = [
  {
    id: "sunburstCove",
    name: "Sunburst Cove",
    subtitle: "Pantai Tropis Cepat",
    difficulty: 1,
    skyKey: "cove",
    tileKey: "cove",
    weather: "sparkle",
    accent: "#28b8ff",
    props: ["palm-tree"],
    fogColor: "rgba(255, 224, 178, 0.36)",
    skyTint: "#6dcbf5",
    groundFallback: "#f0d394",
    colors: {
      light: { road: "#5f6875", grass: "#2db37a", rumble: "#ff5c4d", lane: "#fff6d8" },
      dark:  { road: "#525b67", grass: "#239d69", rumble: "#fff8eb", lane: null }
    },
    // [enter, hold, leave, curve, height]
    layout: [
      [18, 22, 18, 0, 0],
      [20, 30, 20, 2.2, 8],
      [15, 18, 15, 0, -6],
      [22, 32, 22, -2.5, 4],
      [16, 20, 16, 1.4, -6],
      [20, 34, 20, 3.0, 12],
      [16, 22, 16, -2.2, -10],
      [18, 28, 18, -3.1, -4],
      [14, 20, 14, 1.8, 6]
    ],
    crateRows: [0.11, 0.34, 0.59, 0.83],
    coinArcs: [
      [0.05, 0.0, 4], [0.22, 0.35, 5], [0.45, -0.35, 4], [0.68, 0.0, 5], [0.89, -0.25, 4]
    ],
    boostPads: [
      [0.16, 0.0], [0.42, 0.32], [0.64, -0.32], [0.91, 0.0]
    ]
  },
  {
    id: "cinderCanyon",
    name: "Cinder Canyon",
    subtitle: "Ngarai Senja Berliku",
    difficulty: 2,
    skyKey: "canyon",
    tileKey: "canyon",
    weather: "embers",
    accent: "#ff7e29",
    props: ["cactus-rock"],
    fogColor: "rgba(255, 150, 92, 0.34)",
    skyTint: "#d96c45",
    groundFallback: "#b85535",
    colors: {
      light: { road: "#5a4b49", grass: "#c9663c", rumble: "#ffb703", lane: "#ffe4b5" },
      dark:  { road: "#4b3e3c", grass: "#b35430", rumble: "#3b231d", lane: null }
    },
    layout: [
      [16, 18, 16, 0, 0],
      [18, 30, 18, -3.6, 14],
      [14, 16, 14, 3.8, -10],
      [20, 34, 20, 2.8, 18],
      [16, 20, 16, -4.2, -16],
      [18, 28, 18, 0, 12],
      [18, 32, 18, -3.5, -14],
      [16, 24, 16, 4.0, 6],
      [14, 18, 14, -2.0, -4]
    ],
    crateRows: [0.09, 0.29, 0.51, 0.72, 0.88],
    coinArcs: [
      [0.04, -0.3, 4], [0.19, 0.4, 5], [0.39, -0.4, 5], [0.58, 0.25, 4], [0.79, 0.0, 5]
    ],
    boostPads: [
      [0.14, -0.25], [0.35, 0.3], [0.55, 0.0], [0.76, -0.3], [0.92, 0.22]
    ]
  },
  {
    id: "frostbiteCitadel",
    name: "Frostbite Citadel",
    subtitle: "Benteng Es Aurora",
    difficulty: 3,
    skyKey: "frost",
    tileKey: "frost",
    weather: "snow",
    accent: "#4ce8ff",
    props: ["snow-pine"],
    fogColor: "rgba(130, 224, 255, 0.30)",
    skyTint: "#1c4069",
    groundFallback: "#c9e6f5",
    colors: {
      light: { road: "#455a75", grass: "#c7e4f2", rumble: "#3ce5ff", lane: "#e8fbff" },
      dark:  { road: "#394a63", grass: "#aecfe3", rumble: "#ffffff", lane: null }
    },
    layout: [
      [14, 16, 14, 0, 0],
      [18, 28, 18, 4.1, 16],
      [16, 24, 16, -4.4, -14],
      [14, 18, 14, 3.6, 10],
      [20, 34, 20, -4.6, -18],
      [14, 20, 14, 0, 16],
      [18, 30, 18, 4.2, -12],
      [16, 26, 16, -3.8, 10],
      [18, 22, 18, 2.5, -10]
    ],
    crateRows: [0.10, 0.27, 0.47, 0.67, 0.85],
    coinArcs: [
      [0.05, 0.35, 4], [0.21, -0.38, 5], [0.41, 0.35, 4], [0.61, 0.0, 5], [0.80, -0.3, 4]
    ],
    boostPads: [
      [0.13, 0.0], [0.31, -0.3], [0.50, 0.3], [0.69, 0.0], [0.89, 0.25]
    ]
  }
];

window.TTK.buildTrack = function buildTrack(trackId) {
  const def = window.TTK.TRACK_DEFS.find((t) => t.id === trackId) || window.TTK.TRACK_DEFS[0];
  const segments = buildTrackSegments(def);
  return {
    def: def,
    segments: segments,
    trackLength: segments.length * window.TTK.ROAD_CONFIG.segmentLength
  };
};
