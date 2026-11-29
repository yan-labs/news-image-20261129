// news-image-20261129 — a one-page broadsheet of Sunday 29 November 2026,
// drawn entirely in code: a tiny PNG writer, a bitmap canvas and a 5x7 dot
// font, all in this file. No dependencies, no network, deterministic output.
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER = [247, 242, 231];
const INK = [24, 24, 28];
const RED = [178, 34, 34];
const BLUE = [28, 68, 128];
const GOLD = [212, 160, 32];
const GREY = [110, 108, 100];
const LIGHT = [232, 226, 210];
const WHITE = [255, 255, 255];
const DARKBLUE = [18, 32, 64];

// ---------- canvas ----------
const px = new Uint8Array(W * H * 3);
function fillAll(c: number[]): void {
  for (let i = 0; i < W * H; i++) { px[i * 3] = c[0]!; px[i * 3 + 1] = c[1]!; px[i * 3 + 2] = c[2]!; }
}
function setPix(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]!; px[i + 1] = c[1]!; px[i + 2] = c[2]!;
}
function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setPix(xx, yy, c);
}
function hline(x: number, y: number, w: number, c: number[], t = 1): void { rect(x, y, w, t, c); }
function vline(x: number, y: number, h: number, c: number[], t = 1): void { rect(x, y, t, h, c); }
function frame(x: number, y: number, w: number, h: number, c: number[], t = 1): void {
  hline(x, y, w, c, t); hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t); vline(x + w - t, y, h, c, t);
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    setPix(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function disc(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (x * x + y * y <= r * r) setPix(cx + x, cy + y, c);
  }
}
function ring(cx: number, cy: number, r: number, c: number[], t = 2): void {
  for (let a = 0; a < 360; a += 1) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) setPix(Math.round(cx + (r - k) * Math.cos(rad)), Math.round(cy + (r - k) * Math.sin(rad)), c);
  }
}

