/* Tiba-tiba Kart — 3 procedural pseudo-3D tracks with rich roadside decor & true minimap geometry */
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
 * Integrates segment curvature into a smooth closed 2D minimap polyline
 * so the HUD minimap reflects the actual twists and corners of each track.
 */
function buildMinimapPoints(segments) {
  const n = segments.length;
  const raw = [];
  let x = 0, y = 0, angle = -Math.PI / 2;
  const turnFactor = 0.0115;

  // Forward integration
  for (let i = 0; i < n; i++) {
    raw.push({ x, y });
    angle += (segments[i].curve || 0) * turnFactor;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }

  // Smooth loop closure drift so start and finish meet cleanly
  const errX = x - raw[0].x;
  const errY = y - raw[0].y;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const closed = raw.map((pt, i) => {
    const t = i / n;
    const cx = pt.x - errX * t;
    const cy = pt.y - errY * t;
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
    return { x: cx, y: cy };
  });

  // Normalize cleanly into [-1, 1] preserving aspect ratio
  const spanX = Math.max(1e-3, maxX - minX);
  const spanY = Math.max(1e-3, maxY - minY);
  const span = Math.max(spanX, spanY);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  return closed.map((pt) => ({
    x: ((pt.x - midX) / (span / 2)),
    y: ((pt.y - midY) / (span / 2))
  }));
}

/**
 * Generates road segments with smooth curves, hills, boost pads,
 * bounty crates, coins, primary HD props, and lively biome decor.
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
      decor: [],
      pickups: [],
      boostPad: null,
      cars: [],
      skids: []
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

  for (let i = 0; i < theme.layout.length; i++) {
    const step = theme.layout[i];
    addRoad(step[0], step[1], step[2], step[3], step[4]);
  }
  const closeCount = 30;
  const startY = lastY;
  for (let n = 0; n < closeCount; n++) {
    addSegment(0, easeInOut(startY, 0, (n + 1) / closeCount));
  }

  // Rich roadside props + secondary arcade decor (barrels, tire stacks, bushes, flags, lamps, chevrons!)
  const propKeys = theme.props;
  const decorPool = theme.decorTypes;
  for (let n = 4; n < segments.length - 4; n++) {
    const seg = segments[n];
    // Primary HD foliage/rock sprites
    if (n % 5 === 0) {
      const pLeft = propKeys[(n * 7) % propKeys.length];
      seg.sprites.push({ key: pLeft, offset: -1.85 - ((n * 13) % 7) * 0.19, scale: 0.96 + ((n * 3) % 4) * 0.09 });
    }
    if (n % 6 === 2) {
      const pRight = propKeys[(n * 11 + 1) % propKeys.length];
      seg.sprites.push({ key: pRight, offset: 1.85 + ((n * 17) % 7) * 0.19, scale: 0.96 + ((n * 5) % 4) * 0.09 });
    }
    // Distant scenic tree/rock line for deep horizon richness
    if (n % 14 === 0) {
      seg.sprites.push({ key: propKeys[0], offset: -3.55 - ((n * 19) % 5) * 0.28, scale: 1.26 });
      seg.sprites.push({ key: propKeys[0], offset: 3.45 + ((n * 23) % 5) * 0.28, scale: 1.24 });
    }

    // Lively low/mid-height arcade trackside props right outside the curb!
    if (n % 4 === 1) {
      const kind = decorPool[(n * 5) % decorPool.length];
      seg.decor.push({ kind, offset: -1.36 - (n % 3) * 0.14, side: -1 });
    }
    if (n % 4 === 3) {
      const kind = decorPool[(n * 7 + 1) % decorPool.length];
      seg.decor.push({ kind, offset: 1.36 + (n % 3) * 0.14, side: 1 });
    }
    // Scattered background vegetation tufts / rocks
    if (n % 3 === 0) {
      seg.decor.push({ kind: theme.groundTuft, offset: -2.45 - ((n * 3) % 5) * 0.22, side: -1 });
      seg.decor.push({ kind: theme.groundTuft, offset: 2.45 + ((n * 5) % 5) * 0.22, side: 1 });
    }
    // Sharp-curve chevron warning boards!
    if (Math.abs(seg.curve) >= 2.0 && n % 6 === 0) {
      if (seg.curve > 0) {
        seg.decor.push({ kind: "chevronRight", offset: -1.28, side: -1 });
      } else {
        seg.decor.push({ kind: "chevronLeft", offset: 1.28, side: 1 });
      }
    }
  }

  // Place Bounty Crates across full road rows
  const totalSegs = segments.length;
  for (let i = 0; i < theme.crateRows.length; i++) {
    const rowIdx = Math.floor(theme.crateRows[i] * totalSegs);
    const lanes = [-0.52, 0, 0.52];
    for (let l = 0; l < lanes.length; l++) {
      if (segments[rowIdx]) {
        segments[rowIdx].pickups.push({ type: "crate", offset: lanes[l], respawnTimer: 0 });
      }
    }
  }

  // Place glowing gold Coin arcs
  for (let i = 0; i < theme.coinArcs.length; i++) {
    const [frac, lane, count] = theme.coinArcs[i];
    const startIdx = Math.floor(frac * totalSegs);
    for (let c = 0; c < count; c++) {
      const s = segments[(startIdx + c * 3) % totalSegs];
      s.pickups.push({ type: "coin", offset: lane, respawnTimer: 0 });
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
    decorTypes: ["tireStack", "barrel", "umbrella", "flag"],
    groundTuft: "bush",
    fogColor: "rgba(255, 224, 178, 0.36)",
    skyTint: "#6dcbf5",
    groundFallback: "#f0d394",
    bgmTempo: 138,
    bgmRoot: 261.63, // C4 bright tropical
    colors: {
      light: { road: "#5f6875", grass: "#2db37a", rumble: "#ff5c4d", lane: "#fff6d8", fleck: "#229664" },
      dark:  { road: "#525b67", grass: "#239d69", rumble: "#fff8eb", lane: null,      fleck: "#1b8054" }
    },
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
    decorTypes: ["barrel", "tireStack", "fence", "flag"],
    groundTuft: "desertRock",
    fogColor: "rgba(255, 150, 92, 0.34)",
    skyTint: "#d96c45",
    groundFallback: "#b85535",
    bgmTempo: 146,
    bgmRoot: 220.0, // A3 punchy canyon rock
    colors: {
      light: { road: "#5a4b49", grass: "#c9663c", rumble: "#ffb703", lane: "#ffe4b5", fleck: "#a84f2b" },
      dark:  { road: "#4b3e3c", grass: "#b35430", rumble: "#3b231d", lane: null,      fleck: "#944020" }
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
    decorTypes: ["iceCrystal", "lampPost", "tireStack", "flag"],
    groundTuft: "snowMound",
    fogColor: "rgba(130, 224, 255, 0.30)",
    skyTint: "#1c4069",
    groundFallback: "#c9e6f5",
    bgmTempo: 152,
    bgmRoot: 293.66, // D4 crisp arctic synth
    colors: {
      light: { road: "#455a75", grass: "#c7e4f2", rumble: "#3ce5ff", lane: "#e8fbff", fleck: "#a8d2e8" },
      dark:  { road: "#394a63", grass: "#aecfe3", rumble: "#ffffff", lane: null,      fleck: "#90bed8" }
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
  const minimapPoints = buildMinimapPoints(segments);
  return {
    def: def,
    segments: segments,
    minimapPoints: minimapPoints,
    trackLength: segments.length * window.TTK.ROAD_CONFIG.segmentLength
  };
};
