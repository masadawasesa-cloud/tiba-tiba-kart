/* Tiba-tiba Kart — 7 power-up items + Juiced 10-coin upgrades (custom canvas icons, zero OS emoji) */
window.TTK = window.TTK || {};

window.TTK.ITEMS = {
  turbo: {
    id: "turbo",
    name: "Turbo Botol",
    juicedName: "Nitro Dewa",
    color: "#ff6b1a",
    accent: "#4ce8ff",
    desc: "Semburan kecepatan instan & api knalpot ganda!"
  },
  rocket: {
    id: "rocket",
    name: "Roket Cabai",
    juicedName: "Roket Pencari",
    color: "#ff3344",
    accent: "#ffe14d",
    desc: "Tembak roket cabai lurus (Juiced: kejar lawan!)."
  },
  slick: {
    id: "slick",
    name: "Minyak Pisang",
    juicedName: "Banjir Minyak",
    color: "#f5c41a",
    accent: "#2d1e12",
    desc: "Tinggalkan jebakan minyak + kulit pisang licin."
  },
  shield: {
    id: "shield",
    name: "Perisai Gelembung",
    juicedName: "Kubah Baja",
    color: "#33d6ff",
    accent: "#ffffff",
    desc: "Kubah gelembung tangkis serangan (Juiced: lebih lama!)."
  },
  bomb: {
    id: "bomb",
    name: "Bom Nanas",
    juicedName: "Mega Nanas",
    color: "#ff9900",
    accent: "#3cc448",
    desc: "Ledakan gelombang kejut area di depan kart!"
  },
  zap: {
    id: "zap",
    name: "Petir Tiba-tiba",
    juicedName: "Badai Petir",
    color: "#ffe135",
    accent: "#7df9ff",
    desc: "Sambaran petir langit ke seluruh rival di lintasan!"
  },
  warp: {
    id: "warp",
    name: "Bintang Warp",
    juicedName: "Kombo Warp",
    color: "#ff55dd",
    accent: "#78fff1",
    desc: "Kebal pelangi, bayangan cepat & menerobos lawan!"
  }
};

/** Weighted item pool based on current race rank (1 = leader, 4 = last). */
window.TTK.pickRandomItem = function pickRandomItem(rank) {
  const pools = {
    1: [
      ["slick", 34], ["shield", 28], ["bomb", 18], ["turbo", 16], ["rocket", 4]
    ],
    2: [
      ["turbo", 26], ["rocket", 26], ["slick", 18], ["shield", 16], ["bomb", 14]
    ],
    3: [
      ["turbo", 26], ["rocket", 24], ["bomb", 16], ["warp", 14], ["shield", 10], ["zap", 10]
    ],
    4: [
      ["warp", 28], ["turbo", 22], ["zap", 22], ["rocket", 18], ["bomb", 10]
    ]
  };
  const list = pools[Math.max(1, Math.min(4, rank))];
  let total = 0;
  for (let i = 0; i < list.length; i++) total += list[i][1];
  let roll = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    roll -= list[i][1];
    if (roll <= 0) return list[i][0];
  }
  return list[0][0];
};
