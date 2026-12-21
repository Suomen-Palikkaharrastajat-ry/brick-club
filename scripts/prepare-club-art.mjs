#!/usr/bin/env node
/**
 * Extracts selected orthogonal top-down pixel-art sprites from
 * `art/tiles-candidates-v2/`, `v3/`, `v4/`, and `v5/` into tightly
 * trimmed, 32px-aligned PNGs under:
 *   - `public/assets/collections/ClubArt/`   (furniture, kiosks, wall art)
 *   - `public/assets/collections/ClubTiles/` (seamless 32x32 room environment tiles & overlays)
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
const ART_V4 = path.join(ROOT, 'art/tiles-candidates-v4')
const ART_V5 = path.join(ROOT, 'art/tiles-candidates-v5')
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

  // Sheet 2 (v2) + Sheet 5 (v3) + Sheet 8 (v5) — Unified 1px-dark-outlined orthogonal seating & lounge props
  // Packed at true 2x1 (64x32) for sofas and 1x1 (32x32) for armchairs so every seat snaps to its ASCII tile!
  ['CouchV2BlueDown', ART_V2, 'sheet2/01-blue-two-seat-sofa-facing-down.png', 64, 32, 2, 'south', []],
  ['CouchV2RedDown', ART_V2, 'sheet2/03-red-two-seat-sofa-facing-down.png', 64, 32, 2, 'south', []],
  ['CouchV2GreenDown', ART_V2, 'sheet2/04-green-two-seat-sofa-facing-down.png', 64, 32, 2, 'south', []],
  ['CouchV3BlueUp', ART_V3, 'sheet5/01-blue-two-seat-sofa-facing-up.png', 64, 32, 2, 'south', []],
  ['CouchV3RedUp', ART_V3, 'sheet5/02-red-two-seat-sofa-facing-up.png', 64, 32, 2, 'south', []],
  ['CouchV5GreenUp', ART_V5, 'sheet8/01-green-two-seat-sofa-facing-up.png', 64, 32, 2, 'south', []],
  ['ArmchairV3RedRight', ART_V3, 'sheet5/03-red-cushion-armchair-facing-right.png', 32, 32, 1, 'south', []],
  ['ArmchairV3RedLeft', ART_V3, 'sheet5/03-red-cushion-armchair-facing-right.png', 32, 32, 1, 'south', ['-flop']],
  ['ArmchairV3BlueLeft', ART_V3, 'sheet5/04-blue-cushion-armchair-facing-left.png', 32, 32, 1, 'south', []],
  ['ArmchairV3BlueRight', ART_V3, 'sheet5/04-blue-cushion-armchair-facing-left.png', 32, 32, 1, 'south', ['-flop']],
  ['ArmchairV5GreenRight', ART_V5, 'sheet8/02-green-cushion-armchair-facing-right.png', 32, 32, 1, 'south', []],
  ['ArmchairV5GreenLeft', ART_V5, 'sheet8/02-green-cushion-armchair-facing-right.png', 32, 32, 1, 'south', ['-flop']],
  ['CoffeeTableMugs', ART_V5, 'sheet8/03-coffee-table-mugs-mini-build.png', 64, 32, 1, 'south', []],
  ['PoufBrickRed', ART_V2, 'sheet2/07-red-2-2-brick-pouf.png', 32, 32, 2, 'center', []],
  ['PoufBrickYellow', ART_V2, 'sheet2/08-yellow-2-2-brick-pouf.png', 32, 32, 2, 'center', []],
  ['PoufBrickBlue', ART_V2, 'sheet2/09-blue-2-2-brick-pouf.png', 32, 32, 2, 'center', []],
  ['ChairStool', ART_V2, 'sheet2/10-wooden-workshop-stool.png', 32, 32, 3, 'center', []],
  ['ChairBeanbag', ART_V2, 'sheet2/12-teal-and-orange-beanbag.png', 32, 32, 2, 'center', []],
  ['EspressoBar', ART_V2, 'sheet2/14-espresso-counter-bar.png', 64, 64, 2, 'south', []],
  ['FloorLamp', ART_V2, 'sheet2/15-warm-floor-lamp.png', 32, 64, 2, 'south', []],
  ['PlantMonstera', ART_V2, 'sheet2/16-monstera-in-terracotta-pot.png', 32, 64, 1, 'south', []],

  // Sheet 5 (v3) + Sheet 8 (v5) textless kiosks, cabinets, trophy, harbor & workshop props + Sheet 3 (v2) stations
  ['ArcadeRacer', ART_V3, 'sheet5/05-downhill-racing-arcade-cabinet.png', 64, 64, 2, 'south', []],
  ['ArcadeSails', ART_V3, 'sheet5/06-sailboat-arcade-cabinet.png', 64, 64, 2, 'south', []],
  ['ArcadeCity', ART_V3, 'sheet5/07-brick-city-arcade-cabinet.png', 64, 64, 2, 'south', []],
  ['NewspaperStand', ART_V3, 'sheet5/08-wooden-newspaper-and-pamphlet-rack.png', 64, 64, 2, 'south', []],
  ['RetroComputerDesk', ART_V2, 'sheet3/04-retro-computer-desk.png', 64, 64, 2, 'south', []],
  ['TypewriterDesk', ART_V2, 'sheet3/05-member-typewriter-desk.png', 64, 64, 2, 'south', []],
  ['TrophyPedestal', ART_V5, 'sheet8/10-trophy-pedestal-textless.png', 32, 64, 2, 'south', []],
  ['LegoBookshelf', ART_V2, 'sheet3/12-bookshelf-with-colorful-sets-and-binders.png', 64, 64, 2, 'south', []],
  ['MemberBadgeKiosk', ART_V5, 'sheet8/09-member-badge-kiosk-textless.png', 64, 64, 2, 'south', []],
  ['MapTableFinland', ART_V2, 'sheet3/14-palikkakartta-map-table.png', 64, 64, 2, 'south', []],
  ['CalendarKiosk', ART_V5, 'sheet8/08-calendar-kiosk-textless.png', 64, 64, 2, 'south', []],
  ['MicrofilmReader', ART_V5, 'extra/microfilm-reader-desk.png', 64, 64, 2, 'south', []],
  ['RetroTvConsole', ART_V5, 'extra/retro-tv-console.png', 64, 64, 2, 'south', []],
  ['BrickHearth', ART_V2, 'sheet3/16-clubhouse-brick-hearth.png', 64, 64, 2, 'south', []],
  ['ClubClock', ART_V5, 'sheet8/11-clubhouse-wall-clock.png', 32, 32, 2, 'center', []],
  ['HarborBollard', ART_V5, 'sheet8/14-harbor-mooring-bollard.png', 32, 32, 2, 'south', []],
  ['HarborBuoy', ART_V5, 'sheet8/15-harbor-racing-buoy.png', 32, 32, 2, 'center', []],
  ['BrickCrates', ART_V5, 'sheet8/16-brick-storage-crates.png', 32, 32, 1, 'south', []],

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

// Seamless 32x32 bright Nordic environment tiles & transparent overlays
// (v4 sheet6 + v5 sheet7/sheet8 + v2 sunlit window) for `club-tiles.png`.
const TILE_ITEMS = [
  // v4 sheet6 — Bright Nordic base surfaces
  ['birchPlank', ART_V4, 'sheet6/01-birch-plank-floor.png', []],
  ['oakParquet', ART_V4, 'sheet6/02-oak-basketweave-parquet.png', []],
  ['limestoneFoyer', ART_V4, 'sheet6/03-limestone-terrazzo-foyer.png', []],
  ['honeyParquet', ART_V4, 'sheet6/04-honey-amber-study-parquet.png', []],
  ['slateArcade', ART_V4, 'sheet6/05-blue-grey-arcade-floor.png', []],
  ['arcadeTrim', ART_V4, 'sheet6/06-steel-blue-arcade-trim.png', []],
  ['rugRedGold', ART_V4, 'sheet6/07-crimson-gold-lounge-rug.png', []],
  ['pier', ART_V4, 'sheet6/08-sunlit-driftwood-pier.png', []],
  ['waterA', ART_V4, 'sheet6/09-azure-harbor-water.png', []],
  ['waterB', ART_V4, 'sheet6/09-azure-harbor-water.png', ['-flop']],
  ['roadH', ART_V4, 'sheet6/10-slate-asphalt-road.png', []],
  ['roadV', ART_V4, 'sheet6/10-slate-asphalt-road.png', ['-rotate', '90']],
  ['wallClub', ART_V4, 'sheet6/11-cream-plaster-birch-wainscot.png', []],
  ['wallArcade', ART_V4, 'sheet6/12-slate-blue-arcade-wall.png', []],
  ['wallCap', ART_V4, 'sheet6/13-honey-cornice-molding.png', []],
  ['studCoolGrey', ART_V4, 'sheet6/14-cool-grey-stud-baseplate.png', []],
  ['studGreen', ART_V4, 'sheet6/16-grass-green-stud-baseplate.png', []],
  ['windowClub', ART_V2, 'sheet4/11-sunlit-clubhouse-window.png', ['-trim', '+repage']],

  // v5 sheet7 — Matching 8x8 stud baseplates, rug borders, road/pier transitions, Nordic walls & birch alt
  ['studYellow', ART_V5, 'sheet7/01-yellow-stud-baseplate.png', []],
  ['studBlue', ART_V5, 'sheet7/02-blue-stud-baseplate.png', []],
  ['studLightGrey', ART_V5, 'sheet7/03-light-grey-stud-baseplate.png', []],
  ['studRed', ART_V5, 'sheet7/04-red-stud-baseplate.png', []],
  ['rugRedGoldTop', ART_V5, 'sheet7/05-rug-red-gold-top-border.png', []],
  ['rugRedGoldBottom', ART_V5, 'sheet7/05-rug-red-gold-top-border.png', ['-flip']],
  ['rugRedGoldLeft', ART_V5, 'sheet7/05-rug-red-gold-top-border.png', ['-rotate', '270']],
  ['rugRedGoldRight', ART_V5, 'sheet7/05-rug-red-gold-top-border.png', ['-rotate', '90']],
  ['rugRedGoldCornerTL', ART_V5, 'sheet7/06-rug-red-gold-corner.png', []],
  ['rugRedGoldCornerTR', ART_V5, 'sheet7/06-rug-red-gold-corner.png', ['-flop']],
  ['rugRedGoldCornerBL', ART_V5, 'sheet7/06-rug-red-gold-corner.png', ['-flip']],
  ['rugRedGoldCornerBR', ART_V5, 'sheet7/06-rug-red-gold-corner.png', ['-rotate', '180']],
  ['roadCross', ART_V5, 'sheet7/07-slate-asphalt-road-intersection.png', []],
  ['checkered', ART_V5, 'sheet7/08-asphalt-checkered-finish-line.png', []],
  ['pierEastEdge', ART_V5, 'sheet7/09-pier-to-water-east-edge.png', []],
  ['pierNorthTrim', ART_V5, 'sheet7/10-pier-north-trim-beam.png', []],
  ['wallArcadeCornice', ART_V5, 'sheet7/11-slate-blue-arcade-cornice.png', []],
  ['wallArcadeCorner', ART_V5, 'sheet7/12-slate-blue-arcade-wall-corner.png', []],
  ['wallArcadePanel', ART_V5, 'sheet7/13-arcade-illuminated-brick-panel.png', []],
  ['wallYellow', ART_V5, 'sheet7/14-wall-club-yellow-brick-pillar.png', []],
  ['wallRed', ART_V5, 'sheet7/15-wall-club-red-brick-pillar.png', []],
  ['birchPlankAlt', ART_V5, 'sheet7/16-birch-plank-floor-alt.png', []],

  // v5 sheet8 — Transparent doorway overlays & golden floor arrows
  // (2-tile welcome mat is composited separately below with our smiling brick-head logo!)
  ['threshV', ART_V5, 'sheet8/06-door-threshold-vertical.png', []],
  ['clubDoorwayLintel', ART_V5, 'sheet8/12-club-doorway-lintel.png', []],
  ['arcadeDoorwayLintel', ART_V5, 'sheet8/13-arcade-doorway-lintel.png', []],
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

// Golden floor chevron arrows (centered 22x22 inside 32x32 transparent tile, rotated for all 4 directions)
const ARROW_SRC = path.join(ART_V5, 'sheet8/07-floor-arrow-right.png')
for (const [name, deg] of [
  ['arrowRight', 0],
  ['arrowDown', 90],
  ['arrowLeft', 180],
  ['arrowUp', 270],
]) {
  const out = path.join(OUT_TILES, `${name}.png`)
  execFileSync(
    'magick',
    [
      ARROW_SRC,
      ...(deg ? ['-rotate', String(deg)] : []),
      '-trim',
      '+repage',
      '-filter',
      'Box',
      '-resize',
      '20x20',
      '-background',
      'none',
      '-gravity',
      'center',
      '-extent',
      '32x32',
      '-define',
      'png:color-type=6',
      out,
    ],
    { stdio: 'inherit' },
  )
}

// 2-tile lobby welcome mat with Suomen Palikkaharrastajat smiling brick-head logo
// printed cleanly onto the center of the woven crimson mat.
const MAT_LEFT_SRC = path.join(ART_V5, 'sheet8/04-welcome-mat-left.png')
const MAT_RIGHT_SRC = path.join(ART_V5, 'sheet8/05-welcome-mat-right.png')
const CLUB_LOGO_SRC = path.join(ROOT, 'public/icon-192.png')
const MAT_JOINED_TMP = path.join(OUT_TILES, '_welcomeMatJoined.png')

execFileSync(
  'magick',
  [
    // Join left + right halves (256x128) and replace center 2x2 brick with woven crimson patch
    '(',
    MAT_LEFT_SRC,
    MAT_RIGHT_SRC,
    '+append',
    ')',
    '(',
    '+clone',
    '-crop', '56x58+50+38',
    '+repage',
    ')',
    '-geometry', '+100+38',
    '-compose', 'Over',
    '-composite',
    // Downscale mat cleanly to exact 64x32 (2x1 tiles)
    '-filter', 'Box',
    '-resize', '64x32!',
    // Print our smiling brick-head logo sharply in the center of the crimson mat
    '(',
    CLUB_LOGO_SRC,
    '-trim', '+repage',
    '-filter', 'Box',
    '-resize', '16x16',
    ')',
    '-gravity', 'center',
    '-geometry', '+0+1',
    '-compose', 'Over',
    '-composite',
    '-define', 'png:color-type=6',
    MAT_JOINED_TMP,
  ],
  { stdio: 'inherit' },
)

for (const [name, cropGeom] of [
  ['welcomeMatLeft', '32x32+0+0'],
  ['welcomeMatRight', '32x32+32+0'],
]) {
  execFileSync(
    'magick',
    [
      MAT_JOINED_TMP,
      '-crop', cropGeom,
      '+repage',
      '-define', 'png:color-type=6',
      path.join(OUT_TILES, `${name}.png`),
    ],
    { stdio: 'inherit' },
  )
}
fs.unlinkSync(MAT_JOINED_TMP)

console.log(
  `Prepared ${ART_ITEMS.length} ClubArt sprites and ${TILE_ITEMS.length + 6} ClubTiles environment tiles.`,
)
