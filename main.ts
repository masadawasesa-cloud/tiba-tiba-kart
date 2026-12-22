// Tiba-tiba Kart — hand-in program.
//
// A pseudo-3D arcade kart racer: 4 animal racers with unique passives
// (Vex the turbo fox, Bram the steel bear, Mina the drift cat, Ziko the
// swamp frog), 3 tracks (Sunburst Cove, Cinder Canyon, Frostbite
// Citadel), 3 laps each, hop + 3-tier drift mini-turbo, 7 items that
// upgrade to "Juiced" forms at 10 coins, rubber-banded rival AI, and
// sudden mid-race events. The game itself is static HTML/CSS/JS under
// game/ (17 source files, no build step, no network); kart atlases,
// props, skies, tiles and the logo under game/assets/ are the maker's
// supplied artwork, shipped exactly as delivered in the source repo.
// Sound is synthesized with WebAudio; no audio files.
//
// This program hands the game in: it copies game/ and screenshots/ from
// beside this file to the output directory and writes dossier.json, the
// summary the judge reads, with the kit's vendored library. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });

// The scorer's caps: at most four screenshots of 256 KiB each, a bounded
// game tree, and a dossier text budget the outline must fit inside.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
console.log("Tiba-tiba Kart dossier written to", out);
