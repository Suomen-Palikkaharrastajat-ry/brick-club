#!/usr/bin/env node
/**
 * Generates the 3 connected WorkAdventure-compatible Tiled JSON (.tmj) rooms:
 *   - public/maps/main-hall.tmj (28x20) — Main Club Hall
 *   - public/maps/arcade.tmj    (26x18) — Game Arcade Wing
 *   - public/maps/gallery.tmj   (26x18) — MOC Gallery & Archive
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

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT_DIR = path.join(ROOT, 'public/maps')
const FURN_META = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, 'furniture-atlas-meta.json'), 'utf8'),
)

const T = 32
const COLLIDE_GID = 96 // local id 95 + firstgid 1
const FURN_FIRSTGID = 97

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
  archMid: 50,
  archRight: 51,
  welcomeMat: 52,
  arrowUp: 53,
  arrowRight: 54,
  arrowDown: 55,
  arrowLeft: 56,
  threshH: 57,
  threshV: 58,
  threshStoneH: 59,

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
  layers.push(tileLayer(nextLayerId++, 'start', w, h, startData))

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
    const obj = {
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
            { name: 'openWebsiteTriggerMessage', type: 'string', value: `Avaa ${z.title} (Space / E)` },
            { name: 'openWebsiteWidth', type: 'int', value: 50 },
            { name: 'openWebsiteClosable', type: 'bool', value: true },
            { name: 'openWebsitePolicy', type: 'string', value: 'fullscreen; clipboard-read; clipboard-write' },
            { name: 'accentColor', type: 'string', value: z.accentColor },
          ]
        : [
            { name: 'stationId', type: 'string', value: z.stationId },
            { name: 'openWebsiteTitle', type: 'string', value: z.title },
            { name: 'accentColor', type: 'string', value: z.accentColor },
            ...(z.action ? [{ name: 'action', type: 'string', value: z.action }] : []),
          ],
    }
    return obj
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

  // 11. Above-player tilelayer (doorway arches)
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
        value: 'Suomen Palikkaharrastajat ry — Brick Club (AGPLv3 + Commons Clause)',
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
            value: 'Suomen Palikkaharrastajat ry — Brick Club tileset',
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

// ── 1. MAIN HALL (28 x 20) ───────────────────────────────────────────────────
function createMainHall() {
  const w = 28
  const h = 20
  const floor = grid(w, h)
  const accents = grid(w, h)
  const walls = grid(w, h)
  const furniture = grid(w, h)
  const furnitureTop = grid(w, h)
  const collisions = grid(w, h)
  const above = grid(w, h)

  // Floor planks
  fillRect(floor, w, 0, 0, w, h, (x, y) => ((x + y) % 2 === 0 ? GID.woodA : GID.woodB))
  // Foyer entrance mat area
  fillRect(floor, w, 11, 14, 6, 4, GID.honeyWood)
  fillRect(accents, w, 13, 17, 2, 1, GID.welcomeMat)

  // Center LEGO brand rug
  fillRect(accents, w, 10, 7, 8, 6, (x, y) => {
    if (x === 10 || x === 17 || y === 7 || y === 12) return GID.studDark
    if (x >= 12 && x <= 15 && y >= 9 && y <= 10) return GID.studYellow
    return (x + y) % 2 === 0 ? GID.studBlue : GID.studLightGrey
  })

  // North corridor to Gallery
  fillRect(floor, w, 12, 1, 4, 3, GID.foyerStone)
  fillRect(accents, w, 13, 2, 2, 1, GID.threshStoneH)
  fillRect(accents, w, 13, 3, 2, 1, GID.arrowUp)

  // East corridor to Arcade
  fillRect(floor, w, 24, 8, 4, 4, GID.slateA)
  fillRect(accents, w, 26, 9, 1, 2, GID.threshV)
  fillRect(accents, w, 25, 9, 1, 2, GID.arrowRight)

  // Outer perimeter walls
  fillRect(walls, w, 0, 0, w, 1, GID.wallCap)
  fillRect(walls, w, 0, 1, w, 1, (x) =>
    x === 5 || x === 9 || x === 19 || x === 23 ? GID.windowClub : GID.wallClub,
  )
  fillRect(walls, w, 0, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, w - 1, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, 0, h - 1, w, 1, GID.wallCap)

  walls[1 * w + 2] = GID.wallYellow
  walls[1 * w + 25] = GID.wallRed
  walls[1 * w + 11] = GID.wallYellow
  walls[1 * w + 16] = GID.wallYellow

  fillRect(accents, w, 1, 2, w - 2, 1, GID.wallShadow)

  // Outer collisions
  fillRect(collisions, w, 0, 0, w, 2, COLLIDE_GID)
  fillRect(collisions, w, 0, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, w - 1, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, 0, h - 1, w, 1, COLLIDE_GID)

  // Carve North doorway (cols 12..15, row 1)
  fillRect(walls, w, 12, 1, 4, 1, 0)
  fillRect(collisions, w, 12, 1, 4, 1, 0)
  set(above, w, 12, 0, GID.archLeft)
  set(above, w, 13, 0, GID.archMid)
  set(above, w, 14, 0, GID.archMid)
  set(above, w, 15, 0, GID.archRight)

  // Carve East doorway (col 27, rows 9..10)
  set(walls, w, 27, 9, 0)
  set(walls, w, 27, 10, 0)
  set(collisions, w, 27, 9, 0)
  set(collisions, w, 27, 10, 0)

  // Portal pads
  fillRect(accents, w, 4, 6, 2, 1, GID.padYellow)
  fillRect(accents, w, 4, 13, 2, 1, GID.padBlue)
  fillRect(accents, w, 21, 6, 2, 1, GID.padGreen)
  fillRect(accents, w, 21, 13, 2, 1, GID.padRed)

  // Furniture tiles (rendered identically in brick-club & real WorkAdventure)
  stampFurniture(furniture, w, 'TableBrown', 4, 3)
  stampFurniture(furnitureTop, w, 'BigScreenWhiteDown', 4, 4)

  stampFurniture(furniture, w, 'TableDarkBrown', 4, 10)
  stampFurniture(furnitureTop, w, 'BigScreenBlackDown', 4, 11)

  stampFurniture(furniture, w, 'TableBrown', 21, 3)
  stampFurniture(furnitureTop, w, 'LaptopBlackDown', 21, 4)

  stampFurniture(furniture, w, 'TableDarkBrown', 21, 10)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 21, 11)

  // Lounge seating
  stampFurniture(furniture, w, 'CouchBlueDown', 13, 7)
  stampFurniture(furniture, w, 'TableSmallWhite', 13, 9)
  stampFurniture(furniture, w, 'ArmchairRedRight', 11, 9)
  stampFurniture(furniture, w, 'ArmchairRedLeft', 16, 9)
  stampFurniture(furniture, w, 'PoufOrange', 11, 12)
  stampFurniture(furniture, w, 'PoufBrown', 16, 12)

  // Shelves, coffee bar, plants & clock
  stampFurniture(furniture, w, 'ShelfBig', 1, 1)
  stampFurniture(furniture, w, 'ShelfBig', 24, 1)
  stampFurniture(furniture, w, 'CoffeeDispenser', 8, 2)
  stampFurniture(furnitureTop, w, 'Mugs', 9, 2)
  stampFurniture(furniture, w, 'Plant', 1, 6)
  stampFurniture(furniture, w, 'PlantSmall', 1, 16)
  stampFurniture(furniture, w, 'Plant', 26, 6)
  stampFurniture(furniture, w, 'PlantLarge', 19, 2)
  stampFurniture(furnitureTop, w, 'Clock', 17, 1)
  stampFurniture(furniture, w, 'PlantBlue', 10, 2)
  stampFurniture(furniture, w, 'PlantRed', 17, 2)
  stampFurniture(furniture, w, 'Plant', 8, 16)
  stampFurniture(furniture, w, 'Plant', 19, 16)

  const solidRects = [
    [4, 4, 2, 2],
    [4, 11, 2, 2],
    [21, 4, 2, 2],
    [21, 11, 2, 2],
    [13, 8, 2, 1],
    [13, 10, 1, 1],
    [11, 9, 1, 2],
    [16, 9, 1, 2],
    [1, 2, 2, 2],
    [24, 2, 2, 2],
    [8, 2, 1, 1],
  ]
  for (const [rx, ry, rw, rh] of solidRects) {
    fillRect(collisions, w, rx, ry, rw, rh, COLLIDE_GID)
  }

  return buildMap({
    name: 'Palikkakerhon pääsali',
    description:
      'Central clubhouse lounge linking Brick Play, Brick Studio, Brick Notes, and Palikkaharrastajat Hub.',
    w,
    h,
    startTiles: [
      [13, 15],
      [14, 15],
    ],
    namedSpawns: [
      { name: 'from-gallery', tiles: [[13, 3], [14, 3]], dir: 'down' },
      { name: 'from-arcade', tiles: [[25, 9], [25, 10]], dir: 'left' },
    ],
    exitLayers: [
      {
        name: 'exit-to-gallery',
        tx: 12,
        ty: 1,
        tw: 4,
        th: 1,
        exitUrl: './gallery.tmj#from-hall',
        targetRoom: 'gallery',
        targetSpawn: 'from-hall',
        label: 'Galleria',
      },
      {
        name: 'exit-to-arcade',
        tx: 27,
        ty: 9,
        tw: 1,
        th: 2,
        exitUrl: './arcade.tmj#from-hall',
        targetRoom: 'arcade',
        targetSpawn: 'from-hall',
        label: 'Pelisali',
      },
    ],
    floor,
    accents,
    walls,
    furniture,
    furnitureTop,
    collisions,
    above,
    zones: [
      {
        stationId: 'brick-play',
        url: 'https://rakenna.palikkaharrastajat.fi',
        title: 'Brick Play',
        tx: 3,
        ty: 5,
        tw: 4,
        th: 3,
        accentColor: '#FAC80A',
      },
      {
        stationId: 'brick-studio',
        url: 'https://studio.palikkaharrastajat.fi',
        title: 'Brick Studio',
        tx: 3,
        ty: 12,
        tw: 4,
        th: 3,
        accentColor: '#0284C7',
      },
      {
        stationId: 'brick-notes',
        url: 'https://muistio.palikkaharrastajat.fi',
        title: 'Brick Notes',
        tx: 20,
        ty: 5,
        tw: 4,
        th: 3,
        accentColor: '#237841',
      },
      {
        stationId: 'master-builder',
        url: 'https://palikkaharrastajat.fi',
        title: 'Palikkaharrastajat Hub',
        tx: 20,
        ty: 12,
        tw: 4,
        th: 3,
        accentColor: '#C91A09',
      },
    ],
  })
}

// ── 2. ARCADE WING (26 x 18) ─────────────────────────────────────────────────
function createArcade() {
  const w = 26
  const h = 18
  const floor = grid(w, h)
  const accents = grid(w, h)
  const walls = grid(w, h)
  const furniture = grid(w, h)
  const furnitureTop = grid(w, h)
  const collisions = grid(w, h)
  const above = grid(w, h)

  fillRect(floor, w, 0, 0, w, h, (x, y) => ((x + y) % 2 === 0 ? GID.slateA : GID.slateB))
  fillRect(floor, w, 1, 2, w - 2, 1, GID.arcadeBorder)
  fillRect(floor, w, 1, h - 2, w - 2, 1, GID.arcadeBorder)

  // West entrance from Main Hall
  fillRect(floor, w, 0, 7, 3, 4, GID.woodA)
  fillRect(accents, w, 1, 8, 1, 2, GID.threshV)
  fillRect(accents, w, 2, 8, 1, 2, GID.arrowLeft)

  // Racing lane accent (Brick Racers)
  fillRect(accents, w, 6, 4, 15, 2, GID.roadH)
  fillRect(accents, w, 13, 4, 1, 2, GID.checkered)
  fillRect(accents, w, 7, 6, 2, 1, GID.padRed)

  // Harbor pier corner (Brick Sails)
  fillRect(accents, w, 17, 10, 7, 5, (x, y) => ((x + y) % 2 === 0 ? GID.waterA : GID.waterB))
  fillRect(accents, w, 17, 10, 3, 3, GID.pier)
  fillRect(accents, w, 18, 13, 2, 1, GID.padBlue)

  // Microscale city mat (Brick City)
  fillRect(accents, w, 6, 11, 7, 4, (x, y) => {
    if (x === 9 && y === 12) return GID.roadCross
    if (y === 12) return GID.roadH
    if (x === 9) return GID.roadV
    return (x + y) % 2 === 0 ? GID.studGreen : GID.studLightGrey
  })
  fillRect(accents, w, 8, 10, 2, 1, GID.padYellow)

  fillRect(walls, w, 0, 0, w, 1, GID.wallDarkHeader)
  fillRect(walls, w, 0, 1, w, 1, (x) =>
    x === 6 || x === 13 || x === 20 ? GID.wallArcadePanel : GID.wallArcade,
  )
  fillRect(walls, w, 0, 2, 1, h - 2, GID.wallArcadeCorner)
  fillRect(walls, w, w - 1, 2, 1, h - 2, GID.wallArcadeCorner)
  fillRect(walls, w, 0, h - 1, w, 1, GID.wallDarkHeader)
  fillRect(accents, w, 1, 2, w - 2, 1, GID.wallShadow)

  fillRect(collisions, w, 0, 0, w, 2, COLLIDE_GID)
  fillRect(collisions, w, 0, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, w - 1, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, 0, h - 1, w, 1, COLLIDE_GID)

  // West doorway
  set(walls, w, 0, 8, 0)
  set(walls, w, 0, 9, 0)
  set(collisions, w, 0, 8, 0)
  set(collisions, w, 0, 9, 0)

  // Decorative water collides
  fillRect(collisions, w, 20, 10, 4, 5, COLLIDE_GID)

  // Furniture tiles
  stampFurniture(furniture, w, 'TableDarkBrown', 7, 2)
  stampFurniture(furnitureTop, w, 'BigScreenBlackDown', 7, 3)

  stampFurniture(furniture, w, 'TableSmallGrey', 8, 7)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 8, 8)

  stampFurniture(furniture, w, 'TableBrown', 18, 7)
  stampFurniture(furnitureTop, w, 'BigScreenWhiteDown', 18, 8)

  stampFurniture(furniture, w, 'CouchRedDown', 12, 7)
  stampFurniture(furniture, w, 'PoufOrange', 11, 9)
  stampFurniture(furniture, w, 'PoufBrown', 15, 9)
  stampFurniture(furniture, w, 'PlantBlue', 2, 3)
  stampFurniture(furniture, w, 'PlantRed', 23, 3)
  stampFurniture(furniture, w, 'PlantSmall', 3, 15)

  const solidRects = [
    [7, 3, 2, 2],
    [8, 8, 1, 2],
    [18, 8, 2, 2],
    [12, 8, 2, 1],
  ]
  for (const [rx, ry, rw, rh] of solidRects) {
    fillRect(collisions, w, rx, ry, rw, rh, COLLIDE_GID)
  }

  return buildMap({
    name: 'Pelisali',
    description: 'Game arcade wing featuring Brick Racers, Brick Sails, and Brick City.',
    w,
    h,
    startTiles: [
      [3, 8],
      [3, 9],
    ],
    namedSpawns: [{ name: 'from-hall', tiles: [[2, 8], [2, 9]], dir: 'right' }],
    exitLayers: [
      {
        name: 'exit-to-main-hall',
        tx: 0,
        ty: 8,
        tw: 1,
        th: 2,
        exitUrl: './main-hall.tmj#from-arcade',
        targetRoom: 'main-hall',
        targetSpawn: 'from-arcade',
        label: 'Pääsali',
      },
    ],
    floor,
    accents,
    walls,
    furniture,
    furnitureTop,
    collisions,
    above,
    zones: [
      {
        stationId: 'brick-racer',
        url: 'https://pienajot.palikkaharrastajat.fi',
        title: 'Brick Racers',
        tx: 6,
        ty: 5,
        tw: 4,
        th: 2,
        accentColor: '#C91A09',
      },
      {
        stationId: 'brick-city',
        url: 'https://kaupunki.palikkaharrastajat.fi',
        title: 'Brick City',
        tx: 7,
        ty: 10,
        tw: 4,
        th: 2,
        accentColor: '#FAC80A',
      },
      {
        stationId: 'brick-sails',
        url: 'https://ohoi.palikkaharrastajat.fi',
        title: 'Brick Sails',
        tx: 17,
        ty: 10,
        tw: 4,
        th: 3,
        accentColor: '#0284C7',
      },
    ],
  })
}

// ── 3. MOC GALLERY (26 x 18) ─────────────────────────────────────────────────
function createGallery() {
  const w = 26
  const h = 18
  const floor = grid(w, h)
  const accents = grid(w, h)
  const walls = grid(w, h)
  const furniture = grid(w, h)
  const furnitureTop = grid(w, h)
  const collisions = grid(w, h)
  const above = grid(w, h)

  fillRect(floor, w, 0, 0, w, h, (x, y) => ((x + y) % 2 === 0 ? GID.stoneA : GID.stoneB))

  // Red & gold exhibition carpet runner
  fillRect(accents, w, 11, 4, 4, 13, GID.carpetRed)
  fillRect(accents, w, 10, 4, 1, 13, GID.carpetGold)
  fillRect(accents, w, 15, 4, 1, 13, GID.carpetGold)

  for (const [px, py] of [
    [5, 9],
    [20, 9],
    [5, 13],
    [20, 13],
  ]) {
    set(accents, w, px, py, GID.pedestal)
  }

  fillRect(accents, w, 4, 6, 2, 1, GID.padBlue)
  fillRect(accents, w, 20, 6, 2, 1, GID.padYellow)
  fillRect(accents, w, 12, 6, 2, 1, GID.padPurple)

  fillRect(accents, w, 12, 16, 2, 1, GID.threshStoneH)
  fillRect(accents, w, 12, 15, 2, 1, GID.arrowDown)

  fillRect(walls, w, 0, 0, w, 1, GID.wallCap)
  fillRect(walls, w, 0, 1, w, 1, (x) =>
    x === 6 || x === 12 || x === 13 || x === 19 ? GID.windowGallery : GID.wallGallery,
  )
  fillRect(walls, w, 0, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, w - 1, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, 0, h - 1, w, 1, GID.wallCap)
  fillRect(accents, w, 1, 2, w - 2, 1, GID.wallShadow)

  fillRect(collisions, w, 0, 0, w, 2, COLLIDE_GID)
  fillRect(collisions, w, 0, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, w - 1, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, 0, h - 1, w, 1, COLLIDE_GID)

  // South doorway
  fillRect(walls, w, 11, 17, 4, 1, 0)
  fillRect(collisions, w, 11, 17, 4, 1, 0)

  // Furniture tiles
  stampFurniture(furniture, w, 'TableSmallWhite', 4, 3)
  stampFurniture(furnitureTop, w, 'BigScreenWhiteDown', 4, 4)

  stampFurniture(furniture, w, 'TableSmallWhite', 20, 3)
  stampFurniture(furnitureTop, w, 'BigScreenBlackDown', 20, 4)

  stampFurniture(furniture, w, 'TableBrown', 12, 3)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 12, 4)

  stampFurniture(furniture, w, 'ShelfBig', 1, 1)
  stampFurniture(furniture, w, 'ShelfBig', 23, 1)
  stampFurniture(furniture, w, 'Shelf', 8, 1)
  stampFurniture(furniture, w, 'Shelf', 17, 1)
  stampFurniture(furniture, w, 'Plant', 2, 14)
  stampFurniture(furniture, w, 'Plant', 23, 14)
  stampFurniture(furniture, w, 'CouchBlueDown', 7, 11)
  stampFurniture(furniture, w, 'CouchBrownDown', 17, 11)

  const solidRects = [
    [4, 4, 1, 2],
    [20, 4, 1, 2],
    [12, 4, 2, 2],
    [1, 2, 2, 2],
    [23, 2, 2, 2],
    [7, 12, 2, 1],
    [17, 12, 2, 1],
  ]
  for (const [rx, ry, rw, rh] of solidRects) {
    fillRect(collisions, w, rx, ry, rw, rh, COLLIDE_GID)
  }

  return buildMap({
    name: 'Näyttelygalleria',
    description:
      'MOC gallery and parts archive housing Brick Frame, Brick Catalog, and the full Brick Family directory.',
    w,
    h,
    startTiles: [
      [12, 14],
      [13, 14],
    ],
    namedSpawns: [{ name: 'from-hall', tiles: [[12, 14], [13, 14]], dir: 'up' }],
    exitLayers: [
      {
        name: 'exit-to-main-hall',
        tx: 11,
        ty: 17,
        tw: 4,
        th: 1,
        exitUrl: './main-hall.tmj#from-gallery',
        targetRoom: 'main-hall',
        targetSpawn: 'from-gallery',
        label: 'Pääsali',
      },
    ],
    floor,
    accents,
    walls,
    furniture,
    furnitureTop,
    collisions,
    above,
    zones: [
      {
        stationId: 'brick-frame',
        url: 'https://kehys.palikkaharrastajat.fi',
        title: 'Brick Frame',
        tx: 3,
        ty: 5,
        tw: 4,
        th: 3,
        accentColor: '#0284C7',
      },
      {
        stationId: 'brick-catalog',
        url: 'https://catalog.palikkaharrastajat.fi',
        title: 'Brick Catalog',
        tx: 19,
        ty: 5,
        tw: 4,
        th: 3,
        accentColor: '#FAC80A',
      },
      {
        stationId: 'club-directory',
        url: '',
        title: 'Directory',
        tx: 11,
        ty: 5,
        tw: 4,
        th: 3,
        accentColor: '#7C3AED',
        action: 'directory',
      },
    ],
  })
}

fs.mkdirSync(OUT_DIR, { recursive: true })
const maps = [
  ['main-hall.tmj', createMainHall()],
  ['arcade.tmj', createArcade()],
  ['gallery.tmj', createGallery()],
]

for (const [filename, data] of maps) {
  const full = path.join(OUT_DIR, filename)
  fs.writeFileSync(full, `${JSON.stringify(data, null, 2)}\n`)
  console.log(`Generated ${full} (${data.width}x${data.height}, ${data.layers.length} layers)`)
}
