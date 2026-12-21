#!/usr/bin/env node
/**
 * Generates the 3 connected WorkAdventure-compatible Tiled JSON (.tmj) rooms
 * directly from the ADOM-like ASCII floorplans in `maps/clubrooms.md`:
 *   - public/maps/main-hall.tmj (28x20) — Pääsali (Ajankohtaiset)
 *   - public/maps/arcade.tmj    (30x18) — Pelisali (Pelit + Rakentelupöydät)
 *   - public/maps/members.tmj   (26x18) — Jäsentila (Jäsenille)
 *
 * Follows every official WorkAdventure map rule so the exact same `.tmj` files
 * run both in `brick-club` and on real `play.workadventu.re` events:
 *   - Embedded tilesets only (`club-tiles` firstgid 1, `club-furniture` firstgid 97)
 *   - `start` tilelayer + named `startLayer: true` entry tilelayers
 *   - `exit-to-<target>` tilelayers with `exitUrl` property
 *   - `furniture` / `furnitureTop` tilelayers (no ignored `props` objectgroup)
 *   - `collisions` tilelayer using GID 96 (`collides: true`)
 *   - Compulsory `floorLayer` objectgroup with WorkAdventure `area` objects
 *   - `abovePlayer` tilelayer above `floorLayer`
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  deriveStationZone,
  findGlyphBlocks,
  findGlyphCells,
  parseClubroomsMarkdown,
} from './ascii-map-parser.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const ASCII_SOURCE = path.join(ROOT, 'maps/clubrooms.md')
const OUT_DIR = path.join(ROOT, 'public/maps')
const FURN_META = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, 'furniture-atlas-meta.json'), 'utf8'),
)

const T = 32
const COLLIDE_GID = 96 // local id 95 + firstgid 1
const FURN_FIRSTGID = 97
const OPEN_WEBSITE_POLICY =
  'fullscreen; clipboard-read; clipboard-write; accelerometer; gyroscope; magnetometer; gamepad; camera'

const GID = {
  woodA: 1,
  woodB: 2,
  woodDark: 3,
  stoneA: 4,
  stoneB: 5,
  slateA: 6,
  slateB: 7,
  carpetRed: 8,
  carpetGold: 9,
  carpetBlue: 10,
  feltGreen: 11,
  cream: 12,
  foyerStone: 13,
  honeyWood: 14,
  arcadeBorder: 15,
  slatePlain: 16,

  studYellow: 17,
  studRed: 18,
  studBlue: 19,
  studGreen: 20,
  studWhite: 21,
  studDark: 22,
  studOrange: 23,
  studTeal: 24,
  studPurple: 25,
  studLightGrey: 26,
  studDarkGrey: 27,

  wallClub: 33,
  wallClubShade: 34,
  wallArcade: 35,
  wallGallery: 36,
  windowClub: 37,
  wallDarkHeader: 38,
  wallCap: 39,
  windowGallery: 40,
  wallArcadePanel: 41,
  wallYellow: 42,
  wallRed: 43,
  wallBlue: 44,
  wallWainscot: 45,
  wallGalleryDark: 46,
  wallCorner: 47,
  wallArcadeCorner: 48,

  archLeft: 49,
  clubLintel: 49,
  archMid: 50,
  arcadeLintel: 50,
  archRight: 51,
  welcomeMat: 52,
  welcomeMatLeft: 52,
  arrowUp: 53,
  arrowRight: 54,
  arrowDown: 55,
  arrowLeft: 56,
  threshH: 57,
  threshV: 58,
  threshStoneH: 59,
  welcomeMatRight: 60,
  pierEastEdge: 61,
  pierNorthTrim: 62,
  rugRedGoldBottom: 63,
  rugRedGoldLeft: 64,

  checkered: 65,
  roadH: 66,
  roadV: 67,
  waterA: 68,
  waterB: 69,
  pier: 70,
  grass: 71,
  flowers: 72,
  pedestal: 73,
  roadCross: 74,
  rugRedGoldRight: 75,
  rugRedGoldCornerTL: 76,
  rugRedGoldCornerTR: 77,
  rugRedGoldCornerBL: 78,
  rugRedGoldCornerBR: 79,

  padYellow: 81,
  padBlue: 82,
  padRed: 83,
  padGreen: 84,
  padPurple: 85,
  wallShadow: 86,
}

function grid(w, h, fill = 0) {
  return new Array(w * h).fill(fill)
}

function set(arr, w, x, y, v) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  if (ix >= 0 && iy >= 0 && ix < w && iy < arr.length / w) {
    arr[iy * w + ix] = v
  }
}

function fillRect(arr, w, x, y, rw, rh, fnOrVal) {
  for (let dy = 0; dy < rh; dy++) {
    for (let dx = 0; dx < rw; dx++) {
      const val = typeof fnOrVal === 'function' ? fnOrVal(x + dx, y + dy) : fnOrVal
      set(arr, w, x + dx, y + dy, val)
    }
  }
}

function stampFurniture(layerArr, w, spriteKey, tileX, tileY) {
  const entry = FURN_META.sprites[spriteKey]
  if (!entry) {
    throw new Error(`Unknown furniture sprite key: ${spriteKey}`)
  }
  for (let dy = 0; dy < entry.tilesH; dy++) {
    for (let dx = 0; dx < entry.tilesW; dx++) {
      const localId = (entry.tileRow + dy) * FURN_META.columns + (entry.tileCol + dx)
      set(layerArr, w, tileX + dx, tileY + dy, FURN_FIRSTGID + localId)
    }
  }
}

/**
 * Splits a tall (>= 2 rows) sprite across `abovePlayer` (top row, `dy === 0`)
 * and `furniture` (lower rows, `dy >= 1`) so avatars walking immediately behind
 * building tables, lamps, monstera leaves, or trophies tuck naturally behind them.
 */
