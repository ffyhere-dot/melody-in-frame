// Melody in Frame — Show Your SYMPHONY Prelude Notes
// Renders one 1024x1024 PNG of the "Your Melody" section to /output/entry.png.
// Pure Node 22 TypeScript, no dependencies, no network, fully deterministic:
// two runs write byte-identical files.
//
// The melody and Melody No. below are the entry's data. They are written as
// plain constants at the top so a registered personal melody can be swapped
// in with a one-line edit: replace MELODY_NO and the eight MELODY entries
// with the notes and Prelude Pass number from symphony-opus.pages.dev.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

// ---- Entry data (swap for a registered personal melody) ----
const MELODY_NO = "042";
const MELODY: { name: string; step: number }[] = [
  { name: "C5", step: 5 },
  { name: "E5", step: 7 },
  { name: "G5", step: 9 },
  { name: "A5", step: 10 },
  { name: "G5", step: 9 },
  { name: "E5", step: 7 },
  { name: "D5", step: 6 },
  { name: "C5", step: 5 },
];
// step = diatonic steps above E4 on the treble staff (E4=0 ... C5=5, D5=6,
// E5=7, F5=8, G5=9, A5=10). All eight notes sit above the middle line, so
// every stem points down and one beam joins them.

// ---- Canvas ----
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [248, 244, 234];
const INK: RGB = [31, 42, 51];
const TEAL: RGB = [20, 96, 106];
const GOLD: RGB = [201, 162, 39];
const STAFF: RGB = [70, 86, 95];
const MUTED: RGB = [110, 127, 136];

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
  }
}

function hline(x1: number, x2: number, y: number, t: number, c: RGB): void {
  fillRect(x1, y - Math.floor(t / 2), x2 - x1, t, c);
}

function vline(x: number, y1: number, y2: number, t: number, c: RGB): void {
  fillRect(x - Math.floor(t / 2), y1, t, y2 - y1, c);
}

// Thick line by plotting a small square at each Bresenham step.
function line(x1: number, y1: number, x2: number, y2: number, t: number, c: RGB): void {
  const dx = Math.abs(x2 - x1);
  const dy = -Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;
  let err = dx + dy;
  let x = x1;
  let y = y1;
  const r = Math.floor(t / 2);
  for (;;) {
    fillRect(x - r, y - r, t, t, c);
    if (x === x2 && y === y2) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, angle: number, c: RGB): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const x0 = Math.floor(cx - rx - 2);
  const x1 = Math.ceil(cx + rx + 2);
  const y0 = Math.floor(cy - ry - 2);
  const y1 = Math.ceil(cy + ry + 2);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const u = dx * cos + dy * sin;
      const v = -dx * sin + dy * cos;
      if ((u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1) setPixel(x, y, c);
    }
  }
}

function diamond(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const hw = r - Math.abs(dy);
    hline(cx - hw, cx + hw, cy + dy, 1, c);
  }
}

// ---- 5x7 bitmap font (uppercase, digits, . - /) ----
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
};

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, c: RGB, align: "left" | "center" = "left"): void {
  let sx = align === "center" ? x - Math.floor(textWidth(text, scale) / 2) : x;
  for (const ch of text) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[r][col] === "1") fillRect(sx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    sx += 6 * scale;
  }
}

