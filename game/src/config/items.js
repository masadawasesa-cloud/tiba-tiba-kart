/* Tiba-tiba Kart — 7 power-up items + Juiced 10-coin upgrades */
window.TTK = window.TTK || {};

window.TTK.ITEMS = {
  turbo: {
    id: "turbo",
    name: "Turbo Botol",
    juicedName: "Nitro Dewa",
    icon: "🚀",
    color: "#ff6b1a",
    desc: "Semburan kecepatan instan!"
  },
  rocket: {
    id: "rocket",
    name: "Roket Cabai",
    juicedName: "Roket Pencari",
    icon: "🌶️",
    color: "#ff3344",
    desc: "Tembak lurus (Juiced: kejar lawan!)."
  },
  slick: {
    id: "slick",
    name: "Minyak Pisang",
    juicedName: "Banjir Minyak",
    icon: "🍌",
    color: "#f5c41a",
    desc: "Tinggalkan jebakan licin di belakang."
  },
  shield: {
    id: "shield",
    name: "Perisai Gelembung",
    juicedName: "Kubah Baja",
    icon: "🛡️",
    color: "#33d6ff",
    desc: "Tangkis serangan (Juiced: bisa tabrak!)."
  },
  bomb: {
    id: "bomb",
    name: "Bom Nanas",
    juicedName: "Mega Nanas",
    icon: "💣",
    color: "#ff9900",
    desc: "Ledakan area di depan kart!"
  },
  zap: {
    id: "zap",
    name: "Petir Tiba-tiba",
    juicedName: "Badai Petir",
    icon: "⚡",
    color: "#ffe135",
    desc: "Sengat semua rival di lintasan!"
  },
  warp: {
    id: "warp",
    name: "Bintang Warp",
    juicedName: "Kombo Warp",
    icon: "⭐",
    color: "#ff55dd",
    desc: "Kebal & melaju cepat menerobos!"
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
      ["turbo", 28], ["rocket", 24], ["bomb", 16], ["warp", 14], ["shield", 10], ["zap", 8]
    ],
    4: [
      ["warp", 28], ["turbo", 24], ["zap", 20], ["rocket", 18], ["bomb", 10]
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
