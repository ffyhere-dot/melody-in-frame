// Melody in Frame — Golden Ascent (Melody No. 043)
// Renders one 1024x1024 PNG of the "Your Melody" section to /output/entry.png.
// Pure Node 22 TypeScript, no dependencies, no network, fully deterministic:
// two runs write byte-identical files.
//
// The melody is a singable eight-note phrase in C major. It climbs by step
// from the tonic to its peak on A5 — the fifth note, the phrase's climax —
// then falls home to the tonic with a closing fourth leap:
//   C5 D5 E5 G5 A5 G5 E5 C5
// The rise is mostly stepwise (C-D-E, then a third to G, a step to A), the
// fall is a flowing descent (A-G, a third to E, a fourth to C), and the
// phrase resolves on the tonic. Melody No. 043 is a placeholder until a
// registered personal melody is swapped in: replace MELODY_NO and the eight
// MELODY entries with the notes and Prelude Pass number from
// symphony-opus.pages.dev.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

// ---- Entry data ----
const MELODY_NO = "043";
const MELODY_NAME = "GOLDEN ASCENT";
const MELODY: { name: string; step: number }[] = [
  { name: "C5", step: 5 },
  { name: "D5", step: 6 },
  { name: "E5", step: 7 },
  { name: "G5", step: 9 },
  { name: "A5", step: 10 },
  { name: "G5", step: 9 },
  { name: "E5", step: 7 },
  { name: "C5", step: 5 },
];
// step = diatonic steps above E4 on the treble staff (E4=0 ... C5=5, D5=6,
// E5=7, F5=8, G5=9, A5=10). All eight notes sit above the middle line, so
// every stem points down and the notes beam in two groups of four.
// The climax is the A5 on note 5 (index 4); it is drawn in gold.
const PEAK_INDEX = 4;

// ---- Canvas ----
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [249, 245, 233];
const INK: RGB = [30, 40, 48];
const TEAL: RGB = [18, 92, 102];
const GOLD: RGB = [198, 158, 36];
const GOLD_DEEP: RGB = [172, 134, 26];
const STAFF: RGB = [74, 88, 96];
const MUTED: RGB = [112, 126, 134];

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

// Outline of an ellipse (or an arc of one, from angle a0 to a1).
function ellipseOutline(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  t: number,
  c: RGB,
  a0 = 0,
  a1 = Math.PI * 2,
): void {
  const steps = 220;
  const r = Math.max(1, Math.floor(t / 2));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const x = Math.round(cx + rx * Math.cos(a));
    const y = Math.round(cy + ry * Math.sin(a));
    fillRect(x - r, y - r, t, t, c);
  }
}

// Quadratic Bezier curve, plotted as small squares (for the phrase slur
// and the clef's tail).
function bezierQuad(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number,
  c: RGB,
): void {
  const steps = 240;
  const r = Math.max(1, Math.floor(t / 2));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const v = 1 - u;
    const x = Math.round(v * v * x0 + 2 * v * u * cx + u * u * x1);
    const y = Math.round(v * v * y0 + 2 * v * u * cy + u * u * y1);
    fillRect(x - r, y - r, t, t, c);
  }
}

// A spiral that winds inward (for the treble clef): starts at the bottom
// of the outer loop and turns inward to 30% of the outer radius.
function spiral(cx: number, cy: number, rx: number, ry: number, turns: number, t: number, c: RGB): void {
  const steps = 320;
  const startA = Math.PI / 2; // start at the bottom
  const totalA = turns * Math.PI * 2;
  const r = Math.max(1, Math.floor(t / 2));
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const a = startA + f * totalA;
    const s = 1 - 0.7 * f;
    const x = Math.round(cx + rx * s * Math.cos(a));
    const y = Math.round(cy + ry * s * Math.sin(a));
    fillRect(x - r, y - r, t, t, c);
  }
}

function diamond(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const hw = r - Math.abs(dy);
    hline(cx - hw, cx + hw, cy + dy, 1, c);
  }
}

