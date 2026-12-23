/* Tiba-tiba Kart — Roster pembalap & statistik dasar.
   Setiap pembalap punya satu pasif yang benar-benar terasa di trek:
   Vex boost-nya awet, Bram kebal satu hantaman per lap, Mina santai
   di luar aspal, Ziko ngecas drift paling cepat. */
window.TTK = window.TTK || {};

window.TTK.RACERS = [
  {
    id: "vex",
    name: "Vex",
    title: "Si Kilat Pantai",
    accent: "#19c8e8",
    accentSoft: "rgba(25, 200, 232, 0.35)",
    kartColor: "#0e7fa8",
    passiveName: "Turbo Panjang",
    passiveDesc: "Semua boost bertahan 20% lebih lama. Sekali ngebut, susah dikejar.",
    bars: { speed: 5, accel: 3, drift: 3, handling: 3 },
    stats: {
      maxSpeed: 203,
      accel: 67,
      handling: 0.94,
      driftCharge: 1.0,
      boostBonus: 1.2,
      offroadResist: 0.55,
      shieldChargesPerLap: 0,
      weight: 0.9
    }
  },
  {
    id: "bram",
    name: "Bram",
    title: "Banteng Ngarai",
    accent: "#ff7a29",
    accentSoft: "rgba(255, 122, 41, 0.35)",
    kartColor: "#b34a12",
    passiveName: "Bumper Besi",
    passiveDesc: "Menelan satu hantaman tiap lap tanpa melintir, dan menang adu senggol.",
    bars: { speed: 3, accel: 2, drift: 2, handling: 3 },
    stats: {
      maxSpeed: 187,
      accel: 59,
      handling: 0.9,
      driftCharge: 0.85,
      boostBonus: 1.0,
      offroadResist: 0.8,
      shieldChargesPerLap: 1,
      weight: 1.35
    }
  },
  {
    id: "mina",
    name: "Mina",
    title: "Ratu Tikungan",
    accent: "#ff4f9a",
    accentSoft: "rgba(255, 79, 154, 0.35)",
    kartColor: "#c22a72",
    passiveName: "Ban Segala Medan",
    passiveDesc: "Rumput, pasir, dan salju nyaris tidak memperlambatnya. Potong saja!",
    bars: { speed: 4, accel: 4, drift: 4, handling: 5 },
    stats: {
      maxSpeed: 193,
      accel: 75,
      handling: 1.1,
      driftCharge: 1.05,
      boostBonus: 1.05,
      offroadResist: 0.93,
      shieldChargesPerLap: 0,
      weight: 1.0
    }
  },
  {
    id: "ziko",
    name: "Ziko",
    title: "Penari Salju",
    accent: "#9b5cff",
    accentSoft: "rgba(155, 92, 255, 0.35)",
    kartColor: "#6a34c9",
    passiveName: "Lompat Kilat",
    passiveDesc: "Hop drift pulih dua kali lebih cepat dan charge drift-nya ngebut.",
    bars: { speed: 4, accel: 4, drift: 5, handling: 4 },
    stats: {
      maxSpeed: 195,
      accel: 71,
      handling: 1.03,
      driftCharge: 1.38,
      boostBonus: 1.12,
      offroadResist: 0.63,
      shieldChargesPerLap: 0,
      weight: 0.95
    }
  }
];

/* Cari pembalap dari id; id asing jatuh ke pembalap pertama. */
window.TTK.getRacerById = function getRacerById(id) {
  return window.TTK.RACERS.find((r) => r.id === id) || window.TTK.RACERS[0];
};
