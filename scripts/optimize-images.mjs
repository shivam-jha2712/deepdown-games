import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const artifactDir = "C:\\Users\\user\\.gemini\\antigravity\\brain\\a0e01ae4-b5ff-4b72-8ed8-f217fdcbe6e3";
const outDir = join(process.cwd(), "public", "images");
mkdirSync(outDir, { recursive: true });

const mapping = [
  { src: "hero_instrument_1798651528730.jpg", dest: "hero-instrument.webp", width: 1600 },
  { src: "game_deep_cut_1798651530553.jpg", dest: "game-deep-cut.webp", width: 1200 },
  { src: "caliper_and_dividers_studio_macro_1798651598826.jpg", dest: "game-true-scale.webp", width: 1200 },
  { src: "game_rival_duel_1798651529140.jpg", dest: "game-rival-duel.webp", width: 1200 },
];

for (const item of mapping) {
  const inputPath = join(artifactDir, item.src);
  const outputPath = join(outDir, item.dest);
  const info = await sharp(inputPath)
    .resize({ width: item.width, withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toFile(outputPath);
  console.log(`${item.dest}: ${info.width}x${info.height} (${Math.round(info.size / 1024)} KB)`);
}
