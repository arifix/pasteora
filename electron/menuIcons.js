const { nativeImage } = require("electron");

// Small icons for tray and pop-up menu items: a swatch for color clips and a
// thumbnail for image clips. Built lazily and cached by clip ID.
const SIZE = 16;
const cache = new Map();

function clamp(value, max = 255) {
  return Math.max(0, Math.min(max, Math.round(value)));
}

function hslToRgb(h, s, l) {
  const sat = s / 100;
  const light = l / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

// [r, g, b, a] (0–255) for the hex, rgb() and hsl() forms Pasteora detects.
function parseColor(text) {
  const value = String(text || "").trim().toLowerCase();
  let match = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(value);
  if (match) {
    let hex = match[1];
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join("");
    const part = (i) => parseInt(hex.slice(i, i + 2), 16);
    return [part(0), part(2), part(4), hex.length === 8 ? part(6) : 255];
  }
  match = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/.exec(value);
  if (match) {
    const alpha = match[4] === undefined ? 1 : Number(match[4]);
    return [clamp(match[1]), clamp(match[2]), clamp(match[3]), clamp(alpha * 255)];
  }
  match =
    /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%(?:\s*,\s*([\d.]+))?\s*\)$/.exec(value);
  if (match) {
    const [r, g, b] = hslToRgb(Number(match[1]) % 360, Number(match[2]), Number(match[3]));
    const alpha = match[4] === undefined ? 1 : Number(match[4]);
    return [clamp(r), clamp(g), clamp(b), clamp(alpha * 255)];
  }
  return null;
}

function colorSwatch(text) {
  const rgba = parseColor(text);
  if (!rgba) return null;
  const [r, g, b, a] = rgba;
  // Raw bitmaps are BGRA. A darker 1px border keeps light colors visible.
  const pixels = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const edge = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
      const i = (y * SIZE + x) * 4;
      const shade = edge ? 0.6 : 1;
      pixels[i] = clamp(b * shade);
      pixels[i + 1] = clamp(g * shade);
      pixels[i + 2] = clamp(r * shade);
      pixels[i + 3] = edge ? 255 : a;
    }
  }
  return nativeImage.createFromBitmap(pixels, { width: SIZE, height: SIZE });
}

function thumbnailIcon(png) {
  const image = nativeImage.createFromBuffer(png);
  if (image.isEmpty()) return null;
  const { width, height } = image.getSize();
  // Very wide images are limited by width so the menu stays narrow.
  return width / height > 3
    ? image.resize({ width: SIZE * 3, quality: "good" })
    : image.resize({ height: SIZE, quality: "good" });
}

// `clip` is a row from getRecentClips(): { id, type, content, thumbnail }.
function iconForClip(clip) {
  if (clip.type !== "color" && clip.type !== "image") return undefined;
  const key = `${clip.id}:${clip.type === "color" ? clip.content : ""}`;
  if (!cache.has(key)) {
    let icon = null;
    try {
      icon = clip.type === "color" ? colorSwatch(clip.content) : thumbnailIcon(clip.thumbnail);
    } catch {
      icon = null;
    }
    cache.set(key, icon);
  }
  return cache.get(key) ?? undefined;
}

// Drop icons for clips no longer in the menu.
function pruneIcons(clips) {
  const keep = new Set(clips.map((clip) => clip.id));
  for (const key of cache.keys()) {
    if (!keep.has(key.split(":")[0])) cache.delete(key);
  }
}

module.exports = { iconForClip, pruneIcons, parseColor };