function stampFurnitureSplit(baseLayer, aboveLayer, w, spriteKey, tileX, tileY) {
  const entry = FURN_META.sprites[spriteKey]
  if (!entry) {
    throw new Error(`Unknown furniture sprite key: ${spriteKey}`)
  }
  for (let dy = 0; dy < entry.tilesH; dy++) {
    const target = entry.tilesH >= 2 && dy === 0 ? aboveLayer : baseLayer
    for (let dx = 0; dx < entry.tilesW; dx++) {
      const localId = (entry.tileRow + dy) * FURN_META.columns + (entry.tileCol + dx)
      set(target, w, tileX + dx, tileY + dy, FURN_FIRSTGID + localId)
    }
  }
}

function tileLayer(id, name, w, h, data, properties = undefined) {
  const layer = {
    id,
    name,
    type: 'tilelayer',
    width: w,
    height: h,
    x: 0,
    y: 0,
    opacity: 1,
    visible: true,
    data,
  }
  if (properties && properties.length > 0) {
    layer.properties = properties
  }
  return layer
}

function buildMap({
  name,
  description,
  w,
  h,
  startTiles,
  startDir,
  namedSpawns,
  exitLayers,
  floor,
  accents,
  walls,
  furniture,
  furnitureTop,
  collisions,
  above,
  zones,
}) {
  let nextLayerId = 1
  let nextObjId = 1
  const layers = []

  // 1. Default `start` tilelayer (invisible below `floor`)
  const startData = grid(w, h)
  for (const [tx, ty] of startTiles) {
    set(startData, w, tx, ty, GID.woodA)
  }
  const startProps = startDir ? [{ name: 'direction', type: 'string', value: startDir }] : undefined
  layers.push(tileLayer(nextLayerId++, 'start', w, h, startData, startProps))

  // 2. Named entry-point tilelayers (`startLayer: true`)
  for (const sp of namedSpawns) {
    const data = grid(w, h)
    for (const [tx, ty] of sp.tiles) {
      set(data, w, tx, ty, GID.woodA)
    }
    layers.push(
      tileLayer(nextLayerId++, sp.name, w, h, data, [
        { name: 'startLayer', type: 'bool', value: true },
        { name: 'direction', type: 'string', value: sp.dir || 'down' },
      ]),
    )
  }

  // 3. Exit tilelayers (`exitUrl`)
  for (const ex of exitLayers) {
    const data = grid(w, h)
    fillRect(data, w, ex.tx, ex.ty, ex.tw, ex.th, GID.threshH)
    layers.push(
      tileLayer(nextLayerId++, ex.name, w, h, data, [
        { name: 'exitUrl', type: 'string', value: ex.exitUrl },
        { name: 'targetRoom', type: 'string', value: ex.targetRoom },
        { name: 'targetSpawn', type: 'string', value: ex.targetSpawn },
        { name: 'label', type: 'string', value: ex.label },
      ]),
    )
  }

  // 4..9. Visual & collision tilelayers below player
  layers.push(tileLayer(nextLayerId++, 'floor', w, h, floor))
  layers.push(tileLayer(nextLayerId++, 'accents', w, h, accents))
  layers.push(tileLayer(nextLayerId++, 'walls', w, h, walls))
  layers.push(tileLayer(nextLayerId++, 'furniture', w, h, furniture))
  layers.push(tileLayer(nextLayerId++, 'furnitureTop', w, h, furnitureTop))
  layers.push(tileLayer(nextLayerId++, 'collisions', w, h, collisions))

  // 10. Compulsory WorkAdventure `floorLayer` objectgroup with station `area` objects
  const areaObjects = zones.map((z) => {
    const isExternal = Boolean(z.url)
    return {
      id: nextObjId++,
      name: z.stationId,
      class: isExternal ? 'area' : 'station',
      type: isExternal ? 'area' : 'station',
      x: z.tx * T,
      y: z.ty * T,
      width: z.tw * T,
      height: z.th * T,
      rotation: 0,
      visible: true,
      properties: isExternal
        ? [
            { name: 'stationId', type: 'string', value: z.stationId },
            { name: 'openWebsite', type: 'string', value: z.url },
            { name: 'openWebsiteTitle', type: 'string', value: z.title },
            { name: 'openWebsiteTrigger', type: 'string', value: 'onaction' },
            {
              name: 'openWebsiteTriggerMessage',
              type: 'string',
              value: `Avaa ${z.title} (E / välilyönti)`,
            },
            { name: 'openWebsiteWidth', type: 'int', value: 50 },
            { name: 'openWebsiteClosable', type: 'bool', value: true },
            { name: 'openWebsitePolicy', type: 'string', value: OPEN_WEBSITE_POLICY },
            { name: 'accentColor', type: 'string', value: z.accentColor },
          ]
        : [
            { name: 'stationId', type: 'string', value: z.stationId },
            { name: 'openWebsiteTitle', type: 'string', value: z.title },
            { name: 'accentColor', type: 'string', value: z.accentColor },
            ...(z.action ? [{ name: 'action', type: 'string', value: z.action }] : []),
          ],
    }
  })

  layers.push({
    id: nextLayerId++,
    name: 'floorLayer',
    type: 'objectgroup',
    draworder: 'topdown',
    x: 0,
    y: 0,
    opacity: 1,
    visible: true,
    objects: areaObjects,
  })

  // 11. Above-player tilelayer (above `floorLayer`)
  layers.push(tileLayer(nextLayerId++, 'abovePlayer', w, h, above))

  return {
    compressionlevel: -1,
    height: h,
    width: w,
    infinite: false,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    tiledversion: '1.10.2',
    tileheight: T,
    tilewidth: T,
    type: 'map',
    version: '1.10',
    nextlayerid: nextLayerId,
    nextobjectid: nextObjId,
    properties: [
      { name: 'mapName', type: 'string', value: name },
      { name: 'mapDescription', type: 'string', value: description },
      {
        name: 'mapCopyright',
        type: 'string',
        value: 'Suomen Palikkaharrastajat ry — Kerhohuone (AGPLv3 + Commons Clause)',
      },
    ],
    tilesets: [
      {
        columns: 16,
        firstgid: 1,
        image: '../assets/tilesets/club-tiles.png',
        imageheight: 192,
        imagewidth: 512,
        margin: 0,
        name: 'club-tiles',
        spacing: 0,
        tilecount: 96,
        tileheight: T,
        tilewidth: T,
        properties: [
          {
            name: 'tilesetCopyright',
            type: 'string',
            value: 'Suomen Palikkaharrastajat ry — Kerhohuoneen laattasto',
          },
        ],
        tiles: [
          {
            id: 95,
            properties: [{ name: 'collides', type: 'bool', value: true }],
          },
        ],
      },
      {
        columns: FURN_META.columns,
        firstgid: FURN_FIRSTGID,
        image: FURN_META.image,
        imageheight: FURN_META.imageheight,
        imagewidth: FURN_META.imagewidth,
        margin: 0,
        name: 'club-furniture',
        spacing: 0,
        tilecount: FURN_META.tilecount,
        tileheight: T,
        tilewidth: T,
        properties: [
          {
            name: 'tilesetCopyright',
            type: 'string',
            value: 'WorkAdventure Office & Furniture collections (AGPLv3 + Commons Clause)',
          },
        ],
      },
    ],
    layers,
  }
}

