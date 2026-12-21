// Generates the PWA icons in public/icons from the placeholder logo.
// Run again after the official HYS Africa logo arrives: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const brand = "#0b6e4f";
const accent = "#f2a81d";

// `inset` shrinks the artwork for maskable icons (Android crops to a circle).
const svg = (inset = 0, rounded = true) => {
  const s = 64 - inset * 2;
  const k = s / 64;
  const t = (v) => inset + v * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${rounded ? 14 : 0}" fill="${brand}"/>
  <circle cx="${t(32)}" cy="${t(38)}" r="${13 * k}" fill="${accent}"/>
  <rect x="${t(10)}" y="${t(38)}" width="${44 * k}" height="${4 * k}" rx="${2 * k}" fill="#fff"/>
  <rect x="${t(16)}" y="${t(46)}" width="${32 * k}" height="${4 * k}" rx="${2 * k}" fill="#fff" opacity=".75"/>
</svg>`;
};

mkdirSync("public/icons", { recursive: true });
const jobs = [
  ["public/icons/icon-192.png", 192, svg(0)],
  ["public/icons/icon-512.png", 512, svg(0)],
  ["public/icons/maskable-512.png", 512, svg(10, false)],
  ["public/icons/apple-touch-icon.png", 180, svg(0, false)],
  ["public/icons/favicon-32.png", 32, svg(0)],
];
for (const [out, size, s] of jobs) {
  await sharp(Buffer.from(s)).resize(size, size).png({ compressionLevel: 9 }).toFile(out);
  console.log("wrote", out);
}
