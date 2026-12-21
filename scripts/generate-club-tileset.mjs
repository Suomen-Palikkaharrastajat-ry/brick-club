#!/usr/bin/env node
/**
 * Generates `public/assets/tilesets/club-tiles.png` (16x6 grid of 32x32 tiles = 512x192 px)
 * using pure Node.js + zlib (zero external dependencies).
 *
 * Tile index map (0-based local tile ID; in Tiled firstgid=1 -> gid = id + 1):
 *   Row 0 (0..15):  Floors (wood light/dark/alt, stone light/dark, slate arcade, carpet red/blue/gold)
 *   Row 1 (16..31): LEGO 2x2 stud baseplate mats (yellow, red, blue, green, white, brand-dark, orange, teal)
 *   Row 2 (32..47): Walls (brick cap, plaster wall, baseboard, wainscot, window left/mid/right, dark arcade wall)
 *   Row 3 (48..63): Doorways & frames (arch left/mid/right, stone arch, wood sill, arrow signs N/E/S/W)
 *   Row 4 (64..79): Theme accents (racing checkered, asphalt road H/V, harbor water 1/2, pier wood, grass, flower)
 *   Row 5 (80..95): Portal pads, glow rims, rug borders, shadow edge, invisible collision marker (tile 95)
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT_FILE = path.join(ROOT, 'public/assets/tilesets/club-tiles.png')

const TILE = 32
const COLS = 16
const ROWS = 6
const W = COLS * TILE
const H = ROWS * TILE

const pixels = new Uint8Array(W * H * 4)

function hexToRgba(hex, alpha = 255) {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    alpha,
  ]
}

function setPx(x, y, rgba) {
  if (x < 0 || y < 0 || x >= W || y >= H) return
  const i = (y * W + x) * 4
  const a = rgba[3] / 255
  if (a >= 1) {
    pixels[i] = rgba[0]
    pixels[i + 1] = rgba[1]
    pixels[i + 2] = rgba[2]
    pixels[i + 3] = rgba[3]
  } else if (a > 0) {
    const inv = 1 - a
    const outA = a + (pixels[i + 3] / 255) * inv
    pixels[i] = Math.round(rgba[0] * a + pixels[i] * inv)
    pixels[i + 1] = Math.round(rgba[1] * a + pixels[i + 1] * inv)
    pixels[i + 2] = Math.round(rgba[2] * a + pixels[i + 2] * inv)
    pixels[i + 3] = Math.round(outA * 255)
  }
}

function tileOrigin(id) {
  return { ox: (id % COLS) * TILE, oy: Math.floor(id / COLS) * TILE }
}

function fillTile(id, color, alpha = 255) {
  const { ox, oy } = tileOrigin(id)
  const rgba = typeof color === 'string' ? hexToRgba(color, alpha) : color
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      setPx(ox + x, oy + y, rgba)
    }
  }
}

function rect(id, x, y, w, h, color, alpha = 255) {
  const { ox, oy } = tileOrigin(id)
  const rgba = typeof color === 'string' ? hexToRgba(color, alpha) : color
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      setPx(ox + x + dx, oy + y + dy, rgba)
    }
  }
}

function shadeHex(hex, delta) {
  const [r, g, b] = hexToRgba(hex)
  const clamp = (v) => Math.max(0, Math.min(255, v + delta))
  return [clamp(r), clamp(g), clamp(b), 255]
}

function drawWoodFloor(id, baseHex, seamHex, grainHex) {
  fillTile(id, baseHex)
  for (let p = 0; p < 4; p++) {
    const py = p * 8
    rect(id, 0, py + 7, TILE, 1, seamHex)
    const offset = (p % 2) * 16 + (id % 2) * 8
    rect(id, offset % TILE, py, 1, 7, seamHex)
    // subtle wood plank grain
    rect(id, (offset + 3) % TILE, py + 2, 6, 1, grainHex)
    rect(id, (offset + 11) % TILE, py + 5, 5, 1, grainHex)
    // tiny highlight edge
    rect(id, 0, py, TILE, 1, shadeHex(baseHex, 10))
  }
}

function drawStoneFloor(id, baseHex, groutHex) {
  fillTile(id, baseHex)
  rect(id, 0, 0, TILE, 1, groutHex)
  rect(id, 0, 0, 1, TILE, groutHex)
  rect(id, 0, 16, TILE, 1, groutHex)
  rect(id, 16, 0, 1, TILE, groutHex)
  rect(id, 1, 1, 15, 1, shadeHex(baseHex, 12))
  rect(id, 17, 1, 15, 1, shadeHex(baseHex, 12))
  rect(id, 1, 17, 15, 1, shadeHex(baseHex, 12))
  rect(id, 17, 17, 15, 1, shadeHex(baseHex, 12))
  // subtle speckles
  rect(id, 5, 6, 2, 1, shadeHex(baseHex, -10))
  rect(id, 22, 11, 2, 1, shadeHex(baseHex, -8))
  rect(id, 9, 24, 2, 1, shadeHex(baseHex, -12))
  rect(id, 27, 22, 1, 2, shadeHex(baseHex, 8))
}

function drawStudTile(id, baseHex) {
  fillTile(id, baseHex)
  const hi = shadeHex(baseHex, 32)
  const lo = shadeHex(baseHex, -34)
  const rim = shadeHex(baseHex, -22)
  // outer subtle brick seam
  rect(id, 0, 0, TILE, 1, rim)
  rect(id, 0, 0, 1, TILE, rim)
  rect(id, 0, TILE - 1, TILE, 1, lo)
  rect(id, TILE - 1, 0, 1, TILE, lo)
  // 2x2 raised LEGO studs
  const centers = [
    [8, 8],
    [24, 8],
    [8, 24],
    [24, 24],
  ]
  for (const [cx, cy] of centers) {
    // drop shadow
    rect(id, cx - 3, cy - 2, 7, 7, lo)
    rect(id, cx - 4, cy - 1, 9, 5, lo)
    // stud body
    rect(id, cx - 3, cy - 4, 7, 7, baseHex)
    rect(id, cx - 4, cy - 3, 9, 5, baseHex)
    // top highlight crescent
    rect(id, cx - 3, cy - 4, 6, 1, hi)
    rect(id, cx - 4, cy - 3, 2, 2, hi)
  }
}

function drawArcadeFloor(id, baseHex, lineHex) {
  fillTile(id, baseHex)
  rect(id, 0, 0, TILE, 1, lineHex)
  rect(id, 0, 0, 1, TILE, lineHex)
  rect(id, 0, 16, TILE, 1, shadeHex(baseHex, 8))
  rect(id, 16, 0, 1, TILE, shadeHex(baseHex, 8))
  // faint center LED dot
  rect(id, 15, 15, 2, 2, shadeHex(lineHex, 20))
}

function drawBrickWall(id, topHex, faceHex, trimHex) {
  fillTile(id, faceHex)
  rect(id, 0, 0, TILE, 6, topHex)
  rect(id, 0, 6, TILE, 1, shadeHex(topHex, -28))
  // mortar pattern
  for (let row = 0; row < 3; row++) {
    const y = 7 + row * 7
    rect(id, 0, y + 6, TILE, 1, shadeHex(faceHex, -18))
    const off = (row % 2) * 8
    rect(id, off, y, 1, 6, shadeHex(faceHex, -18))
    rect(id, off + 16, y, 1, 6, shadeHex(faceHex, -18))
  }
  rect(id, 0, 28, TILE, 4, trimHex)
  rect(id, 0, 28, TILE, 1, shadeHex(trimHex, 18))
}

function drawWindowWall(id, frameHex, skyTop, skyBot) {
  drawBrickWall(id, '#425263', '#e7e2d5', '#6b4c35')
  // window recess
  rect(id, 3, 6, 26, 18, frameHex)
  for (let y = 8; y < 22; y++) {
    const col = y < 15 ? skyTop : skyBot
    rect(id, 5, y, 22, 1, col)
  }
  // fluffy pixel cloud
  rect(id, 9, 11, 7, 2, '#ffffff', 220)
  rect(id, 11, 9, 4, 2, '#ffffff', 220)
  // glass glint
  rect(id, 21, 9, 2, 5, '#ffffff', 110)
  rect(id, 15, 8, 2, 14, frameHex)
  rect(id, 2, 23, 28, 3, '#c7bfb0')
}

function drawArrow(id, dir, color) {
  const { ox, oy } = tileOrigin(id)
  const rgba = hexToRgba(color)
  const cx = 16
  const cy = 16
  for (let i = 0; i < 6; i++) {
    for (let j = -i; j <= i; j++) {
      if (dir === 'up') setPx(ox + cx + j, oy + cy - 4 + i, rgba)
      if (dir === 'down') setPx(ox + cx + j, oy + cy + 4 - i, rgba)
      if (dir === 'left') setPx(ox + cx - 4 + i, oy + cy + j, rgba)
      if (dir === 'right') setPx(ox + cx + 4 - i, oy + cy + j, rgba)
    }
  }
}

// ── Row 0: Floors ────────────────────────────────────────────────────────────
drawWoodFloor(0, '#c89b6e', '#9d7248', '#b8895a') // Warm club wood A
drawWoodFloor(1, '#c09265', '#966b41', '#b08254') // Warm club wood B
drawWoodFloor(2, '#8b6240', '#634125', '#7b5333') // Dark espresso wood
drawStoneFloor(3, '#ece9e1', '#cfc9bc') // Gallery pale stone A
drawStoneFloor(4, '#e2dfd7', '#c7c1b4') // Gallery pale stone B
drawArcadeFloor(5, '#102235', '#1b3550') // Arcade dark slate A
drawArcadeFloor(6, '#14293f', '#21405f') // Arcade dark slate B
fillTile(7, '#a71d18') // Red carpet
rect(7, 2, 2, 28, 28, '#ba2620')
fillTile(8, '#f0bf2c') // Gold carpet trim
rect(8, 0, 2, TILE, 2, '#c89912')
rect(8, 0, 28, TILE, 2, '#c89912')
fillTile(9, '#1f5e99') // Blue carpet
rect(9, 2, 2, 28, 28, '#286fb0')
fillTile(10, '#2a7c4d') // Green felt mat
rect(10, 0, 0, TILE, 1, '#21633d')
fillTile(11, '#f4f1ea') // Cream tile
fillTile(12, '#d6cfbe') // Warm foyer stone
drawStoneFloor(12, '#d9d2c2', '#bdb5a2')
drawWoodFloor(13, '#d7b084', '#ae8559', '#c8a074') // Honey foyer wood
drawArcadeFloor(14, '#0d1a28', '#152b42') // Deep arcade border
fillTile(15, '#1e293b') // Dark slate plain

// ── Row 1: LEGO 2x2 stud baseplates ─────────────────────────────────────────
drawStudTile(16, '#fac80a') // LEGO Yellow
drawStudTile(17, '#c91a09') // LEGO Red
drawStudTile(18, '#0284c7') // LEGO Blue
drawStudTile(19, '#237841') // LEGO Green
drawStudTile(20, '#f3f4f6') // LEGO White
drawStudTile(21, '#05131d') // LEGO Brand Dark
drawStudTile(22, '#ea580c') // LEGO Orange
drawStudTile(23, '#0d9488') // LEGO Teal
drawStudTile(24, '#7c3aed') // LEGO Purple
drawStudTile(25, '#94a3b8') // LEGO Light Bluish Grey
drawStudTile(26, '#475569') // LEGO Dark Bluish Grey
drawStudTile(27, '#eab308') // Warm Gold Stud
drawStudTile(28, '#ec4899') // Bright Pink Stud
drawStudTile(29, '#38bdf8') // Sky Blue Stud
drawStudTile(30, '#84cc16') // Lime Stud
drawStudTile(31, '#b45309') // Nougat/Brown Stud

// ── Row 2: Walls ─────────────────────────────────────────────────────────────
drawBrickWall(32, '#3a4a5b', '#ede7da', '#6e4e34') // Clubhouse warm wall
drawBrickWall(33, '#2b3948', '#d9d0c0', '#5a3d27') // Clubhouse wall shaded
drawBrickWall(34, '#0a1622', '#172e47', '#0284c7') // Arcade neon-trimmed wall
drawBrickWall(35, '#475569', '#f8fafc', '#c89912') // Gallery white wall w/ gold trim
drawWindowWall(36, '#334155', '#7dd3fc', '#bae6fd') // Daylight window
drawBrickWall(37, '#0f172a', '#1e293b', '#fac80a') // Dark header brick wall w/ yellow stripe
// Top solid wall cap (roof edge)
fillTile(38, '#1e2f40')
rect(38, 0, 0, TILE, 3, '#2d445c')
rect(38, 0, 29, TILE, 3, '#111c28')
// Gallery framed window
drawWindowWall(39, '#78716c', '#93c5fd', '#e0f2fe')
// Arcade glowing panel wall
fillTile(40, '#102235')
rect(40, 0, 0, TILE, 5, '#0a1622')
rect(40, 4, 8, 24, 16, '#082f49')
rect(40, 6, 10, 20, 12, '#0284c7')
rect(40, 8, 12, 16, 4, '#38bdf8')
rect(40, 0, 28, TILE, 4, '#0f172a')
// Yellow LEGO accent pillar wall
drawStudTile(41, '#fac80a')
// Red LEGO accent pillar wall
drawStudTile(42, '#c91a09')
// Blue LEGO accent pillar wall
drawStudTile(43, '#0284c7')
// Wainscot wood wall
drawBrickWall(44, '#5a3e28', '#8f633e', '#4c321e')
// Dark gallery display wall
drawBrickWall(45, '#1e293b', '#334155', '#fac80a')
// Corner wall blocks
fillTile(46, '#263849')
rect(46, 0, 0, TILE, TILE, '#1a2733', 100)
rect(46, 2, 2, 28, 28, '#2d4256')
fillTile(47, '#0b1622')
rect(47, 2, 2, 28, 28, '#16293d')

// ── Row 3: Doorways & Directional Pads ───────────────────────────────────────
// 48..50: Archway top (abovePlayer)
for (const [id, xStart, width] of [
  [48, 0, 12],
  [49, 0, 0],
  [50, 20, 12],
]) {
  fillTile(id, '#000000', 0)
  rect(id, 0, 0, TILE, 10, '#2b3948')
  rect(id, 0, 8, TILE, 3, '#fac80a')
  if (width > 0) rect(id, xStart, 10, width, 22, '#6b4c35')
}
// 51: Welcome mat
fillTile(51, '#b91c1c')
rect(51, 2, 4, 28, 24, '#dc2626')
rect(51, 4, 6, 24, 20, '#fac80a')
rect(51, 6, 8, 20, 16, '#991b1b')
// 52..55: Subtle doorway directional arrows on transparent background
fillTile(52, '#000000', 0)
drawArrow(52, 'up', '#fac80a')
fillTile(53, '#000000', 0)
drawArrow(53, 'right', '#fac80a')
fillTile(54, '#000000', 0)
drawArrow(54, 'down', '#fac80a')
fillTile(55, '#000000', 0)
drawArrow(55, 'left', '#fac80a')
// 56: Brass threshold strip
fillTile(56, '#c89b6e')
rect(56, 0, 12, TILE, 8, '#a16207')
rect(56, 0, 13, TILE, 6, '#eab308')
// 57: Vertical brass threshold strip
fillTile(57, '#c89b6e')
rect(57, 12, 0, 8, TILE, '#a16207')
rect(57, 13, 0, 6, TILE, '#eab308')
// 58: Stone threshold horizontal
fillTile(58, '#e2dfd7')
rect(58, 0, 12, TILE, 8, '#64748b')
rect(58, 0, 13, TILE, 6, '#cbd5e1')

// ── Row 4: Theme Accents ─────────────────────────────────────────────────────
// 64: Racing checkered flag floor
for (let cy = 0; cy < 4; cy++) {
  for (let cx = 0; cx < 4; cx++) {
    rect(64, cx * 8, cy * 8, 8, 8, (cx + cy) % 2 === 0 ? '#f8fafc' : '#0f172a')
  }
}
// 65: Asphalt road horizontal
fillTile(65, '#334155')
rect(65, 0, 14, 12, 4, '#fac80a')
rect(65, 20, 12, 12, 4, '#fac80a')
rect(65, 0, 0, TILE, 2, '#94a3b8')
rect(65, 0, 30, TILE, 2, '#94a3b8')
// 66: Asphalt road vertical
fillTile(66, '#334155')
rect(66, 14, 0, 4, 12, '#fac80a')
rect(66, 14, 20, 4, 12, '#fac80a')
rect(66, 0, 0, 2, TILE, '#94a3b8')
rect(66, 30, 0, 2, TILE, '#94a3b8')
// 67: Harbor water A
fillTile(67, '#0369a1')
rect(67, 2, 7, 12, 2, '#38bdf8', 180)
rect(67, 16, 18, 12, 2, '#7dd3fc', 170)
rect(67, 4, 26, 9, 2, '#38bdf8', 140)
// 68: Harbor water B
fillTile(68, '#0284c7')
rect(68, 12, 6, 14, 2, '#bae6fd', 180)
rect(68, 2, 16, 10, 2, '#38bdf8', 160)
rect(68, 18, 27, 10, 2, '#bae6fd', 140)
// 69: Pier wood planks
drawWoodFloor(69, '#9f7047', '#6c4829', '#8a5d36')
// 70: Park grass
fillTile(70, '#3a8c47')
rect(70, 4, 6, 2, 3, '#4da85c')
rect(70, 18, 12, 2, 4, '#2d7038')
rect(70, 10, 22, 2, 3, '#5ec26e')
rect(70, 26, 20, 2, 3, '#2d7038')
// 71: Park grass w/ brick flowers
fillTile(71, '#3a8c47')
rect(71, 6, 7, 4, 4, '#fac80a')
rect(71, 7, 8, 2, 2, '#ffffff')
rect(71, 21, 18, 4, 4, '#ef4444')
rect(71, 22, 19, 2, 2, '#fef08a')
// 72: Exhibition pedestal base
fillTile(72, '#cbd5e1')
rect(72, 2, 2, 28, 28, '#f8fafc')
rect(72, 4, 4, 24, 24, '#e2e8f0')
rect(72, 6, 6, 20, 20, '#0f172a', 25)
// 73: City micro-road intersection
fillTile(73, '#334155')
rect(73, 14, 14, 4, 4, '#fac80a')
rect(73, 0, 0, 2, 2, '#94a3b8')
rect(73, 30, 0, 2, 2, '#94a3b8')
rect(73, 0, 30, 2, 2, '#94a3b8')
rect(73, 30, 30, 2, 2, '#94a3b8')

// ── Row 5: Subtle corner-inlay portal pads & collision ───────────────────────
// Soft corner ticks + faint tint so pads read cleanly on real WorkAdventure
// without clashing against brick-club's pulsing rounded-rect zone highlight.
function drawSubtlePad(id, hex) {
  fillTile(id, '#000000', 0)
  rect(id, 3, 3, 26, 26, hex, 26)
  // 4 crisp 6px corner brackets
  rect(id, 2, 2, 6, 2, hex, 165)
  rect(id, 2, 2, 2, 6, hex, 165)
  rect(id, 24, 2, 6, 2, hex, 165)
  rect(id, 28, 2, 2, 6, hex, 165)
  rect(id, 2, 28, 6, 2, hex, 165)
  rect(id, 2, 24, 2, 6, hex, 165)
  rect(id, 24, 28, 6, 2, hex, 165)
  rect(id, 28, 24, 2, 6, hex, 165)
}
drawSubtlePad(80, '#fac80a') // Golden portal pad
drawSubtlePad(81, '#38bdf8') // Blue portal pad
drawSubtlePad(82, '#ef4444') // Red portal pad
drawSubtlePad(83, '#22c55e') // Green portal pad
drawSubtlePad(84, '#a855f7') // Purple portal pad
// 85: Top-down wall shadow overlay
fillTile(85, '#000000', 0)
for (let y = 0; y < 12; y++) {
  rect(85, 0, y, TILE, 1, '#05131d', Math.round(90 * (1 - y / 12)))
}
// 95: Collision marker tile (red semi-transparent in Tiled; hidden at runtime)
fillTile(95, '#ff0000', 0)

// ── Optional pixel-art tile overrides from `public/assets/collections/ClubTiles/` ──
// Replaces flat procedural base tiles with seamless pixel-art tiles prepared from
// `art/tiles-candidates-v2/` + `art/tiles-candidates-v3/` while keeping all tile
// IDs, dimensions (512x192, 16x6), and WorkAdventure collision marker (tile 95)
// 100% identical.
const CLUB_TILES_DIR = path.join(ROOT, 'public/assets/collections/ClubTiles')

function decodeRgbaPng(filePath) {
  const buf = fs.readFileSync(filePath)
  let offset = 8
  let width = 0
  let height = 0
  const idat = []
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset)
    const type = buf.toString('ascii', offset + 4, offset + 8)
    const data = buf.subarray(offset + 8, offset + 8 + length)
    offset += 12 + length
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') {
      break
    }
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const bpp = 4
  const stride = width * bpp
  const out = new Uint8Array(width * height * 4)
  const paeth = (a, b, c) => {
    const p = a + b - c
    const pa = Math.abs(p - a)
    const pb = Math.abs(p - b)
    const pc = Math.abs(p - c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
  }
  let pos = 0
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++]
    for (let x = 0; x < stride; x++) {
      const val = raw[pos++]
      const left = x >= bpp ? out[y * stride + x - bpp] : 0
      const up = y > 0 ? out[(y - 1) * stride + x] : 0
      const upLeft = y > 0 && x >= bpp ? out[(y - 1) * stride + x - bpp] : 0
      let recon = val
      if (filter === 1) recon = (val + left) & 0xff
      else if (filter === 2) recon = (val + up) & 0xff
      else if (filter === 3) recon = (val + ((left + up) >> 1)) & 0xff
      else if (filter === 4) recon = (val + paeth(left, up, upLeft)) & 0xff
      out[y * stride + x] = recon
    }
  }
  return { width, height, rgba: out }
}

function blitTilePng(tileId, filename, { compositeOver = false } = {}) {
  const full = path.join(CLUB_TILES_DIR, filename)
  if (!fs.existsSync(full)) return
  const img = decodeRgbaPng(full)
  const { ox, oy } = tileOrigin(tileId)
  for (let y = 0; y < Math.min(TILE, img.height); y++) {
    for (let x = 0; x < Math.min(TILE, img.width); x++) {
      const si = (y * img.width + x) * 4
      const rgba = [img.rgba[si], img.rgba[si + 1], img.rgba[si + 2], img.rgba[si + 3]]
      if (compositeOver) {
        setPx(ox + x, oy + y, rgba)
      } else {
        const di = ((oy + y) * W + (ox + x)) * 4
        pixels[di] = rgba[0]
        pixels[di + 1] = rgba[1]
        pixels[di + 2] = rgba[2]
        pixels[di + 3] = rgba[3]
      }
    }
  }
}

const TILE_OVERRIDES = [
  // Row 0: Bright Nordic floors & crimson-gold rug
  [0, 'birchPlank.png'],
  [1, 'birchPlankAlt.png'],
  [2, 'oakParquet.png'],
  [5, 'slateArcade.png'],
  [6, 'slateArcade.png'],
  [7, 'rugRedGold.png'],
  [8, 'rugRedGoldTop.png'],
  [12, 'limestoneFoyer.png'],
  [13, 'honeyParquet.png'],
  [14, 'arcadeTrim.png'],

  // Row 1: Unified 8x8 fine-stud baseplates
  [16, 'studYellow.png'],
  [17, 'studRed.png'],
  [18, 'studBlue.png'],
  [19, 'studGreen.png'],
  [21, 'studCoolGrey.png'],
  [25, 'studLightGrey.png'],

  // Row 2: Bright Nordic clubhouse & slate-blue arcade walls
  [32, 'wallClub.png'],
  [34, 'wallArcade.png'],
  [37, 'wallArcadeCornice.png'],
  [38, 'wallCap.png'],
  [40, 'wallArcadePanel.png'],
  [41, 'wallYellow.png'],
  [42, 'wallRed.png'],
  [44, 'wallClub.png'],
  [46, 'wallCap.png'],
  [47, 'wallArcadeCorner.png'],

  // Row 3: Transparent doorway lintels, 2-tile welcome mat, golden arrows, threshold, pier & rug trims
  [48, 'clubDoorwayLintel.png'],
  [49, 'arcadeDoorwayLintel.png'],
  [51, 'welcomeMatLeft.png'],
  [52, 'arrowUp.png'],
  [53, 'arrowRight.png'],
  [54, 'arrowDown.png'],
  [55, 'arrowLeft.png'],
  [57, 'threshV.png'],
  [59, 'welcomeMatRight.png'],
  [60, 'pierEastEdge.png'],
  [61, 'pierNorthTrim.png'],
  [62, 'rugRedGoldBottom.png'],
  [63, 'rugRedGoldLeft.png'],

  // Row 4: Asphalt finish line, roads, harbor water, pier & rug corner/right borders
  [64, 'checkered.png'],
  [65, 'roadH.png'],
  [66, 'roadV.png'],
  [67, 'waterA.png'],
  [68, 'waterB.png'],
  [69, 'pier.png'],
  [73, 'roadCross.png'],
  [74, 'rugRedGoldRight.png'],
  [75, 'rugRedGoldCornerTL.png'],
  [76, 'rugRedGoldCornerTR.png'],
  [77, 'rugRedGoldCornerBL.png'],
  [78, 'rugRedGoldCornerBR.png'],
]

for (const [id, file] of TILE_OVERRIDES) {
  blitTilePng(id, file)
}
// Draw sunlit clubhouse window centered over the plaster/wainscot wall background
blitTilePng(36, 'wallClub.png')
blitTilePng(36, 'windowClub.png', { compositeOver: true })

// ── PNG encoder (CRC32 + zlib deflate) ───────────────────────────────────────
const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  crcTable[n] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0)
ihdr.writeUInt32BE(H, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // RGBA
ihdr[10] = 0
ihdr[11] = 0
ihdr[12] = 0

const stride = W * 4
const raw = Buffer.alloc((stride + 1) * H)
for (let y = 0; y < H; y++) {
  raw[y * (stride + 1)] = 0 // filter type None
  raw.set(pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
])

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true })
fs.writeFileSync(OUT_FILE, png)
console.log(`Generated ${OUT_FILE} (${W}x${H}, ${png.length} bytes)`)
