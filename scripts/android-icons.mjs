// Rasterize app/icon.svg into the Android launcher icons (legacy square and
// round icons, plus the adaptive-icon foreground with its safe-zone inset)
// and the splash screens. Run after `npx cap add android`:
//   node scripts/android-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const res = path.join(root, "android", "app", "src", "main", "res");
const svg = await readFile(path.join(root, "app", "icon.svg"));
const BG = "#0e0e14";

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const render = (size) => sharp(svg, { density: 384 }).resize(size, size);

for (const [d, k] of Object.entries(DENSITIES)) {
  const dir = path.join(res, `mipmap-${d}`);
  const legacy = Math.round(48 * k);
  await render(legacy).png().toFile(path.join(dir, "ic_launcher.png"));
  // Round icon: the square art masked to a circle.
  const mask = Buffer.from(
    `<svg width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}"/></svg>`,
  );
  await render(legacy)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toFile(path.join(dir, "ic_launcher_round.png"));
  // Adaptive foreground: 108dp canvas, art inside the 72dp safe zone.
  const canvas = Math.round(108 * k);
  const art = Math.round(72 * k);
  const inset = Math.round((canvas - art) / 2);
  await sharp({
    create: { width: canvas, height: canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: await render(art).png().toBuffer(), left: inset, top: inset }])
    .png()
    .toFile(path.join(dir, "ic_launcher_foreground.png"));
}

// Adaptive background colour matches the icon's own backdrop.
const bgXml = path.join(res, "values", "ic_launcher_background.xml");
await writeFile(
  bgXml,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`,
);

// Splash screens: the star centred on the dark backdrop.
const splashes = [
  ["drawable", 480, 320],
  ...Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).flatMap(([d, k]) => [
    [`drawable-port-${d}`, Math.round(320 * k), Math.round(480 * k)],
    [`drawable-land-${d}`, Math.round(480 * k), Math.round(320 * k)],
  ]),
];
for (const [dir, w, h] of splashes) {
  const art = Math.round(Math.min(w, h) * 0.4);
  await sharp({ create: { width: w, height: h, channels: 4, background: BG } })
    .composite([{ input: await render(art).png().toBuffer(), gravity: "center" }])
    .png()
    .toFile(path.join(res, dir, "splash.png"));
}
console.log("Android icons and splash screens written.");
