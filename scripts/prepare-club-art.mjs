#!/usr/bin/env node
/**
 * Extracts selected orthogonal top-down pixel-art sprites from
 * `art/tiles-candidates-v2/sheet{1..4}/*.png` into tightly trimmed,
 * 32px-aligned transparent PNGs under `public/assets/collections/ClubArt/`.
 *
 * Requires ImageMagick (`magick`) on PATH:
 *   nix shell nixpkgs#imagemagick --command node scripts/prepare-club-art.mjs
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const ART_V2 = path.join(ROOT, 'art/tiles-candidates-v2')
const OUT = path.join(ROOT, 'public/assets/collections/ClubArt')
fs.mkdirSync(OUT, { recursive: true })

// Remove legacy v1 sprites before regenerating from v2
for (const f of fs.readdirSync(OUT)) {
  if (f.endsWith('.png')) fs.unlinkSync(path.join(OUT, f))
}

// [spriteKey, relPathUnderArtV2, targetW, targetH, padPx, gravity]
const ITEMS = [
  // Sheet 1 — Orthogonal LEGO building tables & hobby workbenches (64x64 = 2x2 tiles)
  ['BuildingTableTrays', 'sheet1/01-large-sorting-tray-building-table.png', 64, 64, 2, 'south'],
  ['BuildingTableRacer', 'sheet1/02-race-car-workshop-bench.png', 64, 64, 2, 'south'],
  ['BuildingTableSails', 'sheet1/03-boat-building-table.png', 64, 64, 2, 'south'],
  ['BuildingTableCity', 'sheet1/04-microscale-city-planning-table.png', 64, 64, 2, 'south'],
  ['PartsDrawerCabinet', 'sheet1/06-rainbow-parts-drawer-cabinet.png', 64, 64, 2, 'south'],
  ['InstructionTable', 'sheet1/09-instruction-and-drafting-table.png', 64, 64, 2, 'south'],
  ['ShowcaseCastle', 'sheet1/11-glass-cover-castle-showcase.png', 64, 64, 2, 'south'],
  ['ShowcaseTrain', 'sheet1/12-glass-cover-brick-train-showcase.png', 64, 64, 2, 'south'],
  ['StudioDualDesk', 'sheet1/15-corner-l-shaped-studio-desk.png', 64, 64, 2, 'south'],
  ['ReceptionDesk', 'sheet1/16-club-reception-and-registration-desk.png', 64, 64, 2, 'south'],

  // Sheet 2 — Orthogonal seating, brick poufs, espresso bar, lamp & plant
  ['CouchV2BlueDown', 'sheet2/01-blue-two-seat-sofa-facing-down.png', 64, 64, 2, 'south'],
  ['CouchV2RedDown', 'sheet2/03-red-two-seat-sofa-facing-down.png', 64, 64, 2, 'south'],
  ['CouchV2GreenDown', 'sheet2/04-green-two-seat-sofa-facing-down.png', 64, 64, 2, 'south'],
  ['PoufBrickRed', 'sheet2/07-red-2-2-brick-pouf.png', 32, 32, 2, 'center'],
  ['PoufBrickYellow', 'sheet2/08-yellow-2-2-brick-pouf.png', 32, 32, 2, 'center'],
  ['PoufBrickBlue', 'sheet2/09-blue-2-2-brick-pouf.png', 32, 32, 2, 'center'],
  ['ChairStool', 'sheet2/10-wooden-workshop-stool.png', 32, 32, 3, 'center'],
  ['ChairBeanbag', 'sheet2/12-teal-and-orange-beanbag.png', 32, 32, 2, 'center'],
  ['EspressoBar', 'sheet2/14-espresso-counter-bar.png', 64, 64, 2, 'south'],
  ['FloorLamp', 'sheet2/15-warm-floor-lamp.png', 32, 64, 2, 'south'],
  ['PlantMonstera', 'sheet2/16-monstera-in-terracotta-pot.png', 32, 64, 1, 'south'],

  // Sheet 3 — Bespoke game arcade cabinets, station kiosks & club props
  ['ArcadeRacer', 'sheet3/01-downhill-racing-arcade-cabinet.png', 64, 64, 2, 'south'],
  ['ArcadeSails', 'sheet3/02-sailboat-arcade-cabinet.png', 64, 64, 2, 'south'],
  ['ArcadeCity', 'sheet3/03-microscale-city-arcade-cabinet.png', 64, 64, 2, 'south'],
  ['RetroComputerDesk', 'sheet3/04-retro-computer-desk.png', 64, 64, 2, 'south'],
  ['TypewriterDesk', 'sheet3/05-member-typewriter-desk.png', 64, 64, 2, 'south'],
  ['NewspaperStand', 'sheet3/06-newspaper-and-pamphlet-stand.png', 64, 64, 2, 'south'],
  ['TrophyPedestal', 'sheet3/07-golden-brick-cup-trophy-pedestal.png', 32, 64, 2, 'south'],
  ['LegoBookshelf', 'sheet3/12-bookshelf-with-colorful-sets-and-binders.png', 64, 64, 2, 'south'],
  ['MemberBadgeKiosk', 'sheet3/13-member-badge-kiosk.png', 64, 64, 2, 'south'],
  ['MapTableFinland', 'sheet3/14-palikkakartta-map-table.png', 64, 64, 2, 'south'],
  ['CalendarKiosk', 'sheet3/15-palikkakalenteri-event-kiosk.png', 64, 64, 2, 'south'],
  ['BrickHearth', 'sheet3/16-clubhouse-brick-hearth.png', 64, 64, 2, 'south'],

  // Sheet 4 — Flat front-facing wall hangings & posters (32x32 = 1x1 north wall)
  ['BulletinBoard', 'sheet4/01-cork-bulletin-board.png', 32, 32, 1, 'center'],
  ['WallCalendar', 'sheet4/02-large-event-calendar.png', 32, 32, 1, 'center'],
  ['FramedCastle', 'sheet4/03-framed-brick-castle.png', 32, 32, 1, 'center'],
  ['FramedLighthouse', 'sheet4/04-framed-lighthouse-by-the-sea.png', 32, 32, 1, 'center'],
  ['PosterRacer', 'sheet4/05-framed-downhill-racer.png', 32, 32, 1, 'center'],
  ['PosterSails', 'sheet4/06-framed-sailboat-race.png', 32, 32, 1, 'center'],
  ['PosterCity', 'sheet4/07-framed-microscale-brick-city.png', 32, 32, 1, 'center'],
  ['ClubCrestBanner', 'sheet4/08-brick-club-crest-banner.png', 32, 32, 1, 'center'],
  ['ToolPegboard', 'sheet4/10-brick-tool-pegboard.png', 32, 32, 1, 'center'],
]

for (const [name, relPath, tw, th, pad, gravity] of ITEMS) {
  const src = path.join(ART_V2, relPath)
  const out = path.join(OUT, `${name}.png`)
  const innerW = tw - pad * 2
  const innerH = th - pad * 2

  execFileSync(
    'magick',
    [
      src,
      '-trim',
      '+repage',
      '-filter',
      'Box',
      '-resize',
      `${innerW}x${innerH}`,
      '-background',
      'none',
      '-gravity',
      gravity,
      '-extent',
      `${tw}x${th}`,
      '-define',
      'png:color-type=6',
      out,
    ],
    { stdio: 'inherit' },
  )
}

console.log(`Prepared ${ITEMS.length} orthogonal v2 ClubArt sprites in ${OUT}`)
