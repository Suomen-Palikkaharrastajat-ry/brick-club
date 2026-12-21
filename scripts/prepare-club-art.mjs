#!/usr/bin/env node
/**
 * Extracts selected pixel-art candidates from `art/tiles-candidates/` concept
 * sheets into tightly trimmed, exterior-floodfill-transparent 32px-aligned PNGs
 * under `public/assets/collections/ClubArt/`.
 *
 * Requires ImageMagick (`magick`) on PATH, e.g.:
 *   nix shell nixpkgs#imagemagick --command node scripts/prepare-club-art.mjs
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const ART = path.join(ROOT, 'art/tiles-candidates')
const OUT = path.join(ROOT, 'public/assets/collections/ClubArt')
fs.mkdirSync(OUT, { recursive: true })

const CELL = 500
const INSET = 12
const CROP = 476

// [spriteKey, sheetFile, gridIndex0..15, targetW, targetH, padPx]
const ITEMS = [
  ['BuildingTableTrays', 'furniture-sheet.jpg', 0, 64, 64, 2],
  ['BuildingTableBins', 'furniture-sheet.jpg', 1, 64, 64, 2],
  ['BuildingTableCompact', 'furniture-sheet.jpg', 2, 64, 64, 4],
  ['BuildingTableDrawers', 'furniture-sheet.jpg', 3, 64, 64, 3],
  ['RoundGameTable', 'furniture-sheet.jpg', 9, 64, 64, 3],
  ['CoffeeNewspaperTable', 'furniture-sheet.jpg', 10, 64, 64, 4],
  ['NewspaperStand', 'furniture-sheet.jpg', 11, 32, 64, 2],
  ['FloorLamp', 'furniture-sheet.jpg', 14, 32, 64, 2],
  ['BulletinBoard', 'decor-sheet.jpg', 0, 32, 32, 1],
  ['WallCalendar', 'decor-sheet.jpg', 1, 32, 32, 1],
  ['FramedCastle', 'decor-sheet.jpg', 2, 32, 32, 1],
  ['FramedLighthouse', 'decor-sheet.jpg', 3, 32, 32, 1],
  ['FramedCity', 'decor-sheet.jpg', 4, 32, 32, 1],
  ['FramedBoat', 'decor-sheet.jpg', 5, 32, 32, 1],
  ['PosterRacer', 'decor-sheet.jpg', 8, 32, 32, 1],
  ['PosterSails', 'decor-sheet.jpg', 9, 32, 32, 1],
  ['PosterCity', 'decor-sheet.jpg', 10, 32, 32, 1],
  ['PosterSandbox', 'decor-sheet.jpg', 11, 32, 32, 1],
  ['PosterCarWorkshop', 'decor-sheet.jpg', 12, 32, 32, 1],
  ['PosterBoatWaves', 'decor-sheet.jpg', 13, 32, 32, 1],
  ['ArcadeCabinet', 'decor-sheet.jpg', 14, 32, 64, 2],
  ['PosterClubhouse', 'decor-sheet.jpg', 15, 32, 32, 1],
]

for (const [name, sheetFile, index, tw, th, pad] of ITEMS) {
  const src = path.join(ART, sheetFile)
  const col = index % 4
  const row = Math.floor(index / 4)
  const x = col * CELL + INSET
  const y = row * CELL + INSET
  const out = path.join(OUT, `${name}.png`)
  const innerW = tw - pad * 2
  const innerH = th - pad * 2

  execFileSync(
    'magick',
    [
      src,
      '-crop',
      `${CROP}x${CROP}+${x}+${y}`,
      '+repage',
      '-alpha',
      'set',
      '-fuzz',
      '10%',
      '-fill',
      'none',
      '-draw',
      'color 0,0 floodfill',
      '-draw',
      `color ${CROP - 1},0 floodfill`,
      '-draw',
      `color 0,${CROP - 1} floodfill`,
      '-draw',
      `color ${CROP - 1},${CROP - 1} floodfill`,
      '-trim',
      '+repage',
      '-filter',
      'Box',
      '-resize',
      `${innerW}x${innerH}`,
      '-background',
      'none',
      '-gravity',
      'south',
      '-extent',
      `${tw}x${th}`,
      '-define',
      'png:color-type=6',
      out,
    ],
    { stdio: 'inherit' },
  )
}

console.log(`Prepared ${ITEMS.length} ClubArt sprites in ${OUT}`)
