/* Tiba-tiba Kart — Racer roster, stats & unique passive abilities */
window.TTK = window.TTK || {};

window.TTK.RACERS = [
  {
    id: "vex",
    name: "Vex",
    title: "Si Rubah Turbo",
    accent: "#ff7a18",
    accentSoft: "#ffd39b",
    kartColor: "#e8631a",
    passiveName: "Nitro Liar",
    passiveDesc: "Durasi turbo & boost drift +25% lebih lama.",
    stats: {
      maxSpeed: 295,     // units/s equivalent (~158 km/h displayed)
      accel: 215,
      handling: 1.05,
      driftCharge: 1.05,
      weight: 1.0,
      boostBonus: 1.25,
      offroadResist: 0.72,
      shieldChargesPerLap: 0
    },
    bars: { speed: 4, accel: 4, handling: 4, drift: 4 }
  },
  {
    id: "bram",
    name: "Bram",
    title: "Beruang Baja",
    accent: "#6c8ab5",
    accentSoft: "#c9daf2",
    kartColor: "#5c6f82",
    passiveName: "Bumper Besi",
    passiveDesc: "Menang tabrakan tanpa pelan & kebal 1 jebakan/lap.",
    stats: {
      maxSpeed: 312,
      accel: 185,
      handling: 0.90,
      driftCharge: 0.95,
      weight: 1.45,
      boostBonus: 1.0,
      offroadResist: 0.80,
      shieldChargesPerLap: 1
    },
    bars: { speed: 5, accel: 3, handling: 3, drift: 3 }
  },
  {
    id: "mina",
    name: "Mina",
    title: "Kucing Drift",
    accent: "#d645ff",
    accentSoft: "#8cf5ff",
    kartColor: "#8f32b8",
    passiveName: "Ratu Tikungan",
    passiveDesc: "Charge drift +35% lebih cepat & belok super tajam.",
    stats: {
      maxSpeed: 286,
      accel: 235,
      handling: 1.24,
      driftCharge: 1.35,
      weight: 0.88,
      boostBonus: 1.08,
      offroadResist: 0.74,
      shieldChargesPerLap: 0
    },
    bars: { speed: 3, accel: 5, handling: 5, drift: 5 }
  },
  {
    id: "ziko",
    name: "Ziko",
    title: "Kodok Rawa",
    accent: "#40c457",
    accentSoft: "#f7dc4b",
    kartColor: "#2e8b47",
    passiveName: "Lompat Medan",
    passiveDesc: "Nyaris tak melambat di off-road & cooldown hop cepat.",
    stats: {
      maxSpeed: 292,
      accel: 222,
      handling: 1.12,
      driftCharge: 1.10,
      weight: 0.95,
      boostBonus: 1.05,
      offroadResist: 0.96,
      shieldChargesPerLap: 0
    },
    bars: { speed: 4, accel: 4, handling: 5, drift: 4 }
  }
];

window.TTK.getRacerById = function getRacerById(id) {
  return window.TTK.RACERS.find((r) => r.id === id) || window.TTK.RACERS[0];
};