// ── Room themes, station metadata, and doorway metadata ──────────────────────

const ROOM_SPECS = {
  'main-hall': {
    filename: 'main-hall.tmj',
    name: 'Kerhohuoneen pääsali',
    description:
      'Yhdistyksen pääsali: Palikkaharrastajat ry, Info, Tapahtumat, Kartta, Julkaisut, Kuvalinkit ja Videolinkit.',
    floorTile: (x, y) => ((x + y) % 2 === 0 ? GID.woodA : GID.woodB),
    accentFloorTile: (x) => (x >= 24 ? GID.slateA : x <= 3 ? GID.honeyWood : GID.foyerStone),
    wallCap: GID.wallCap,
    wallMain: GID.wallClub,
    wallWindow: GID.windowClub,
    wallCorner: GID.wallCorner,
    doorwayLintel: GID.clubLintel,
    startDir: 'up',
    carpetTile: (x, y, rugBounds) => {
      // South-west cozy newspaper reading nook (x < 14): 9-slice crimson-and-gold woven rug
      if (x < 14) {
        if (!rugBounds) return GID.carpetRed
        const isLeft = x === rugBounds.minX
        const isRight = x === rugBounds.maxX
        const isTop = y === rugBounds.minY
        const isBottom = y === rugBounds.maxY
        if (isTop && isLeft) return GID.rugRedGoldCornerTL
        if (isTop && isRight) return GID.rugRedGoldCornerTR
        if (isBottom && isLeft) return GID.rugRedGoldCornerBL
        if (isBottom && isRight) return GID.rugRedGoldCornerBR
        if (isTop) return GID.carpetGold
        if (isBottom) return GID.rugRedGoldBottom
        if (isLeft) return GID.rugRedGoldLeft
        if (isRight) return GID.rugRedGoldRight
        return GID.carpetRed
      }
      // South-east LEGO brick lounge rug (x >= 14): cool-grey border + blue/light-grey/yellow studs
      if (
        rugBounds &&
        (x === rugBounds.minX ||
          x === rugBounds.maxX ||
          y === rugBounds.minY ||
          y === rugBounds.maxY)
      ) {
        return GID.studDark
      }
      if (x >= 21 && x <= 22 && y === 16) return GID.studYellow
      return (x + y) % 2 === 0 ? GID.studBlue : GID.studLightGrey
    },
    couchDownSprite: 'CouchV2BlueDown',
    couchUpSprite: (x) => (x < 14 ? 'CouchV3RedUp' : 'CouchV3BlueUp'),
    armchairRightSprite: (x) => (x < 14 ? 'ArmchairV3RedRight' : 'ArmchairV3BlueRight'),
    armchairLeftSprite: (x) => (x < 14 ? 'ArmchairV3RedLeft' : 'ArmchairV3BlueLeft'),
    wallArt: [
      'FramedCastle',
      'BulletinBoard',
      'ClubCrestBanner',
      'FramedLighthouse',
      'WallCalendar',
    ],
    stationSprites: {
      1: 'ReceptionDesk',
      2: 'CalendarKiosk',
      3: 'MapTableFinland',
      4: 'NewspaperStand',
      5: 'StudioDualDesk',
      6: 'MicrofilmReader',
      7: 'RetroTvConsole',
    },
    shelfSprite: 'LegoBookshelf',
    showcaseSprites: ['ShowcaseCastle', 'ShowcaseTrain'],
    deskProps: {},
    exits: {
      west: {
        name: 'exit-to-members',
        exitUrl: './members.tmj#from-hall',
        targetRoom: 'members',
        targetSpawn: 'from-hall',
        label: 'Jäsentila',
        spawnName: 'from-members',
        spawnDir: 'right',
        spawnGlyph: '<',
      },
      east: {
        name: 'exit-to-arcade',
        exitUrl: './arcade.tmj#from-hall',
        targetRoom: 'arcade',
        targetSpawn: 'from-hall',
        label: 'Pelisali',
        spawnName: 'from-arcade',
        spawnDir: 'left',
        spawnGlyph: '>',
      },
    },
    stations: {
      1: {
        stationId: 'kotisivut',
        url: 'https://palikkaharrastajat.fi',
        title: 'Palikkaharrastajat ry',
        padGid: GID.padRed,
        accentColor: '#C91A09',
      },
      2: {
        stationId: 'palikkakalenteri',
        url: 'https://kalenteri.palikkaharrastajat.fi/#/events',
        title: 'Tapahtumat',
        padGid: GID.padYellow,
        accentColor: '#FAC80A',
      },
      3: {
        stationId: 'palikkakartta',
        url: 'https://kartta.palikkaharrastajat.fi',
        title: 'Kartta',
        padGid: GID.padGreen,
        accentColor: '#237841',
      },
      4: {
        stationId: 'palikkalinkit',
        url: 'https://linkit.palikkaharrastajat.fi/?type=feed',
        title: 'Julkaisut',
        padGid: GID.padBlue,
        accentColor: '#0284C7',
      },
      5: {
        stationId: 'club-info',
        url: '',
        title: 'Info',
        padGid: GID.padPurple,
        accentColor: '#7C3AED',
        action: 'directory',
      },
      6: {
        stationId: 'palikkakuvat',
        url: 'https://linkit.palikkaharrastajat.fi/?type=image',
        title: 'Kuvalinkit',
        padGid: GID.padYellow,
        accentColor: '#D97706',
      },
      7: {
        stationId: 'palikkatv',
        url: 'https://linkit.palikkaharrastajat.fi/?type=youtube',
        title: 'Videolinkit',
        padGid: GID.padRed,
        accentColor: '#C91A09',
      },
    },
  },

  arcade: {
    filename: 'arcade.tmj',
    name: 'Pelisali',
    description:
      'Pelisali: Maata näkyvissä!, Mäkiautojen pienajot, Palikkakaupunki, Rakentelupöytä ja pelikohtaiset rakentelupöydät.',
    floorTile: (x, y) => ((x + y) % 2 === 0 ? GID.slateA : GID.slateB),
    accentFloorTile: (x, y) => (x <= 2 && y >= 7 && y <= 10 ? GID.woodA : GID.arcadeBorder),
    wallCap: GID.wallDarkHeader,
    wallMain: GID.wallArcade,
    wallWindow: GID.wallArcadePanel,
    wallCorner: GID.wallArcadeCorner,
    doorwayLintel: GID.arcadeLintel,
    startDir: 'right',
    carpetTile: (x, y) =>
      y <= 7
        ? (x + y) % 2 === 0
          ? GID.studGreen
          : GID.studYellow
        : (x + y) % 2 === 0
          ? GID.studGreen
          : GID.studLightGrey,
    couchDownSprite: 'CouchV2RedDown',
    couchUpSprite: 'CouchV3RedUp',
    armchairRightSprite: 'ArmchairV3RedRight',
    armchairLeftSprite: 'ArmchairV3RedLeft',
    wallArt: [
      'ToolPegboard',
      'PosterRacer',
      'PosterCity',
      'ClubCrestBanner',
      'PosterSails',
      'ToolPegboard',
    ],
    stationSprites: {
      2: 'ArcadeRacer',
      5: 'ArcadeCity',
      7: 'ArcadeSails',
    },
    shelfSprite: 'PartsDrawerCabinet',
    deskProps: {},
    exits: {
      west: {
        name: 'exit-to-main-hall',
        exitUrl: './main-hall.tmj#from-arcade',
        targetRoom: 'main-hall',
        targetSpawn: 'from-arcade',
        label: 'Pääsali',
        spawnName: 'from-hall',
        spawnDir: 'right',
        spawnGlyph: '<',
      },
    },
    stations: {
      1: {
        stationId: 'racer-bench',
        url: 'https://pienajot.palikkaharrastajat.fi/?embed=club#build',
        title: 'Auton rakentelupöytä',
        padGid: GID.padYellow,
        accentColor: '#EA580C',
        surroundTable: 'BuildingTableRacer',
      },
      2: {
        stationId: 'brick-racer',
        url: 'https://pienajot.palikkaharrastajat.fi',
        title: 'Mäkiautojen pienajot',
        padGid: GID.padRed,
        accentColor: '#C91A09',
      },
      3: {
        stationId: 'brick-play',
        url: 'https://rakenna.palikkaharrastajat.fi',
        title: 'Rakentelupöytä',
        padGid: GID.padGreen,
        accentColor: '#237841',
        surroundTable: 'BuildingTableTrays',
      },
      4: {
        stationId: 'city-bench',
        url: 'https://kaupunki.palikkaharrastajat.fi/?embed=club#build',
        title: 'Tontin rakentelupöytä',
        padGid: GID.padYellow,
        accentColor: '#D97706',
        surroundTable: 'BuildingTableCity',
      },
      5: {
        stationId: 'brick-city',
        url: 'https://kaupunki.palikkaharrastajat.fi',
        title: 'Palikkakaupunki',
        padGid: GID.padYellow,
        accentColor: '#FAC80A',
      },
      6: {
        stationId: 'sails-bench',
        url: 'https://ohoi.palikkaharrastajat.fi/?embed=club#build',
        title: 'Laivan rakentelupöytä',
        padGid: GID.padBlue,
        accentColor: '#0EA5E9',
        surroundTable: 'BuildingTableSails',
      },
      7: {
        stationId: 'brick-sails',
        url: 'https://ohoi.palikkaharrastajat.fi',
        title: 'Maata näkyvissä!',
        padGid: GID.padBlue,
        accentColor: '#0284C7',
      },
    },
  },

  members: {
    filename: 'members.tmj',
    name: 'Jäsentila',
    description:
      'Jäsentila: Keskustelualue, Omat jäsentiedot, Jäsenpalvelut, Kirjoituskone, Pöytäesitteet ja Info.',
    floorTile: (x, y) => ((x + y) % 2 === 0 ? GID.honeyWood : GID.woodDark),
    accentFloorTile: () => GID.woodA,
    wallCap: GID.wallCap,
    wallMain: GID.wallWainscot,
    wallWindow: GID.windowClub,
    wallCorner: GID.wallCorner,
    doorwayLintel: GID.clubLintel,
    startDir: 'left',
    carpetTile: (x, y, rugBounds) => {
      if (!rugBounds) return GID.carpetRed
      const isLeft = x === rugBounds.minX
      const isRight = x === rugBounds.maxX
      const isTop = y === rugBounds.minY
      const isBottom = y === rugBounds.maxY
      if (isTop && isLeft) return GID.rugRedGoldCornerTL
      if (isTop && isRight) return GID.rugRedGoldCornerTR
      if (isBottom && isLeft) return GID.rugRedGoldCornerBL
      if (isBottom && isRight) return GID.rugRedGoldCornerBR
      if (isTop) return GID.carpetGold
      if (isBottom) return GID.rugRedGoldBottom
      if (isLeft) return GID.rugRedGoldLeft
      if (isRight) return GID.rugRedGoldRight
      return GID.carpetRed
    },
    couchDownSprite: 'CouchV2GreenDown',
    couchUpSprite: 'CouchV5GreenUp',
    armchairRightSprite: 'ArmchairV5GreenRight',
    armchairLeftSprite: 'ArmchairV5GreenLeft',
    wallArt: ['BulletinBoard', 'PosterCity', 'ClubCrestBanner', 'PosterSails'],
    stationSprites: {
      1: 'RetroComputerDesk',
      2: 'MemberBadgeKiosk',
      3: 'InstructionTable',
      4: 'TypewriterDesk',
      5: 'NewspaperStand',
      6: 'StudioDualDesk',
    },
    shelfSprite: 'LegoBookshelf',
    showcaseSprites: ['ShowcaseTrain', 'ShowcaseCastle'],
    deskProps: {},
    exits: {
      east: {
        name: 'exit-to-main-hall',
        exitUrl: './main-hall.tmj#from-members',
        targetRoom: 'main-hall',
        targetSpawn: 'from-members',
        label: 'Pääsali',
        spawnName: 'from-hall',
        spawnDir: 'left',
        spawnGlyph: '>',
      },
    },
    stations: {
      1: {
        stationId: 'jasenfoorumi',
        url: 'https://forum.palikkaharrastajat.fi',
        title: 'Keskustelualue',
        padGid: GID.padBlue,
        accentColor: '#0284C7',
      },
      2: {
        stationId: 'jasenkortti',
        url: 'https://kortti.palikkaharrastajat.fi',
        title: 'Omat jäsentiedot',
        padGid: GID.padRed,
        accentColor: '#C91A09',
      },
      3: {
        stationId: 'ohjesivusto',
        url: 'https://oppaat.palikkaharrastajat.fi',
        title: 'Jäsenpalvelut',
        padGid: GID.padPurple,
        accentColor: '#7C3AED',
      },
      4: {
        stationId: 'kirjoituskone',
        url: 'https://muistio.palikkaharrastajat.fi',
        title: 'Kirjoituskone',
        padGid: GID.padGreen,
        accentColor: '#237841',
      },
      5: {
        stationId: 'poytaesitteet',
        url: 'https://esite.palikkaharrastajat.fi',
        title: 'Pöytäesitteet',
        padGid: GID.padYellow,
        accentColor: '#EA580C',
      },
      6: {
        stationId: 'club-directory',
        url: '',
        title: 'Info',
        padGid: GID.padPurple,
        accentColor: '#7C3AED',
        action: 'directory',
      },
    },
  },
}