// ---- PNG encoding (RGB, 8-bit, filter 0) ----
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parts = [sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

// ---- Drawing the "Your Melody" card ----
function drawCard(): void {
  fillRect(0, 0, W, H, PAPER);

  // Double border: ink outer, gold inner, with gold diamonds at the corners.
  fillRect(28, 28, 968, 3, INK);
  fillRect(28, 993, 968, 3, INK);
  fillRect(28, 28, 3, 968, INK);
  fillRect(993, 28, 3, 968, INK);
  fillRect(40, 40, 944, 1, GOLD);
  fillRect(40, 983, 944, 1, GOLD);
  fillRect(40, 40, 1, 944, GOLD);
  fillRect(983, 40, 1, 944, GOLD);
  diamond(40, 40, 7, GOLD);
  diamond(984, 40, 7, GOLD);
  diamond(40, 984, 7, GOLD);
  diamond(984, 984, 7, GOLD);

  // Header.
  drawText("SYMPHONY", 512, 88, 4, INK, "center");
  drawText("PRELUDE", 512, 128, 3, TEAL, "center");
  hline(352, 672, 168, 2, GOLD);
  diamond(512, 168, 7, GOLD);

  // Section title.
  drawText("YOUR MELODY", 512, 196, 6, INK, "center");

  // Melody No. badge: deep teal pill, ivory text, dead center.
  fillRect(314, 264, 396, 58, TEAL);
  drawText("MELODY NO. " + MELODY_NO, 512, 279, 4, PAPER, "center");

  // Staff: five lines, 30 px apart, from x=110 to x=914.
  const staffTop = 430;
  const staffGap = 30;
  const staffBottom = staffTop + 4 * staffGap; // 550
  for (let i = 0; i < 5; i++) {
    hline(110, 914, staffTop + i * staffGap, 3, STAFF);
  }
  const noteY = (step: number): number => staffBottom - step * (staffGap / 2);
  const noteXs = [180, 278, 376, 474, 572, 670, 768, 866];

  // Ledger lines for any note above the staff (step 10 = A5 needs one,
  // step 12 = C6 would need two), drawn from the melody data, not hardcoded.
  for (let i = 0; i < MELODY.length; i++) {
    const step = MELODY[i].step;
    for (let ls = 10; ls <= step; ls += 2) {
      hline(noteXs[i] - 26, noteXs[i] + 26, noteY(ls), 3, STAFF);
    }
  }

  // Stems down to one shared beam (eighth notes, beamed as a group).
  const beamY = 562;
  for (let i = 0; i < MELODY.length; i++) {
    const x = noteXs[i];
    const y = noteY(MELODY[i].step);
    vline(x - 14, y + 2, beamY, 4, INK);
  }
  fillRect(noteXs[0] - 14, beamY, noteXs[MELODY.length - 1] - 14 - (noteXs[0] - 14) + 4, 11, INK);

  // Noteheads: tilted filled ellipses.
  for (let i = 0; i < MELODY.length; i++) {
    fillEllipse(noteXs[i], noteY(MELODY[i].step), 17, 12, -0.32, INK);
  }

  // Note names under each note, then the key label.
  for (let i = 0; i < MELODY.length; i++) {
    drawText(MELODY[i].name, noteXs[i], 600, 3, INK, "center");
  }
  drawText("TREBLE - C MAJOR", 512, 648, 2, MUTED, "center");

  // Piano strip: two white-key octaves C4..C6, melody pitches in teal.
  drawText("ON THE KEYS", 512, 690, 2, MUTED, "center");
  const keysX = 182;
  const keysY = 720;
  const keyW = 44;
  const keyH = 110;
  const whiteCount = 15; // C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 B5 C6
  const melodyWhite = new Set([7, 8, 9, 11, 12]); // C5 D5 E5 G5 A5
  const whiteNames = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6"];
  for (let i = 0; i < whiteCount; i++) {
    const x = keysX + i * keyW;
    fillRect(x, keysY, keyW, keyH, melodyWhite.has(i) ? TEAL : PAPER);
    fillRect(x, keysY, 1, keyH, STAFF);
    if (melodyWhite.has(i)) {
      drawText(whiteNames[i], x + keyW / 2, keysY + keyH - 30, 2, PAPER, "center");
    }
  }
  fillRect(keysX + whiteCount * keyW, keysY, 1, keyH, STAFF);
  hline(keysX, keysX + whiteCount * keyW, keysY + keyH, 2, STAFF);
  // Black keys after white indices 0,1,3,4,5,7,8,10,11,12.
  const blackAfter = [0, 1, 3, 4, 5, 7, 8, 10, 11, 12];
  for (const i of blackAfter) {
    const x = keysX + (i + 1) * keyW - 13;
    fillRect(x, keysY, 26, 64, INK);
  }

  // Footer.
  hline(392, 632, 880, 2, GOLD);
  drawText("SYMPHONY-OPUS.PAGES.DEV", 512, 900, 2, MUTED, "center");
}

function main(): void {
  drawCard();
  const png = encodePng();
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", png);
  console.log("wrote /output/entry.png (" + png.length + " bytes, " + W + "x" + H + ")");
}

main();