// ---------- 5x7 dot font (own design, '#' = on) ----------
type Glyph = string[];
const FONT: Record<string, Glyph> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '..#..', '..#..', '.#...'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
  ';': ['.....', '..#..', '.....', '.....', '..#..', '..#..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '&': ['.###.', '#...#', '#...#', '.#.#.', '#..#.', '#.#..', '.##.#'],
  '*': ['.....', '.#.#.', '.###.', '#####', '.###.', '.#.#.', '.....'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
};
const GLYPH_W = 5;
const GLYPH_H = 7;

function textWidth(s: string, scale: number): number {
  return s.length * (GLYPH_W + 1) * scale - scale;
}
function drawGlyph(ch: string, x: number, y: number, scale: number, c: number[]): void {
  const g = FONT[ch] ?? FONT['?']!;
  for (let r = 0; r < GLYPH_H; r++) {
    const row = g[r]!;
    for (let col = 0; col < GLYPH_W; col++) {
      if (row[col] === '#') rect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}
function drawText(s: string, x: number, y: number, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    drawGlyph(ch, cx, y, scale, c);
    cx += (GLYPH_W + 1) * scale;
  }
}
function drawTextCentred(s: string, cx: number, y: number, scale: number, c: number[]): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
function wrapText(s: string, maxWidth: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxWidth) cur = trial;
    else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
function drawPara(s: string, x: number, y: number, maxWidth: number, scale: number, c: number[]): number {
  const lines = wrapText(s, maxWidth, scale);
  const lh = Math.round(9 * scale);
  lines.forEach((ln, i) => drawText(ln, x, y + i * lh, scale, c));
  return y + lines.length * lh;
}

// ---------- PNG writer (own code: CRC32 + zlib deflate, filter 0) ----------
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- illustrations (drawn shapes, no imported art) ----------

// Ballot box with a ballot sliding in, Spanish colours on the box front.
function drawBallotBox(x: number, y: number, s: number): void {
  rect(x, y + 60 * s, 120 * s, 70 * s, WHITE);
  frame(x, y + 60 * s, 120 * s, 70 * s, INK, 2 * s);
  rect(x - 6 * s, y + 50 * s, 132 * s, 12 * s, RED);
  frame(x - 6 * s, y + 50 * s, 132 * s, 12 * s, INK, 2 * s);
  rect(x + 40 * s, y + 53 * s, 40 * s, 5 * s, INK);
  // ballot paper sliding in
  rect(x + 52 * s, y + 6 * s, 26 * s, 48 * s, WHITE);
  frame(x + 52 * s, y + 6 * s, 26 * s, 48 * s, INK, 2 * s);
  line(x + 58 * s, y + 16 * s, x + 72 * s, y + 16 * s, INK);
  line(x + 58 * s, y + 24 * s, x + 72 * s, y + 24 * s, INK);
  line(x + 58 * s, y + 32 * s, x + 68 * s, y + 32 * s, INK);
  line(x + 56 * s, y + 40 * s, x + 62 * s, y + 46 * s, RED);
  line(x + 62 * s, y + 46 * s, x + 74 * s, y + 34 * s, RED);
  // Spanish flag stripes on the box front
  rect(x + 2 * s, y + 76 * s, 116 * s, 10 * s, RED);
  rect(x + 2 * s, y + 86 * s, 116 * s, 18 * s, GOLD);
  rect(x + 2 * s, y + 104 * s, 116 * s, 10 * s, RED);
  drawText('VOTA', x + 38 * s, y + 116 * s, s, INK);
}

// Satellite with solar panels and a beam, on a dark sky panel.
function drawSatellite(x: number, y: number, s: number): void {
  const stars: [number, number][] = [[8, 10], [30, 26], [150, 8], [170, 30], [60, 4], [120, 22], [185, 14], [18, 34]];
  for (const [sx, sy] of stars) disc(x + sx * s, y + sy * s, s, WHITE);
  rect(x + 6 * s, y + 52 * s, 52 * s, 22 * s, BLUE);
  frame(x + 6 * s, y + 52 * s, 52 * s, 22 * s, WHITE, s);
  vline(x + 32 * s, y + 52 * s, 22 * s, WHITE, s);
  rect(x + 128 * s, y + 52 * s, 52 * s, 22 * s, BLUE);
  frame(x + 128 * s, y + 52 * s, 52 * s, 22 * s, WHITE, s);
  vline(x + 154 * s, y + 52 * s, 22 * s, WHITE, s);
  rect(x + 62 * s, y + 44 * s, 62 * s, 38 * s, GOLD);
  frame(x + 62 * s, y + 44 * s, 62 * s, 38 * s, WHITE, s);
  disc(x + 93 * s, y + 63 * s, 9 * s, RED);
  ring(x + 93 * s, y + 63 * s, 9 * s, WHITE, s);
  line(x + 124 * s, y + 44 * s, x + 140 * s, y + 28 * s, WHITE);
  disc(x + 142 * s, y + 26 * s, 5 * s, WHITE);
  for (let i = 0; i < 5; i++) {
    line(x + 88 * s + i * 2 * s, y + 82 * s, x + 78 * s + i * 4 * s, y + 108 * s, GOLD);
  }
  // earth arc at the bottom (top half of the disc masked by the sky colour)
  disc(x + 93 * s, y + 120 * s, 28 * s, BLUE);
  rect(x, y + 92 * s, 186 * s, 28 * s, DARKBLUE);
  rect(x + 74 * s, y + 124 * s, 18 * s, 7 * s, [60, 160, 90]);
  rect(x + 104 * s, y + 132 * s, 22 * s, 7 * s, [60, 160, 90]);
}

// Starburst for the blast story.
function drawBurst(cx: number, cy: number, r: number, c: number[]): void {
  for (let a = 0; a < 16; a++) {
    const rad = (a * Math.PI) / 8;
    const len = a % 2 === 0 ? r : Math.round(r * 0.45);
    line(cx, cy, Math.round(cx + len * Math.cos(rad)), Math.round(cy + len * Math.sin(rad)), c);
    line(cx + 1, cy, Math.round(cx + len * Math.cos(rad)) + 1, Math.round(cy + len * Math.sin(rad)), c);
  }
  disc(cx, cy, Math.round(r * 0.28), c);
}

// ---------- page ----------

function kicker(s: string, x: number, y: number, c: number[]): void {
  drawText(s, x, y, 2, c);
  hline(x, y + 20, textWidth(s, 2), c, 2);
}

function drawPage(): void {
  fillAll(PAPER);
  frame(14, 14, W - 28, H - 28, INK, 3);
  frame(24, 24, W - 48, H - 48, INK, 1);

  // ---- masthead ----
  drawTextCentred('THE WORLD IN ONE PAGE', W / 2, 44, 2, RED);
  hline(120, 74, W - 240, INK, 2);
  drawTextCentred('SUNDAY 29 NOVEMBER 2026', W / 2, 88, 5, INK);
  drawTextCentred('ONE DAY. ONE PAGE. THE NEWS THAT MATTERED.', W / 2, 148, 2, GREY);
  hline(40, 178, W - 80, INK, 4);
  hline(40, 186, W - 80, INK, 1);

  // ---- lead story: Spain votes (left) ----
  const LX = 44, LY = 204, LW = 520;
  kicker('SPAIN - ELECTION DAY', LX, LY, RED);
  drawText('SPAIN GOES TO', LX, LY + 34, 3, INK);
  drawText('THE POLLS IN A', LX, LY + 66, 3, INK);
  drawText('SNAP ELECTION', LX, LY + 98, 3, INK);
  const bodyY = drawPara(
    'PEDRO SANCHEZ CALLED THE VOTE AFTER HIS MINORITY GOVERNMENT FAILED TO PASS EMERGENCY HOUSING MEASURES. POLLS POINT TO A TIGHT RACE, WITH THE RIGHT HOPING TO TAKE POWER FOR THE FIRST TIME IN YEARS.',
    LX, LY + 140, LW, 2, INK);
  drawBallotBox(LX + 330, bodyY + 8, 1);

  // ---- right column: two stories ----
  const RX = 596, RW = 384;
  kicker('AFGHANISTAN', RX, LY, RED);
  drawText('SCHOOL BLAST KILLS 10,', RX, LY + 34, 2, INK);
  drawText('WOUNDS 110', RX, LY + 52, 2, INK);
  drawPara('AN EXPLOSION NEAR A SCHOOL IN KUNAR PROVINCE KILLED AT LEAST 10 PEOPLE AND INJURED MORE THAN 100, OFFICIALS SAID.', RX, LY + 80, RW, 2, INK);
  drawBurst(RX + 335, LY + 52, 20, RED);
  hline(RX, LY + 168, RW, INK, 1);
  const TY = LY + 188;
  kicker('UNITED STATES - RUSSIA', RX, TY, BLUE);
  drawText('TRUMP: I URGED PUTIN', RX, TY + 34, 2, INK);
  drawText('TO HALT ATTACKS', RX, TY + 52, 2, INK);
  drawText('IN EUROPE', RX, TY + 70, 2, INK);
  drawPara('THE PRESIDENT SAID HE ASKED PUTIN AT THEIR MEETING IN CHINA LAST WEEK TO PULL BACK MILITARY ACTION ACROSS EUROPE.', RX, TY + 98, RW, 2, INK);

  vline(580, 204, 368, INK, 1);
  hline(40, 588, W - 80, INK, 4);

  // ---- middle band: SpaceX ----
  const MX = 44, MY = 604;
  kicker('TECHNOLOGY - SPACE', MX, MY, BLUE);
  drawText('FCC CLEARS SPACEX PLAN', MX, MY + 34, 3, INK);
  drawText('FOR 1,000,000 SATELLITES', MX, MY + 66, 3, INK);
  drawPara('THE US REGULATOR APPROVED STARMIND, AN ORBITAL AI DATA CENTRE NETWORK OF UP TO A MILLION SATELLITES BEAMING COMPUTING POWER FROM SPACE.', MX, MY + 108, 560, 2, INK);
  rect(660, MY - 6, 320, 152, DARKBLUE);
  frame(660, MY - 6, 320, 152, INK, 2);
  drawSatellite(700, MY - 2, 1);

  // ---- by the numbers ----
  const NY = 778;
  hline(40, NY - 10, W - 80, INK, 4);
  drawTextCentred('BY THE NUMBERS', W / 2, NY, 2, INK);
  const boxes: [string, string][] = [
    ['10', 'KILLED IN THE KUNAR SCHOOL BLAST'],
    ['1,000,000', 'SATELLITES IN THE SPACEX PLAN'],
    ['4.3%', 'US GROWTH IN Q3, REVISED UP'],
    ['460+', 'DRONES IN UKRAINE RAID ON MOSCOW'],
  ];
  const bw = 232, gap = 8, bx0 = 40;
  boxes.forEach(([num, label], i) => {
    const bx = bx0 + i * (bw + gap);
    const by = NY + 22;
    rect(bx, by, bw, 64, LIGHT);
    frame(bx, by, bw, 64, INK, 1);
    const ns = num.length > 6 ? 2 : 3;
    drawTextCentred(num, bx + bw / 2, by + 6, ns, RED);
    drawPara(label, bx + 10, by + 34, bw - 20, 1, INK);
  });

  // ---- in brief ----
  const IY = 884;
  hline(40, IY - 8, W - 80, INK, 1);
  drawText('IN BRIEF:', 44, IY, 2, RED);
  drawPara("NETANYAHU AND EISENKOT OPEN COALITION TALKS. A HOUTHI MISSILE AIMED AT RIYADH WAS SHOT DOWN. DUTERTE'S WAR-CRIMES TRIAL OPENS TOMORROW.", 44, IY + 22, W - 88, 2, INK);
  drawTextCentred('EVERY STORY HERE HAPPENED OR WAS FIRST REPORTED ON SUNDAY 29 NOVEMBER 2026.', W / 2, 956, 1, GREY);
}

drawPage();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);

// Own gate check (written here, not copied from the kit): size, PNG signature, IHDR dims.
const sigOk = png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;
const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
console.log(`entry.png: ${png.length} bytes, ${w}x${h}, PNG signature ${sigOk ? 'ok' : 'BAD'}`);
if (png.length > 1048576) console.error('picture cap: entry.png is over 1 MiB');
if (w > 1024 || h > 1024) console.error('picture cap: entry.png is over 1024x1024');