const SURFACE_INHERIT_GLYPHS = new Set([
  'U',
  'n',
  '[',
  ']',
  'c',
  'o',
  '*',
  't',
  'D',
  'd',
  'L',
  'N',
  'A',
  'G',
  'E',
  'H',
  'S',
  'C',
  'I',
  'k',
])
const SURFACE_MARKERS = [':', '=', '-', '|', ',']

function inferInheritedSurface(asciiGrid, x, y) {
  const counts = new Map()
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = x + dx
    const ny = y + dy
    if (nx < 0 || ny < 0 || nx >= asciiGrid.width || ny >= asciiGrid.height) continue
    const ch = asciiGrid.rows[ny][nx]
    if (SURFACE_MARKERS.includes(ch)) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1)
    }
  }
  let best = null
  let bestCount = 0
  for (const [ch, count] of counts.entries()) {
    if (count >= 2 && count > bestCount) {
      best = ch
      bestCount = count
    }
  }
  return best
}

function findNearestStationDigit(asciiGrid, x, y) {
  let bestDigit = null
  let bestDist = Infinity
  for (let sy = 0; sy < asciiGrid.height; sy++) {
    for (let sx = 0; sx < asciiGrid.width; sx++) {
      const ch = asciiGrid.rows[sy][sx]
      if (ch >= '1' && ch <= '9') {
        const dist = Math.hypot(sx - x, sy - y)
        if (dist < bestDist) {
          bestDist = dist
          bestDigit = Number(ch)
        }
      }
    }
  }
  return bestDigit
}

