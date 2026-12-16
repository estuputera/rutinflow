import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const resDir = path.join(root, "android", "app", "src", "main", "res");

// Full icon SVG (with blue rounded background for legacy/square icons)
const fullIconSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#4F46E5"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <path d="M168 120v272" stroke="#FFFFFF" stroke-width="32" stroke-linecap="round"/>
  <path d="M168 136h168l-42 66 42 66H168z" fill="#FFFFFF"/>
</svg>`);

// Round icon SVG
const roundIconSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#4F46E5"/>
    </linearGradient>
  </defs>
  <circle cx="256" cy="256" r="256" fill="url(#bg)"/>
  <path d="M174 132v248" stroke="#FFFFFF" stroke-width="30" stroke-linecap="round"/>
  <path d="M174 148h154l-38 60 38 60H174z" fill="#FFFFFF"/>
</svg>`);

// Adaptive foreground icon (padded inside 66% safe zone on transparent background)
const foregroundSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path d="M196 154v204" stroke="#FFFFFF" stroke-width="26" stroke-linecap="round"/>
  <path d="M196 168h128l-32 50 32 50H196z" fill="#FFFFFF"/>
</svg>`);

// Rounded badge SVG for splash screens
const splashBadgeSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#4F46E5"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="128" fill="url(#bg)"/>
  <path d="M168 120v272" stroke="#FFFFFF" stroke-width="32" stroke-linecap="round"/>
  <path d="M168 136h168l-42 66 42 66H168z" fill="#FFFFFF"/>
</svg>`);

const mipmaps = [
  { folder: "mipmap-mdpi", legacy: 48, fg: 108 },
  { folder: "mipmap-hdpi", legacy: 72, fg: 162 },
  { folder: "mipmap-xhdpi", legacy: 96, fg: 216 },
  { folder: "mipmap-xxhdpi", legacy: 144, fg: 324 },
  { folder: "mipmap-xxxhdpi", legacy: 192, fg: 432 },
];

for (const m of mipmaps) {
  const dir = path.join(resDir, m.folder);
  fs.mkdirSync(dir, { recursive: true });
  await sharp(fullIconSvg).resize(m.legacy, m.legacy).png().toFile(path.join(dir, "ic_launcher.png"));
  await sharp(roundIconSvg).resize(m.legacy, m.legacy).png().toFile(path.join(dir, "ic_launcher_round.png"));
  await sharp(foregroundSvg).resize(m.fg, m.fg).png().toFile(path.join(dir, "ic_launcher_foreground.png"));
}

// Update adaptive launcher background color to RutinFlow blue
const bgColorXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#2563EB</color>
</resources>
`;
fs.writeFileSync(path.join(resDir, "values", "ic_launcher_background.xml"), bgColorXml, "utf8");

// Generate clean splash screens matching existing folders
const splashes = [
  { folder: "drawable", w: 480, h: 320 },
  { folder: "drawable-port-mdpi", w: 320, h: 480 },
  { folder: "drawable-port-hdpi", w: 480, h: 800 },
  { folder: "drawable-port-xhdpi", w: 720, h: 1280 },
  { folder: "drawable-port-xxhdpi", w: 960, h: 1600 },
  { folder: "drawable-port-xxxhdpi", w: 1280, h: 1920 },
  { folder: "drawable-land-mdpi", w: 480, h: 320 },
  { folder: "drawable-land-hdpi", w: 800, h: 480 },
  { folder: "drawable-land-xhdpi", w: 1280, h: 720 },
  { folder: "drawable-land-xxhdpi", w: 1600, h: 960 },
  { folder: "drawable-land-xxxhdpi", w: 1920, h: 1280 },
];

for (const s of splashes) {
  const dir = path.join(resDir, s.folder);
  fs.mkdirSync(dir, { recursive: true });
  const iconSize = Math.round(Math.min(s.w, s.h) * 0.24);
  const badgePng = await sharp(splashBadgeSvg).resize(iconSize, iconSize).png().toBuffer();
  await sharp({
    create: {
      width: s.w,
      height: s.h,
      channels: 4,
      background: { r: 244, g: 247, b: 251, alpha: 1 },
    },
  })
    .composite([{ input: badgePng, gravity: "center" }])
    .png()
    .toFile(path.join(dir, "splash.png"));
}

console.log("Generated RutinFlow Android launcher icons and splash screens.");