// ---- 7x9 bitmap font (uppercase, digits, space . - / and middle dot) ----
// A taller, better-proportioned face than the old 5x7: proper bowls on O C
// G S, distinct M N W, and digits that read at a glance.
const FONT: Record<string, string[]> = {
  A: ["..###..", ".##.##.", "##...##", "##...##", "#######", "##...##", "##...##", "##...##", "##...##"],
  B: ["######.", "##...##", "##...##", "######.", "##...##", "##...##", "##...##", "##...##", "######."],
  C: ["..####.", ".##..##", "##.....", "##.....", "##.....", "##.....", "##.....", ".##..##", "..####."],
  D: ["######.", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "######."],
  E: ["#######", "##.....", "##.....", "#####..", "##.....", "##.....", "##.....", "##.....", "#######"],
  F: ["#######", "##.....", "##.....", "#####..", "##.....", "##.....", "##.....", "##.....", "##....."],
  G: ["..####.", ".##..##", "##.....", "##.....", "##..###", "##...##", "##...##", ".##..##", "..###.."],
  H: ["##...##", "##...##", "##...##", "##...##", "#######", "##...##", "##...##", "##...##", "##...##"],
  I: [".#####.", "...#...", "...#...", "...#...", "...#...", "...#...", "...#...", "...#...", ".#####."],
  J: ["..####.", "....##.", "....##.", "....##.", "....##.", "....##.", "##..##.", "##..##.", ".####.."],
  K: ["##...##", "##..##.", "##.##..", "####...", "##.##..", "##..##.", "##...##", "##...##", "##...##"],
  L: ["##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "#######"],
  M: ["##...##", "###.###", "#######", "##.#.##", "##...##", "##...##", "##...##", "##...##", "##...##"],
  N: ["##...##", "###..##", "####.##", "##.####", "##..###", "##...##", "##...##", "##...##", "##...##"],
  O: ["..###..", ".##.##.", "##...##", "##...##", "##...##", "##...##", "##...##", ".##.##.", "..###.."],
  P: ["######.", "##...##", "##...##", "##...##", "######.", "##.....", "##.....", "##.....", "##....."],
  Q: ["..###..", ".##.##.", "##...##", "##...##", "##...##", "##...##", "##.#.##", ".##.##.", "..##.#."],
  R: ["######.", "##...##", "##...##", "##...##", "######.", "##.##..", "##..##.", "##...##", "##...##"],
  S: [".#####.", "##...##", "##.....", ".####..", "....##.", ".....##", "##...##", "##...##", ".####.."],
  T: ["#######", "...#...", "...#...", "...#...", "...#...", "...#...", "...#...", "...#...", "...#..."],
  U: ["##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", ".##.##.", "..###.."],
  V: ["##...##", "##...##", "##...##", "##...##", "##...##", "##...##", ".##.##.", ".##.##.", "..###.."],
  W: ["##...##", "##...##", "##...##", "##...##", "##.#.##", "##.#.##", "#######", "###.###", "##...##"],
  X: ["##...##", "##...##", ".##.##.", "..###..", "..###..", ".##.##.", "##...##", "##...##", "##...##"],
  Y: ["##...##", "##...##", "##...##", ".##.##.", "..###..", "...#...", "...#...", "...#...", "...#..."],
  Z: ["#######", ".....##", "....##.", "...##..", "..##...", ".##....", "##.....", "##.....", "#######"],
  "0": ["..###..", ".##.##.", "##...##", "##...##", "##...##", "##...##", "##...##", ".##.##.", "..###.."],
  "1": ["...#...", "..##...", ".###...", "...#...", "...#...", "...#...", "...#...", "...#...", ".#####."],
  "2": ["..###..", ".##.##.", "##...##", ".....##", "....##.", "...##..", "..##...", ".##....", "#######"],
  "3": ["..####.", ".##..##", ".....##", "....##.", "..###..", "....##.", ".....##", ".##..##", "..####."],
  "4": ["....##.", "...##..", "..##...", ".##.##.", "##..##.", "#######", "....##.", "....##.", "....##."],
  "5": ["#######", "##.....", "##.....", "######.", ".....##", ".....##", ".....##", "##...##", ".####.."],
  "6": ["..####.", ".##....", "##.....", "#####..", "##...##", "##...##", "##...##", ".##.##.", "..###.."],
  "7": ["#######", ".....##", "....##.", "...##..", "..##...", "..##...", "..##...", "..##...", "..##..."],
  "8": ["..###..", ".##.##.", "##...##", ".##.##.", "..###..", ".##.##.", "##...##", ".##.##.", "..###.."],
  "9": ["..###..", ".##.##.", "##...##", "##...##", ".####.#", ".....##", ".....##", ".##..##", "..###.."],
  " ": [".......", ".......", ".......", ".......", ".......", ".......", ".......", ".......", "......."],
  ".": [".......", ".......", ".......", ".......", ".......", ".......", ".......", "..##...", "..##..."],
  "-": [".......", ".......", ".......", ".......", ".#####.", ".......", ".......", ".......", "......."],
  "/": ["......#", ".....##", "....##.", "...##..", "..##...", ".##....", "##.....", "##.....", "#......"],
  "·": [".......", ".......", ".......", "..##...", "..##...", ".......", ".......", ".......", "......."],
};

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, c: RGB, align: "left" | "center" = "left"): void {
  let sx = align === "center" ? x - Math.floor(textWidth(text, scale) / 2) : x;
  for (const ch of text) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 9; r++) {
      for (let col = 0; col < 7; col++) {
        if (glyph[r][col] === "#") fillRect(sx + col * scale, y + r * scale, scale, scale, c);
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

  // Double border: ink outer, gold inner, gold diamonds at the corners.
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

  // Header: small gold eyebrow, then the big title.
  drawText("SYMPHONY · PRELUDE", 512, 66, 2, GOLD, "center");
  drawText("YOUR MELODY", 512, 98, 7, INK, "center");
  hline(352, 672, 182, 2, GOLD);
  diamond(512, 182, 7, GOLD);

  // Melody name, then the Melody No. badge (deep teal pill, ivory text).
  drawText(MELODY_NAME, 512, 200, 3, TEAL, "center");
  const badgeText = "MELODY NO. " + MELODY_NO;
  const badgeW = textWidth(badgeText, 3) + 60;
  const badgeX = 512 - Math.floor(badgeW / 2);
  fillRect(badgeX, 240, badgeW, 52, TEAL);
  drawText(badgeText, 512, 253, 3, PAPER, "center");

  // Staff: five lines, 34 px apart, from x=100 to x=920. The staff sits
  // low enough that the phrase slur clears both the badge above it and
  // the highest notehead below it.
  const staffTop = 392;
  const staffGap = 34;
  const staffBottom = staffTop + 4 * staffGap; // 528
  for (let i = 0; i < 5; i++) {
    hline(100, 920, staffTop + i * staffGap, 3, STAFF);
  }
  const noteY = (step: number): number => staffBottom - step * Math.floor(staffGap / 2);
  const noteXs = [270, 358, 446, 534, 622, 710, 798, 886];

  // Treble clef: a spiral winding inward around the G line (second line
  // from the bottom), a long stem, a top hook and a curling tail.
  const clefX = 140;
  const gLineY = staffTop + 3 * staffGap; // 494
  spiral(clefX, gLineY, 17, 25, 1.5, 4, INK);
  vline(clefX, 364, 584, 4, INK);
  ellipseOutline(clefX, 372, 10, 13, 3, INK, Math.PI, Math.PI * 2);
  bezierQuad(clefX, 584, 105, 625, 158, 600, 4, INK);

  // Time signature 4/4.
  drawText("4", 198, 390, 3, INK, "center");
  drawText("4", 198, 448, 3, INK, "center");

  // Bar line after note 4, and the final light-heavy barline.
  vline(578, staffTop, staffBottom, 2, STAFF);
  vline(908, staffTop, staffBottom, 2, STAFF);
  fillRect(915, staffTop, 5, staffBottom - staffTop, INK);

  // Ledger lines for any note above the staff (step 10 = A5 needs one),
  // drawn from the melody data, not hardcoded.
  for (let i = 0; i < MELODY.length; i++) {
    const step = MELODY[i].step;
    for (let ls = 10; ls <= step; ls += 2) {
      hline(noteXs[i] - 26, noteXs[i] + 26, noteY(ls), 3, STAFF);
    }
  }

  // Stems down to two slanted beams (four eighth notes each), following
  // the phrase: the first beam rises with the notes, the second falls.
  const stemX = (i: number): number => noteXs[i] - 15;
  const beamYAt = (x: number, x1: number, y1: number, x2: number, y2: number): number =>
    Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1));
  const beam1 = { x1: stemX(0), y1: 524, x2: stemX(3), y2: 460 };
  const beam2 = { x1: stemX(4), y1: 452, x2: stemX(7), y2: 524 };
  line(beam1.x1, beam1.y1, beam1.x2, beam1.y2, 9, INK);
  line(beam2.x1, beam2.y1, beam2.x2, beam2.y2, 9, INK);
  for (let i = 0; i < MELODY.length; i++) {
    const beam = i < 4 ? beam1 : beam2;
    const by = beamYAt(stemX(i), beam.x1, beam.y1, beam.x2, beam.y2);
    vline(stemX(i), noteY(MELODY[i].step) + 2, by, 4, INK);
  }

  // Noteheads: tilted filled ellipses; the climax note (A5) in deep gold.
  for (let i = 0; i < MELODY.length; i++) {
    fillEllipse(noteXs[i], noteY(MELODY[i].step), 18, 12, -0.32, i === PEAK_INDEX ? GOLD_DEEP : INK);
  }

  // Phrase slur: one smooth arc over the whole phrase, peaking above the
  // climax note — the melody's rise and fall, drawn as a single gesture.
  bezierQuad(262, 352, 578, 306, 894, 352, 3, INK);

  // Note names under each note, then the key and expression label.
  for (let i = 0; i < MELODY.length; i++) {
    drawText(MELODY[i].name, noteXs[i], 560, 2, INK, "center");
  }
  drawText("C MAJOR · CANTABILE", 512, 592, 2, MUTED, "center");

  // Piano strip: two white-key octaves C4..C6, melody pitches in gold.
  drawText("ON THE KEYS", 512, 640, 2, MUTED, "center");
  const keysX = 132;
  const keysY = 666;
  const keyW = 50;
  const keyH = 112;
  const whiteCount = 15; // C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 B5 C6
  const melodyWhite = new Set([7, 8, 9, 11, 12]); // C5 D5 E5 G5 A5
  const whiteNames = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6"];
  for (let i = 0; i < whiteCount; i++) {
    const x = keysX + i * keyW;
    fillRect(x, keysY, keyW, keyH, melodyWhite.has(i) ? GOLD : PAPER);
    fillRect(x, keysY, 1, keyH, STAFF);
    if (melodyWhite.has(i)) {
      drawText(whiteNames[i], x + Math.floor(keyW / 2), keysY + keyH - 28, 2, INK, "center");
    }
  }
  fillRect(keysX + whiteCount * keyW, keysY, 1, keyH, STAFF);
  hline(keysX, keysX + whiteCount * keyW, keysY + keyH, 2, STAFF);
  // Black keys after white indices 0,1,3,4,5,7,8,10,11,12.
  const blackAfter = [0, 1, 3, 4, 5, 7, 8, 10, 11, 12];
  for (const i of blackAfter) {
    const x = keysX + (i + 1) * keyW - 13;
    fillRect(x, keysY, 26, 62, INK);
  }
  // Piano frame and octave labels.
  hline(keysX, keysX + whiteCount * keyW, keysY, 2, INK);
  vline(keysX, keysY, keysY + keyH, 2, INK);
  vline(keysX + whiteCount * keyW, keysY, keysY + keyH, 2, INK);
  drawText("C4", keysX + Math.floor(keyW / 2), 788, 2, MUTED, "center");
  drawText("C6", keysX + whiteCount * keyW - Math.floor(keyW / 2), 788, 2, MUTED, "center");

  // Footer.
  hline(392, 632, 840, 2, GOLD);
  diamond(512, 840, 6, GOLD);
  drawText("SYMPHONY-OPUS.PAGES.DEV", 512, 860, 2, MUTED, "center");

  // Small closing ornament near the bottom.
  hline(452, 500, 920, 2, GOLD);
  hline(524, 572, 920, 2, GOLD);
  diamond(512, 920, 6, GOLD);
}

function main(): void {
  drawCard();
  const png = encodePng();
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", png);
  console.log("wrote /output/entry.png (" + png.length + " bytes, " + W + "x" + H + ")");
}

main();
