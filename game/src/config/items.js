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
    desc: "Semburan boost lurus. Juiced: tier tertinggi, lebih lama."
  },
  rocket: {
    id: "rocket",
    name: "Roket Cabai",
    juicedName: "Roket Pencari",
    icon: "🌶️",
    color: "#ff5544",
    desc: "Roket lurus ke depan. Juiced: mengunci pembalap di depan."
  },
  bomb: {
    id: "bomb",
    name: "Bom Nanas",
    juicedName: "Mega Nanas",
    icon: "🍍",
    color: "#ff9900",
    desc: "Ledakan besar di depan kart. Juiced: radius jauh lebih lebar."
  },
  slick: {
    id: "slick",
    name: "Minyak Pisang",
    juicedName: "Banjir Minyak",
    icon: "🍌",
    color: "#f5c41a",
    desc: "Jebakan licin di belakang. Juiced: tiga genangan sekaligus."
  },
  shield: {
    id: "shield",
    name: "Perisai Gelembung",
    juicedName: "Kubah Baja",
    icon: "🛡️",
    color: "#33d6ff",
    desc: "Menangkis satu hantaman. Juiced: bertahan jauh lebih lama."
  },
  warp: {
    id: "warp",
    name: "Bintang Warp",
    juicedName: "Kombo Warp",
    icon: "⭐",
    color: "#ff66ee",
    desc: "Kebal dan ngebut, tabrak saja. Juiced: durasi ekstra panjang."
  },
  zap: {
    id: "zap",
    name: "Petir Tiba-tiba",
    juicedName: "Badai Petir",
    icon: "⚡",
    color: "#ffe135",
    desc: "Menyambar semua lawan. Juiced: mereka ikut melambat."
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
