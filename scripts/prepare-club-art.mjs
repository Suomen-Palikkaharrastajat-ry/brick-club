#!/usr/bin/env node
/**
 * Extracts selected orthogonal top-down pixel-art sprites from
 * `art/tiles-candidates-v2/` and `art/tiles-candidates-v3/` into tightly
 * trimmed, 32px-aligned PNGs under:
 *   - `public/assets/collections/ClubArt/`   (furniture, kiosks, wall art)
 *   - `public/assets/collections/ClubTiles/` (seamless 32x32 room environment tiles)
 *
 * Requires ImageMagick (`magick`) on PATH:
 *   nix shell nixpkgs#imagemagick --command node scripts/prepare-club-art.mjs
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const ART_V2 = path.join(ROOT, 'art/tiles-candidates-v2')
const ART_V3 = path.join(ROOT, 'art/tiles-candidates-v3')
const OUT_ART = path.join(ROOT, 'public/assets/collections/ClubArt')
const OUT_TILES = path.join(ROOT, 'public/assets/collections/ClubTiles')
fs.mkdirSync(OUT_ART, { recursive: true })
fs.mkdirSync(OUT_TILES, { recursive: true })

for (const dir of [OUT_ART, OUT_TILES]) {
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith('.png')) fs.unlinkSync(path.join(dir, f))
  }
}

// [spriteKey, rootDir, relPath, targetW, targetH, padPx, gravity, extraArgs]
const ART_ITEMS = [
  // Sheet 1 (v2) — Orthogonal LEGO building tables & hobby workbenches (64x64 = 2x2 tiles)
  ['BuildingTableTrays', ART_V2, 'sheet1/01-large-sorting-tray-building-table.png', 64, 64, 2, 'south', []],
  ['BuildingTableRacer', ART_V2, 'sheet1/02-race-car-workshop-bench.png', 64, 64, 2, 'south', []],
  ['BuildingTableSails', ART_V2, 'sheet1/03-boat-building-table.png', 64, 64, 2, 'south', []],
  ['BuildingTableCity', ART_V2, 'sheet1/04-microscale-city-planning-table.png', 64, 64, 2, 'south', []],
  ['PartsDrawerCabinet', ART_V2, 'sheet1/06-rainbow-parts-drawer-cabinet.png', 64, 64, 2, 'south', []],
  ['InstructionTable', ART_V2, 'sheet1/09-instruction-and-drafting-table.png', 64, 64, 2, 'south', []],
  ['ShowcaseCastle', ART_V2, 'sheet1/11-glass-cover-castle-showcase.png', 64, 64, 2, 'south', []],
  ['ShowcaseTrain', ART_V2, 'sheet1/12-glass-cover-brick-train-showcase.png', 64, 64, 2, 'south', []],
  ['StudioDualDesk', ART_V2, 'sheet1/15-corner-l-shaped-studio-desk.png', 64, 64, 2, 'south', []],
  ['ReceptionDesk', ART_V2, 'sheet1/16-club-reception-and-registration-desk.png', 64, 64, 2, 'south', []],

  // Sheet 2 (v2) + Sheet 5 (v3) — Unified 1px-dark-outlined orthogonal seating & lounge props
  ['CouchV2BlueDown', ART_V2, 'sheet2/01-blue-two-seat-sofa-facing-down.png', 64, 64, 2, 'south', []],
  ['CouchV2RedDown', ART_V2, 'sheet2/03-red-two-seat-sofa-facing-down.png', 64, 64, 2, 'south', []],
  ['CouchV2GreenDown', ART_V2, 'sheet2/04-green-two-seat-sofa-facing-down.png', 64, 64, 2, 'south', []],
  ['CouchV3BlueUp', ART_V3, 'sheet5/01-blue-two-seat-sofa-facing-up.png', 64, 32, 2, 'south', []],
  ['CouchV3RedUp', ART_V3, 'sheet5/02-red-two-seat-sofa-facing-up.png', 64, 32, 2, 'south', []],
  ['ArmchairV3RedRight', ART_V3, 'sheet5/03-red-cushion-armchair-facing-right.png', 32, 64, 1, 'south', []],
  ['ArmchairV3RedLeft', ART_V3, 'sheet5/03-red-cushion-armchair-facing-right.png', 32, 64, 1, 'south', ['-flop']],
  ['ArmchairV3BlueLeft', ART_V3, 'sheet5/04-blue-cushion-armchair-facing-left.png', 32, 64, 1, 'south', []],
  ['ArmchairV3BlueRight', ART_V3, 'sheet5/04-blue-cushion-armchair-facing-left.png', 32, 64, 1, 'south', ['-flop']],
  ['PoufBrickRed', ART_V2, 'sheet2/07-red-2-2-brick-pouf.png', 32, 32, 2, 'center', []],
  ['PoufBrickYellow', ART_V2, 'sheet2/08-yellow-2-2-brick-pouf.png', 32, 32, 2, 'center', []],
  ['PoufBrickBlue', ART_V2, 'sheet2/09-blue-2-2-brick-pouf.png', 32, 32, 2, 'center', []],
  ['ChairStool', ART_V2, 'sheet2/10-wooden-workshop-stool.png', 32, 32, 3, 'center', []],
  ['ChairBeanbag', ART_V2, 'sheet2/12-teal-and-orange-beanbag.png', 32, 32, 2, 'center', []],
  ['EspressoBar', ART_V2, 'sheet2/14-espresso-counter-bar.png', 64, 64, 2, 'south', []],
  ['FloorLamp', ART_V2, 'sheet2/15-warm-floor-lamp.png', 32, 64, 2, 'south', []],
  ['PlantMonstera', ART_V2, 'sheet2/16-monstera-in-terracotta-pot.png', 32, 64, 1, 'south', []],

  // Sheet 5 (v3) textless arcade cabinets & newspaper rack + Sheet 3 (v2) stations
  ['ArcadeRacer', ART_V3, 'sheet5/05-downhill-racing-arcade-cabinet.png', 64, 64, 2, 'south', []],
  ['ArcadeSails', ART_V3, 'sheet5/06-sailboat-arcade-cabinet.png', 64, 64, 2, 'south', []],
  ['ArcadeCity', ART_V3, 'sheet5/07-brick-city-arcade-cabinet.png', 64, 64, 2, 'south', []],
  ['NewspaperStand', ART_V3, 'sheet5/08-wooden-newspaper-and-pamphlet-rack.png', 64, 64, 2, 'south', []],
  ['RetroComputerDesk', ART_V2, 'sheet3/04-retro-computer-desk.png', 64, 64, 2, 'south', []],
  ['TypewriterDesk', ART_V2, 'sheet3/05-member-typewriter-desk.png', 64, 64, 2, 'south', []],
  ['TrophyPedestal', ART_V2, 'sheet3/07-golden-brick-cup-trophy-pedestal.png', 32, 64, 2, 'south', []],
  ['LegoBookshelf', ART_V2, 'sheet3/12-bookshelf-with-colorful-sets-and-binders.png', 64, 64, 2, 'south', []],
  ['MemberBadgeKiosk', ART_V2, 'sheet3/13-member-badge-kiosk.png', 64, 64, 2, 'south', []],
  ['MapTableFinland', ART_V2, 'sheet3/14-palikkakartta-map-table.png', 64, 64, 2, 'south', []],
  ['CalendarKiosk', ART_V2, 'sheet3/15-palikkakalenteri-event-kiosk.png', 64, 64, 2, 'south', []],
  ['BrickHearth', ART_V2, 'sheet3/16-clubhouse-brick-hearth.png', 64, 64, 2, 'south', []],

  // Sheet 4 (v2) — Flat front-facing wall hangings & posters (32x32 = 1x1 north wall)
  ['BulletinBoard', ART_V2, 'sheet4/01-cork-bulletin-board.png', 32, 32, 1, 'center', []],
  ['WallCalendar', ART_V2, 'sheet4/02-large-event-calendar.png', 32, 32, 1, 'center', []],
  ['FramedCastle', ART_V2, 'sheet4/03-framed-brick-castle.png', 32, 32, 1, 'center', []],
  ['FramedLighthouse', ART_V2, 'sheet4/04-framed-lighthouse-by-the-sea.png', 32, 32, 1, 'center', []],
  ['PosterRacer', ART_V2, 'sheet4/05-framed-downhill-racer.png', 32, 32, 1, 'center', []],
  ['PosterSails', ART_V2, 'sheet4/06-framed-sailboat-race.png', 32, 32, 1, 'center', []],
  ['PosterCity', ART_V2, 'sheet4/07-framed-microscale-brick-city.png', 32, 32, 1, 'center', []],
  ['ClubCrestBanner', ART_V2, 'sheet4/08-brick-club-crest-banner.png', 32, 32, 1, 'center', []],
  ['ToolPegboard', ART_V2, 'sheet4/10-brick-tool-pegboard.png', 32, 32, 1, 'center', []],
]

for (const [name, rootDir, relPath, tw, th, pad, gravity, extraArgs] of ART_ITEMS) {
  const src = path.join(rootDir, relPath)
  const out = path.join(OUT_ART, `${name}.png`)
  const innerW = tw - pad * 2
  const innerH = th - pad * 2

  execFileSync(
    'magick',
    [
      src,
      ...extraArgs,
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

// Clean garbled/English header text strips on CalendarKiosk and MemberBadgeKiosk
// with crisp textless pixel-art accents in matching colors.
execFileSync(
  'magick',
  [
    path.join(OUT_ART, 'CalendarKiosk.png'),
    '-fill', '#a9412e',
    '-draw', 'rectangle 10,8 53,16',
    '-fill', '#fac80a',
    '-draw', 'rectangle 24,10 27,13 rectangle 30,10 33,13 rectangle 36,10 39,13',
    '-define', 'png:color-type=6',
    path.join(OUT_ART, 'CalendarKiosk.png'),
  ],
  { stdio: 'inherit' },
)

execFileSync(
  'magick',
  [
    path.join(OUT_ART, 'MemberBadgeKiosk.png'),
    '-fill', '#22447d',
    '-draw', 'rectangle 11,8 52,16',
    '-fill', '#fac80a',
    '-draw', 'rectangle 28,9 35,15',
    '-fill', '#f59e0b',
    '-draw', 'rectangle 29,10 31,11 rectangle 32,10 34,11',
    '-define', 'png:color-type=6',
    path.join(OUT_ART, 'MemberBadgeKiosk.png'),
  ],
  { stdio: 'inherit' },
)

// Seamless 32x32 environment tiles (from v2 sheet4 + v3 sheet5) for club-tiles.png
// Note: v2 sheet4 swatches have a green outer margin that must be flood-trimmed
// before scaling to full-bleed 32x32; v3 sheet5 tiles are already full-bleed.
const TRIM_GREEN_BORDER = [
  '-alpha',
  'set',
  '-fuzz',
  '18%',
  '-fill',
  'none',
  '-draw',
  'color 0,0 floodfill',
  '-draw',
  'color 127,0 floodfill',
  '-draw',
  'color 0,127 floodfill',
  '-draw',
  'color 127,127 floodfill',
  '-trim',
  '+repage',
  '-shave',
  '3x3',
  '-alpha',
  'off',
]

const TILE_ITEMS = [
  ['oakParquet', ART_V2, 'sheet4/13-seamless-oak-parquet-tile.png', TRIM_GREEN_BORDER],
  ['honeyParquet', ART_V3, 'sheet5/12-dark-honey-parquet-floor.png', []],
  ['slateArcade', ART_V2, 'sheet4/14-seamless-dark-slate-arcade-tile.png', TRIM_GREEN_BORDER],
  ['rugRedGold', ART_V2, 'sheet4/15-seamless-red-and-gold-lounge-rug-tile.png', TRIM_GREEN_BORDER],
  ['wallClub', ART_V3, 'sheet5/09-cream-wall-with-wood-wainscot.png', []],
  ['wallArcade', ART_V3, 'sheet5/10-navy-arcade-wall-with-accent-strip.png', []],
  ['wallCap', ART_V3, 'sheet5/11-wooden-wall-cornice.png', []],
  ['windowClub', ART_V2, 'sheet4/11-sunlit-clubhouse-window.png', ['-trim', '+repage']],
  ['roadH', ART_V3, 'sheet5/13-asphalt-road-with-dashed-yellow-line.png', []],
  ['roadV', ART_V3, 'sheet5/13-asphalt-road-with-dashed-yellow-line.png', ['-rotate', '90']],
  ['pier', ART_V3, 'sheet5/14-weathered-harbor-pier-planks.png', []],
  ['waterA', ART_V3, 'sheet5/15-sparkling-blue-harbor-water.png', []],
  ['waterB', ART_V3, 'sheet5/15-sparkling-blue-harbor-water.png', ['-flop']],
  ['studDark', ART_V3, 'sheet5/16-dark-grey-2-2-stud-baseplate.png', []],
]

for (const [name, rootDir, relPath, extraArgs] of TILE_ITEMS) {
  const src = path.join(rootDir, relPath)
  const out = path.join(OUT_TILES, `${name}.png`)
  execFileSync(
    'magick',
    [
      src,
      ...extraArgs,
      '-filter',
      'Box',
      '-resize',
      '32x32!',
      '-define',
      'png:color-type=6',
      out,
    ],
    { stdio: 'inherit' },
  )
}

console.log(
  `Prepared ${ART_ITEMS.length} ClubArt sprites and ${TILE_ITEMS.length} ClubTiles environment tiles.`,
)
