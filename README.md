# Tiba-tiba Kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/masadawasesa-cloud/tiba-tiba-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/masadawasesa-cloud/tiba-tiba-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)


Game balap kart arcade pseudo-3D **100% offline** (HTML5 Canvas + Vanilla JS modular, nol dependency, nol CDN, aman CSP) dengan 4 pembalap unik, 3 lintasan berkontur, 7 item + upgrade *Juiced* 10 koin, dan event kejutan **`TIBA-TIBA!`** tiap pergantian lap.

## Screenshots

![Tiba-tiba Kart Cover](./screenshots/01-cover-canyon-final-lap-rival-item.jpg)

| Grid Gantry & Rivals | Frostbite Rival & Item Boxes | Cove Rival & Item |
|---|---|---|
| ![Grid and rivals](./screenshots/02-grid-gantry-rivals.jpg) | ![Frostbite item boxes](./screenshots/03-frost-rival-item-boxes.jpg) | ![Cove rival and item](./screenshots/04-cove-rival-item.jpg) |

## Fitur Utama
- **4 Pembalap + Pasif Unik:** Vex (*Nitro Liar*), Bram (*Bumper Besi*), Mina (*Ratu Tikungan*), Ziko (*Lompat Medan*).
- **3 Lintasan Pseudo-3D Parallax:** *Sunburst Cove*, *Cinder Canyon*, *Frostbite Citadel* lengkap dengan boost pad, peti misteri, koin emas, gapura start/finish `TIBA-TIBA KART`, dan efek cuaca dinamis.
- **Mekanika Arcade:** Start `3-2-1-GO!` + *Perfect Start*, hop & drift turbo 3 tingkat (Oranye -> Biru -> Ungu), 7 item + versi *Juiced* (10 koin), AI *rubber-banding*, event acak `TIBA-TIBA!` setiap lap, serta SFX prosedural Web Audio API.
- **Offline & CSP-Safe:** Tanpa `eval()`, tanpa `new Function()`, tanpa `fetch()` ke JSON lokal (`window.SPRITE_MANIFESTS.*`), total aset `game/` ~3,6 MB.

## Kontrol
- `W` / `ArrowUp`: Gas
- `S` / `ArrowDown`: Rem / Mundur
- `A`/`D` atau `ArrowLeft`/`ArrowRight`: Belok
- `Space` / `Shift`: Hop & Drift Turbo
- `E` / `Enter` / `F`: Pakai Item
- `P` / `Esc`: Pause
- `R`: Ulangi Balapan
- `M`: Mute Audio
- *Layar sentuh / mobile:* tombol sentuh otomatis tampil.

## Cara Menjalankan
### Lokal
Buka langsung `game/index.html` di browser modern, atau jalankan server statis lokal:
```bash
python3 -m http.server 4173 --directory game
```
Lalu buka `http://localhost:4173`.

### GitHub Pages
Aktifkan **Settings -> Pages -> Deploy from branch (`main`)** lalu arahkan pengunjung ke `/game/`.

## Struktur Folder
```text
.
├── game/
│   ├── index.html
│   ├── styles.css
│   ├── assets/          # Atlases, *.manifest.js, logo, props, skies, tiles
│   └── src/             # config, audio, physics, ai, fx, render, main.js
├── screenshots/         # 4 screenshot finalis (1280x720 JPEG, < 256 KiB)
├── LICENSE
└── README.md
```
