/* Tiba-tiba Kart — Tujuh item kotak hadiah.
   Kumpulkan 10 koin dan item berikutnya jadi versi "juiced":
   lebih lama, lebih lebar, atau mengejar target sendiri. */
window.TTK = window.TTK || {};

window.TTK.ITEMS = {
  turbo: {
    id: "turbo",
    name: "Turbo Botol",
    juicedName: "Nitro Dewa",
    icon: "🚀",
    color: "#4ce8ff",
    desc: "Semburan kecepatan instan!"
  },
  rocket: {
    id: "rocket",
    name: "Roket Cabai",
    juicedName: "Roket Pencari",
    icon: "🌶️",
    color: "#ff5544",
    desc: "Tembak lurus (Juiced: kejar lawan!)."
  },
  bomb: {
    id: "bomb",
    name: "Bom Nanas",
    juicedName: "Mega Nanas",
    icon: "💣",
    color: "#ff9900",
    desc: "Ledakan area di depan kart!"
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
  warp: {
    id: "warp",
    name: "Bintang Warp",
    juicedName: "Kombo Warp",
    icon: "⭐",
    color: "#ff66ee",
    desc: "Kebal & melaju cepat menerobos!"
  },
  zap: {
    id: "zap",
    name: "Petir Tiba-tiba",
    juicedName: "Badai Petir",
    icon: "⚡",
    color: "#ffe135",
    desc: "Sengat semua rival di lintasan!"
  }
};

/* Undian item sadar posisi: pemimpin dapat alat bertahan, yang
   tertinggal dapat alat kejar. Bobot per peringkat 1..4. */
const ITEM_WEIGHTS = {
  1: { turbo: 3, rocket: 2, bomb: 2, slick: 5, shield: 5, warp: 0, zap: 0 },
  2: { turbo: 4, rocket: 4, bomb: 3, slick: 3, shield: 3, warp: 1, zap: 1 },
  3: { turbo: 4, rocket: 4, bomb: 3, slick: 2, shield: 2, warp: 3, zap: 2 },
  4: { turbo: 4, rocket: 3, bomb: 2, slick: 1, shield: 2, warp: 5, zap: 4 }
};

window.TTK.pickRandomItem = function pickRandomItem(rank) {
  const table = ITEM_WEIGHTS[Math.max(1, Math.min(4, rank || 2))];
  let total = 0;
  for (const id in table) total += table[id];

  let roll = Math.random() * total;
  for (const id in table) {
    roll -= table[id];
    if (roll < 0) return id;
  }
  return "turbo";
};