function compileAsciiRoom(asciiGrid, spec) {
  const { width: w, height: h, rows } = asciiGrid
  const floor = grid(w, h)
  const accents = grid(w, h)
  const walls = grid(w, h)
  const furniture = grid(w, h)
  const furnitureTop = grid(w, h)
  const collisions = grid(w, h)
  const above = grid(w, h)

  // Compute bounding box(es) of `:` carpet region(s). Rooms with split rugs
  // (like main-hall's west reading nook + east brick lounge) get independent
  // 4-sided borders per region.
  const carpetCells = findGlyphCells(asciiGrid, (c) => c === ':')
  const boundsOf = (cells) =>
    cells.length > 0
      ? {
          minX: Math.min(...cells.map(([cx]) => cx)),
          maxX: Math.max(...cells.map(([cx]) => cx)),
          minY: Math.min(...cells.map(([, cy]) => cy)),
          maxY: Math.max(...cells.map(([, cy]) => cy)),
        }
      : null
  const rugBoundsFor = (x) => {
    if (asciiGrid.roomId === 'main-hall') {
      return boundsOf(carpetCells.filter(([cx]) => (x < 14 ? cx < 14 : cx >= 14)))
    }
    return boundsOf(carpetCells)
  }

  // Pass 1: Base floor, accent floor, walls, wall shadow, and surface accents
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x]
      set(floor, w, x, y, spec.floorTile(x, y))

      const inherited =
        SURFACE_INHERIT_GLYPHS.has(ch) || (ch >= '1' && ch <= '9') || ch === '@' || ch === '_'
          ? inferInheritedSurface(asciiGrid, x, y)
          : null

      if (ch === ',' || inherited === ',') {
        set(floor, w, x, y, spec.accentFloorTile(x, y))
      }
      if (ch === '+' || ch === '<' || ch === '>') {
        set(floor, w, x, y, spec.accentFloorTile(x, y))
      }

      // Wall shadow along top interior row
      if (y === 2 && x >= 1 && x <= w - 2) {
        set(accents, w, x, y, GID.wallShadow)
      }

      // Surface accents (either explicit glyph, inherited from neighbors, or inside a bordered rug)
      const rb = asciiGrid.roomId === 'arcade' ? null : rugBoundsFor(x)
      const insideRug =
        rb &&
        (SURFACE_INHERIT_GLYPHS.has(ch) || (ch >= '1' && ch <= '9')) &&
        x >= rb.minX &&
        x <= rb.maxX &&
        y >= rb.minY &&
        y <= rb.maxY
      if (ch === ':' || inherited === ':' || insideRug) {
        set(accents, w, x, y, spec.carpetTile(x, y, rb))
      } else if (ch === '=' || inherited === '=') {
        const eastCh = x + 1 < w ? rows[y][x + 1] : ''
        const northCh = y > 0 ? rows[y - 1][x] : ''
        const northInherited =
          y > 0 &&
          (SURFACE_INHERIT_GLYPHS.has(northCh) || (northCh >= '1' && northCh <= '9'))
            ? inferInheritedSurface(asciiGrid, x, y - 1)
            : null
        const hasPierNorth = northCh === '=' || northInherited === '='
        if (eastCh === '~' || eastCh === 'u') {
          set(accents, w, x, y, GID.pierEastEdge)
        } else if (!hasPierNorth) {
          set(accents, w, x, y, GID.pierNorthTrim)
        } else {
          set(accents, w, x, y, GID.pier)
        }
      } else if (ch === '-' || inherited === '-') {
        set(accents, w, x, y, GID.roadH)
      } else if (ch === '|' || inherited === '|') {
        set(accents, w, x, y, GID.roadV)
      } else if (ch === 'X') {
        set(accents, w, x, y, GID.roadCross)
      } else if (ch === '%') {
        set(accents, w, x, y, GID.checkered)
      } else if (ch === '_') {
        const leftIsMat = x > 0 && rows[y][x - 1] === '_'
        set(accents, w, x, y, leftIsMat ? GID.welcomeMatRight : GID.welcomeMatLeft)
      } else if (ch === '<') {
        set(accents, w, x, y, GID.arrowLeft)
      } else if (ch === '>') {
        set(accents, w, x, y, GID.arrowRight)
      } else if (ch === '~' || ch === 'u') {
        set(accents, w, x, y, (x + y) % 2 === 0 ? GID.waterA : GID.waterB)
        set(collisions, w, x, y, COLLIDE_GID)
      }

      // Perimeter walls & wall decorations
      if (ch === '#' || ch === 'W' || ch === 'Y' || ch === 'R' || ch === 'O' || ch === 'P') {
        set(collisions, w, x, y, COLLIDE_GID)
        if (y === 0 || y === h - 1) {
          set(walls, w, x, y, spec.wallCap)
        } else if (y === 1) {
          if (ch === 'W') set(walls, w, x, y, spec.wallWindow)
          else if (ch === 'Y') set(walls, w, x, y, GID.wallYellow)
          else if (ch === 'R') set(walls, w, x, y, GID.wallRed)
          else {
            set(walls, w, x, y, spec.wallMain)
            if (ch === 'O') stampFurniture(furnitureTop, w, 'ClubClock', x, y)
          }
        } else {
          set(walls, w, x, y, spec.wallCorner)
        }
      }
    }
  }

  // Wall posters & framed pictures (`P` on north wall, in left-to-right order)
  const wallArtList = spec.wallArt || []
  let wallArtIdx = 0
  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'P')) {
    const sprite = wallArtList[wallArtIdx % Math.max(1, wallArtList.length)]
    if (sprite) {
      stampFurniture(furnitureTop, w, sprite, x, y)
    }
    wallArtIdx++
  }

  // Pass 2: Doorway thresholds (`+`), exits, and named spawns
  const exitBlocks = findGlyphBlocks(asciiGrid, '+')
  const exitLayers = []
  const namedSpawns = []
  for (const block of exitBlocks) {
    const side = block.x === 0 ? 'west' : block.x === w - 1 ? 'east' : null
    if (!side || !spec.exits[side]) {
      throw new Error(`Unexpected "+" doorway at (${block.x},${block.y}) in room "${asciiGrid.roomId}"`)
    }
    const exCfg = spec.exits[side]
    exitLayers.push({
      name: exCfg.name,
      tx: block.x,
      ty: block.y,
      tw: block.w,
      th: block.h,
      exitUrl: exCfg.exitUrl,
      targetRoom: exCfg.targetRoom,
      targetSpawn: exCfg.targetSpawn,
      label: exCfg.label,
    })
    // Paint vertical doorway threshold 1 tile inside the opening + overhead lintel on the wall frame (`abovePlayer`)
    const threshX = side === 'west' ? 1 : w - 2
    for (let dy = 0; dy < block.h; dy++) {
      set(accents, w, threshX, block.y + dy, GID.threshV)
    }
    if (spec.doorwayLintel && block.y > 0) {
      set(above, w, block.x, block.y - 1, spec.doorwayLintel)
    }

    const spawnTiles = exCfg.spawnGlyph
      ? findGlyphCells(asciiGrid, (c) => c === exCfg.spawnGlyph)
      : block.cells.map(([bx, by]) => [bx + (exCfg.spawnOffsetX ?? 1), by])

    namedSpawns.push({
      name: exCfg.spawnName,
      tiles: spawnTiles,
      dir: exCfg.spawnDir,
    })
  }

  // Pass 3: Multi-tile solid blocks (`D`, `d`, `B`, `b`, `E`, `H`, `S`) and single-tile props (`t`, `K`, `m`, `G`, `L`)
  for (const deskGlyph of ['D', 'd']) {
    const fallbackTable = deskGlyph === 'D' ? 'TableBrown' : 'TableDarkBrown'
    for (const block of findGlyphBlocks(asciiGrid, deskGlyph)) {
      const nearestDigit = findNearestStationDigit(asciiGrid, block.x, block.y + block.h)
      const bespokeSprite = spec.stationSprites?.[nearestDigit]
      if (bespokeSprite) {
        stampFurniture(furniture, w, bespokeSprite, block.x, block.y)
      } else {
        stampFurniture(furniture, w, fallbackTable, block.x, block.y - 1)
        const propSprite = spec.deskProps?.[nearestDigit] || 'ScreenWhiteDown'
        stampFurniture(furnitureTop, w, propSprite, block.x, block.y)
      }
      fillRect(collisions, w, block.x, block.y, block.w, block.h, COLLIDE_GID)
    }
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 't')) {
    const nearestDigit = findNearestStationDigit(asciiGrid, x, y + 1)
    const tableSprite = spec.workbenchTable?.[nearestDigit] || 'TableSmallWhite'
    const propSprite = spec.deskProps?.[nearestDigit] || 'LaptopBlackDown'
    stampFurniture(furniture, w, tableSprite, x, y - 1)
    stampFurniture(furnitureTop, w, propSprite, x, y - 1)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const block of findGlyphBlocks(asciiGrid, 'B')) {
    const spriteKey = spec.shelfSprite || 'LegoBookshelf'
    const spriteH = FURN_META.sprites[spriteKey]?.tilesH ?? 2
    stampFurniture(furniture, w, spriteKey, block.x, block.y - (spriteH - block.h))
    fillRect(collisions, w, block.x, block.y, block.w, block.h, COLLIDE_GID)
  }

  for (const block of findGlyphBlocks(asciiGrid, 'b')) {
    stampFurniture(furniture, w, 'Shelf', block.x, block.y - 1)
    fillRect(collisions, w, block.x, block.y, block.w, block.h, COLLIDE_GID)
  }

  for (const block of findGlyphBlocks(asciiGrid, 'E')) {
    stampFurniture(furniture, w, 'EspressoBar', block.x, block.y)
    fillRect(collisions, w, block.x, block.y, block.w, block.h, COLLIDE_GID)
  }

  for (const block of findGlyphBlocks(asciiGrid, 'H')) {
    stampFurniture(furniture, w, 'BrickHearth', block.x, block.y)
    fillRect(collisions, w, block.x, block.y, block.w, block.h, COLLIDE_GID)
  }

  const showcaseList = spec.showcaseSprites || ['ShowcaseCastle', 'ShowcaseTrain']
  let showcaseIdx = 0
  for (const block of findGlyphBlocks(asciiGrid, 'S')) {
    stampFurniture(furniture, w, showcaseList[showcaseIdx % showcaseList.length], block.x, block.y)
    fillRect(collisions, w, block.x, block.y, block.w, block.h, COLLIDE_GID)
    showcaseIdx++
  }

  for (const block of findGlyphBlocks(asciiGrid, 'C')) {
    stampFurniture(furniture, w, 'CoffeeTableMugs', block.x, block.y)
    fillRect(collisions, w, block.x, block.y, block.w, block.h, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'I')) {
    stampFurniture(furniture, w, 'HarborBollard', x, y)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'u')) {
    stampFurniture(furniture, w, 'HarborBuoy', x, y)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'k')) {
    stampFurniture(furniture, w, 'BrickCrates', x, y)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'K')) {
    stampFurniture(furniture, w, 'CoffeeDispenser', x, y)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'G')) {
    stampFurnitureSplit(furniture, above, w, 'TrophyPedestal', x, y - 1)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'A')) {
    stampFurniture(furniture, w, 'ArcadeRacer', x, y - 1)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'N')) {
    stampFurniture(furniture, w, 'NewspaperStand', x, y - 1)
    set(collisions, w, x, y, COLLIDE_GID)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'L')) {
    stampFurnitureSplit(furniture, above, w, 'FloorLamp', x, y - 1)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'm')) {
    const leftIsCoffee = x > 0 && rows[y][x - 1] === 'K'
    if (leftIsCoffee) {
      stampFurniture(furnitureTop, w, 'Mugs', x, y)
    } else {
      stampFurniture(furniture, w, 'TableSmallWhite', x, y - 1)
      stampFurniture(furnitureTop, w, 'Mugs', x, y - 1)
      set(collisions, w, x, y, COLLIDE_GID)
    }
  }

  // Pass 4: Walkable plants & WorkAdventure seating (ZERO collisions on every seat!)
  for (const block of findGlyphBlocks(asciiGrid, 'T')) {
    stampFurniture(furniture, w, 'PlantLarge', block.x, block.y)
  }
  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === '*')) {
    stampFurnitureSplit(furniture, above, w, 'PlantMonstera', x, y - 1)
  }
  for (const block of findGlyphBlocks(asciiGrid, 'U')) {
    stampFurniture(furniture, w, spec.couchDownSprite, block.x, block.y)
  }
  for (const block of findGlyphBlocks(asciiGrid, 'n')) {
    const upSprite =
      typeof spec.couchUpSprite === 'function'
        ? spec.couchUpSprite(block.x, block.y)
        : spec.couchUpSprite || 'CouchV3BlueUp'
    stampFurniture(furniture, w, upSprite, block.x, block.y)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === '[')) {
    const sprite =
      typeof spec.armchairRightSprite === 'function'
        ? spec.armchairRightSprite(x, y)
        : spec.armchairRightSprite || 'ArmchairV3BlueRight'
    stampFurniture(furniture, w, sprite, x, y)
  }

  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === ']')) {
    const sprite =
      typeof spec.armchairLeftSprite === 'function'
        ? spec.armchairLeftSprite(x, y)
        : spec.armchairLeftSprite || 'ArmchairV3BlueLeft'
    stampFurniture(furniture, w, sprite, x, y)
  }

  const chairSprites = ['ChairStool', 'ChairBeanbag']
  let chairIdx = 0
  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'c')) {
    stampFurniture(furniture, w, chairSprites[chairIdx % chairSprites.length], x, y)
    chairIdx++
  }

  const brickPoufs = ['PoufBrickRed', 'PoufBrickYellow', 'PoufBrickBlue']
  let poufIdx = 0
  for (const [x, y] of findGlyphCells(asciiGrid, (c) => c === 'o')) {
    stampFurniture(furniture, w, brickPoufs[poufIdx % brickPoufs.length], x, y)
    poufIdx++
  }

  // Pass 5: Station glowing portal pads, surround building tables & WorkAdventure `floorLayer` zones
  const zones = []
  for (const [digitStr, st] of Object.entries(spec.stations)) {
    const isSurround = Boolean(st.surroundTable)
    const derived = deriveStationZone(asciiGrid, digitStr, { surround: isSurround })

    if (isSurround) {
      // Building table sits in the center (`xx`) with walkable joining spots all around (`.... / .xx. / ....`).
      // Top row (`dy === 0`) draws on `abovePlayer` so avatars standing behind the table tuck naturally behind it.
      stampFurnitureSplit(furniture, above, w, st.surroundTable, derived.tableMinX, derived.tableMinY - 1)
      for (const [px, py] of derived.padCells) {
        set(collisions, w, px, py, COLLIDE_GID)
      }
      // Subtle joining-spot corner inlays on `furnitureTop` so underlying pier/road/stud surfaces stay intact!
      for (let x = derived.tableMinX; x <= derived.tableMaxX; x++) {
        set(furnitureTop, w, x, derived.tableMinY - 1, st.padGid)
        set(furnitureTop, w, x, derived.tableMaxY + 1, st.padGid)
      }
      set(furnitureTop, w, derived.tableMinX - 1, derived.tableMinY, st.padGid)
      set(furnitureTop, w, derived.tableMaxX + 1, derived.tableMinY, st.padGid)
    } else {
      for (const [px, py] of derived.padCells) {
        set(furnitureTop, w, px, py, st.padGid)
      }
    }

    zones.push({
      stationId: st.stationId,
      url: st.url,
      title: st.title,
      tx: derived.tx,
      ty: derived.ty,
      tw: derived.tw,
      th: derived.th,
      accentColor: st.accentColor,
      ...(st.action ? { action: st.action } : {}),
    })
  }

  // Default spawn (`@` cells, or fallback to corridor `<` cells in rooms entered via doorway)
  let startTiles = findGlyphCells(asciiGrid, (c) => c === '@')
  if (startTiles.length === 0) {
    startTiles = findGlyphCells(asciiGrid, (c) => c === '<')
  }

  return buildMap({
    name: spec.name,
    description: spec.description,
    w,
    h,
    startTiles,
    startDir: spec.startDir,
    namedSpawns,
    exitLayers,
    floor,
    accents,
    walls,
    furniture,
    furnitureTop,
    collisions,
    above,
    zones,
  })
}

export function generateAllClubMaps(markdown = fs.readFileSync(ASCII_SOURCE, 'utf8')) {
  const asciiRooms = parseClubroomsMarkdown(markdown)
  const out = []
  for (const [roomId, spec] of Object.entries(ROOM_SPECS)) {
    const asciiGrid = asciiRooms.get(roomId)
    if (!asciiGrid) {
      throw new Error(`Missing \`\`\`ascii room:${roomId} block in ${ASCII_SOURCE}`)
    }
    out.push([spec.filename, compileAsciiRoom(asciiGrid, spec)])
  }
  return out
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isMain) {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const [filename, data] of generateAllClubMaps()) {
    const full = path.join(OUT_DIR, filename)
    fs.writeFileSync(full, `${JSON.stringify(data, null, 2)}\n`)
    console.log(`Generated ${full} (${data.width}x${data.height}, ${data.layers.length} layers)`)
  }
}
