#!/usr/bin/env node
/**
 * Generates the 3 connected WorkAdventure-compatible Tiled JSON (.tmj) rooms:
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
            {
              name: 'openWebsiteTriggerMessage',
              type: 'string',
              value: `Avaa ${z.title} (E / välilyönti)`,
            },
            { name: 'openWebsiteWidth', type: 'int', value: 50 },
            { name: 'openWebsiteClosable', type: 'bool', value: true },
            {
              name: 'openWebsitePolicy',
              type: 'string',
              value:
                'fullscreen; clipboard-read; clipboard-write; accelerometer; gyroscope; magnetometer; gamepad; camera',
            },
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
        value: 'Suomen Palikkaharrastajat ry — Palikkakerho (AGPLv3 + Commons Clause)',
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
            value: 'Suomen Palikkaharrastajat ry — Palikkakerhon laattasto',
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

// ── 1. PÄÄSALI / AJANKOHTAISET (28 x 20) ─────────────────────────────────────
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

  // Warm wooden hall floor
  fillRect(floor, w, 0, 0, w, h, (x, y) => ((x + y) % 2 === 0 ? GID.woodA : GID.woodB))
  // Foyer entrance mat area
  fillRect(floor, w, 11, 14, 6, 4, GID.honeyWood)
  fillRect(accents, w, 13, 17, 2, 1, GID.welcomeMat)

  // Center brand rug (open walkable corridor on rows 9..10 between West & East wings)
  fillRect(accents, w, 10, 9, 8, 5, (x, y) => {
    if (x === 10 || x === 17 || y === 9 || y === 13) return GID.studDark
    if (x >= 13 && x <= 14 && y >= 10 && y <= 11) return GID.studYellow
    return (x + y) % 2 === 0 ? GID.studBlue : GID.studLightGrey
  })

  // West corridor to Jäsentila
  fillRect(floor, w, 0, 8, 4, 4, GID.honeyWood)
  fillRect(accents, w, 1, 9, 1, 2, GID.threshV)
  fillRect(accents, w, 2, 9, 1, 2, GID.arrowLeft)

  // East corridor to Pelisali
  fillRect(floor, w, 24, 8, 4, 4, GID.slateA)
  fillRect(accents, w, 26, 9, 1, 2, GID.threshV)
  fillRect(accents, w, 25, 9, 1, 2, GID.arrowRight)

  // Outer perimeter walls
  fillRect(walls, w, 0, 0, w, 1, GID.wallCap)
  fillRect(walls, w, 0, 1, w, 1, (x) =>
    x === 5 || x === 9 || x === 18 || x === 23 ? GID.windowClub : GID.wallClub,
  )
  fillRect(walls, w, 0, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, w - 1, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, 0, h - 1, w, 1, GID.wallCap)

  walls[1 * w + 2] = GID.wallYellow
  walls[1 * w + 25] = GID.wallRed
  walls[1 * w + 12] = GID.wallYellow
  walls[1 * w + 15] = GID.wallYellow

  fillRect(accents, w, 1, 2, w - 2, 1, GID.wallShadow)

  // Outer collisions
  fillRect(collisions, w, 0, 0, w, 2, COLLIDE_GID)
  fillRect(collisions, w, 0, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, w - 1, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, 0, h - 1, w, 1, COLLIDE_GID)

  // Carve West doorway to Jäsentila (col 0, rows 9..10)
  set(walls, w, 0, 9, 0)
  set(walls, w, 0, 10, 0)
  set(collisions, w, 0, 9, 0)
  set(collisions, w, 0, 10, 0)

  // Carve East doorway to Pelisali (col 27, rows 9..10)
  set(walls, w, 27, 9, 0)
  set(walls, w, 27, 10, 0)
  set(collisions, w, 27, 9, 0)
  set(collisions, w, 27, 10, 0)

  // Portal pads (strictly inside walkable station zones, below desks)
  fillRect(accents, w, 4, 6, 2, 1, GID.padRed)
  fillRect(accents, w, 13, 6, 2, 1, GID.padPurple)
  fillRect(accents, w, 21, 6, 2, 1, GID.padYellow)
  fillRect(accents, w, 4, 15, 2, 1, GID.padGreen)
  fillRect(accents, w, 21, 15, 2, 1, GID.padBlue)

  // 5 Station desks (TableBrown/TableDarkBrown are 2x3 tiles)
  stampFurniture(furniture, w, 'TableBrown', 4, 3)
  stampFurniture(furnitureTop, w, 'BigScreenWhiteDown', 4, 4)

  stampFurniture(furniture, w, 'TableBrown', 13, 3)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 13, 4)

  stampFurniture(furniture, w, 'TableBrown', 21, 3)
  stampFurniture(furnitureTop, w, 'LaptopBlackDown', 21, 4)

  stampFurniture(furniture, w, 'TableDarkBrown', 4, 12)
  stampFurniture(furnitureTop, w, 'BigScreenBlackDown', 4, 13)

  stampFurniture(furniture, w, 'TableDarkBrown', 21, 12)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 21, 13)

  // Cozy walkable lounge seating (zero collisions so visitors can walk onto & "sit" on every seat)
  stampFurniture(furniture, w, 'CouchBlueDown', 13, 11)
  stampFurniture(furniture, w, 'CouchBlueUp', 13, 13)
  stampFurniture(furniture, w, 'ArmchairRedRight', 9, 11)
  stampFurniture(furniture, w, 'ArmchairRedLeft', 18, 11)
  stampFurniture(furniture, w, 'ArmchairBlueRight', 9, 13)
  stampFurniture(furniture, w, 'ArmchairBlueLeft', 18, 13)
  stampFurniture(furniture, w, 'PoufOrange', 11, 12)
  stampFurniture(furniture, w, 'PoufBrown', 16, 12)
  stampFurniture(furniture, w, 'ChairBlueDown', 7, 11)
  stampFurniture(furniture, w, 'ChairRedDown', 20, 11)

  // Shelves, coffee bar, plants & clock
  stampFurniture(furniture, w, 'ShelfBig', 1, 1)
  stampFurniture(furniture, w, 'ShelfBig', 24, 1)
  stampFurniture(furniture, w, 'CoffeeDispenser', 8, 2)
  stampFurniture(furnitureTop, w, 'Mugs', 9, 2)
  stampFurniture(furnitureTop, w, 'Clock', 17, 1)
  stampFurniture(furniture, w, 'PlantLarge', 18, 2)
  stampFurniture(furniture, w, 'PlantSmall', 1, 16)
  stampFurniture(furniture, w, 'PlantSmall', 26, 16)
  stampFurniture(furniture, w, 'PlantSmall', 9, 16)
  stampFurniture(furniture, w, 'PlantSmall', 18, 16)

  const solidRects = [
    [4, 4, 2, 2],
    [13, 4, 2, 2],
    [21, 4, 2, 2],
    [4, 13, 2, 2],
    [21, 13, 2, 2],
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
      'Yhdistyksen pääsali: kotisivut, Palikkakalenteri, Palikkakartta, Palikkalinkit ja ohjesivusto.',
    w,
    h,
    startTiles: [
      [13, 15],
      [14, 15],
    ],
    namedSpawns: [
      { name: 'from-members', tiles: [[2, 9], [2, 10]], dir: 'right' },
      { name: 'from-arcade', tiles: [[25, 9], [25, 10]], dir: 'left' },
    ],
    exitLayers: [
      {
        name: 'exit-to-members',
        tx: 0,
        ty: 9,
        tw: 1,
        th: 2,
        exitUrl: './members.tmj#from-hall',
        targetRoom: 'members',
        targetSpawn: 'from-hall',
        label: 'Jäsentila',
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
        stationId: 'kotisivut',
        url: 'https://palikkaharrastajat.fi',
        title: 'Yhdistyksen kotisivut',
        tx: 3,
        ty: 6,
        tw: 4,
        th: 2,
        accentColor: '#C91A09',
      },
      {
        stationId: 'ohjesivusto',
        url: 'https://oppaat.palikkaharrastajat.fi',
        title: 'Yhdistyksen ohjesivusto',
        tx: 12,
        ty: 6,
        tw: 4,
        th: 2,
        accentColor: '#7C3AED',
      },
      {
        stationId: 'palikkakalenteri',
        url: 'https://kalenteri.palikkaharrastajat.fi',
        title: 'Palikkakalenteri',
        tx: 20,
        ty: 6,
        tw: 4,
        th: 2,
        accentColor: '#FAC80A',
      },
      {
        stationId: 'palikkakartta',
        url: 'https://kartta.palikkaharrastajat.fi',
        title: 'Palikkakartta',
        tx: 3,
        ty: 15,
        tw: 4,
        th: 2,
        accentColor: '#237841',
      },
      {
        stationId: 'palikkalinkit',
        url: 'https://linkit.palikkaharrastajat.fi',
        title: 'Palikkalinkit',
        tx: 20,
        ty: 15,
        tw: 4,
        th: 2,
        accentColor: '#0284C7',
      },
    ],
  })
}

// ── 2. PELISALI / PELIT & RAKENTELUPÖYDÄT (30 x 18) ──────────────────────────
function createArcade() {
  const w = 30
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

  // West entrance from Pääsali
  fillRect(floor, w, 0, 7, 3, 4, GID.woodA)
  fillRect(accents, w, 1, 8, 1, 2, GID.threshV)
  fillRect(accents, w, 2, 8, 1, 2, GID.arrowLeft)

  // Racing lane accent (Auton rakentelupöytä + Mäkiautojen pienajot)
  fillRect(accents, w, 3, 4, 10, 2, GID.roadH)
  fillRect(accents, w, 11, 4, 1, 2, GID.checkered)
  fillRect(accents, w, 4, 5, 1, 1, GID.padYellow)
  fillRect(accents, w, 9, 5, 2, 1, GID.padRed)

  // Building table stud mat (Rakentelupöytä)
  fillRect(accents, w, 18, 5, 7, 2, (x, y) => ((x + y) % 2 === 0 ? GID.studGreen : GID.studYellow))
  fillRect(accents, w, 21, 5, 2, 1, GID.padGreen)

  // Microscale city mat (Tontin rakentelupöytä + Palikkakaupunki)
  fillRect(accents, w, 3, 13, 9, 3, (x, y) => {
    if (x === 7 && y === 14) return GID.roadCross
    if (y === 14) return GID.roadH
    if (x === 7) return GID.roadV
    return (x + y) % 2 === 0 ? GID.studGreen : GID.studLightGrey
  })
  fillRect(accents, w, 4, 11, 1, 1, GID.padYellow)
  fillRect(accents, w, 9, 11, 2, 1, GID.padYellow)

  // Harbor pier & water corner (Laivan rakentelupöytä + Maata näkyvissä!)
  fillRect(accents, w, 16, 11, 9, 4, GID.pier)
  fillRect(accents, w, 25, 11, 3, 5, (x, y) => ((x + y) % 2 === 0 ? GID.waterA : GID.waterB))
  fillRect(accents, w, 17, 11, 1, 1, GID.padBlue)
  fillRect(accents, w, 21, 11, 2, 1, GID.padBlue)

  fillRect(walls, w, 0, 0, w, 1, GID.wallDarkHeader)
  fillRect(walls, w, 0, 1, w, 1, (x) =>
    x === 6 || x === 14 || x === 22 ? GID.wallArcadePanel : GID.wallArcade,
  )
  fillRect(walls, w, 0, 2, 1, h - 2, GID.wallArcadeCorner)
  fillRect(walls, w, w - 1, 2, 1, h - 2, GID.wallArcadeCorner)
  fillRect(walls, w, 0, h - 1, w, 1, GID.wallDarkHeader)
  fillRect(accents, w, 1, 2, w - 2, 1, GID.wallShadow)

  fillRect(collisions, w, 0, 0, w, 2, COLLIDE_GID)
  fillRect(collisions, w, 0, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, w - 1, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, 0, h - 1, w, 1, COLLIDE_GID)

  // Carve West doorway to Pääsali (col 0, rows 8..9)
  set(walls, w, 0, 8, 0)
  set(walls, w, 0, 9, 0)
  set(collisions, w, 0, 8, 0)
  set(collisions, w, 0, 9, 0)

  // Decorative water collides (strictly east of Maata näkyvissä! zone)
  fillRect(collisions, w, 25, 11, 3, 5, COLLIDE_GID)

  // 7 Station desks (3 workbenches + 4 arcade/play stations)
  // Racer bench + game
  stampFurniture(furniture, w, 'TableSmallWhite', 4, 3)
  stampFurniture(furnitureTop, w, 'LaptopBlackDown', 4, 3)
  stampFurniture(furniture, w, 'TableDarkBrown', 9, 2)
  stampFurniture(furnitureTop, w, 'BigScreenBlackDown', 9, 3)

  // General Rakentelupöytä
  stampFurniture(furniture, w, 'TableBrown', 21, 2)
  stampFurniture(furnitureTop, w, 'LaptopBlackDown', 21, 3)

  // City bench + game
  stampFurniture(furniture, w, 'TableSmallGrey', 4, 9)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 4, 9)
  stampFurniture(furniture, w, 'TableBrown', 9, 8)
  stampFurniture(furnitureTop, w, 'BigScreenWhiteDown', 9, 9)

  // Sails bench + game
  stampFurniture(furniture, w, 'TableSmallWhite', 17, 9)
  stampFurniture(furnitureTop, w, 'LaptopBlackDown', 17, 9)
  stampFurniture(furniture, w, 'TableBrown', 21, 8)
  stampFurniture(furnitureTop, w, 'BigScreenWhiteDown', 21, 9)

  // Cozy walkable lounge seating (ZERO collisions on every couch/armchair/chair/pouf)
  stampFurniture(furniture, w, 'CouchRedDown', 14, 4)
  stampFurniture(furniture, w, 'CouchBlueUp', 14, 6)
  stampFurniture(furniture, w, 'ArmchairRedRight', 13, 8)
  stampFurniture(furniture, w, 'ArmchairBlueLeft', 15, 8)
  stampFurniture(furniture, w, 'PoufOrange', 13, 12)
  stampFurniture(furniture, w, 'PoufBrown', 14, 12)
  stampFurniture(furniture, w, 'ChairBlueDown', 20, 14)
  stampFurniture(furniture, w, 'ChairRedDown', 22, 14)
  stampFurniture(furniture, w, 'ChairGreyDown', 12, 14)

  stampFurniture(furniture, w, 'PlantSmall', 2, 3)
  stampFurniture(furniture, w, 'PlantSmall', 27, 3)
  stampFurniture(furniture, w, 'PlantSmall', 2, 14)

  const solidRects = [
    [4, 4, 1, 1],
    [9, 3, 2, 2],
    [21, 3, 2, 2],
    [4, 10, 1, 1],
    [9, 9, 2, 2],
    [17, 10, 1, 1],
    [21, 9, 2, 2],
  ]
  for (const [rx, ry, rw, rh] of solidRects) {
    fillRect(collisions, w, rx, ry, rw, rh, COLLIDE_GID)
  }

  return buildMap({
    name: 'Pelisali',
    description:
      'Pelisali: Maata näkyvissä!, Mäkiautojen pienajot, Palikkakaupunki, Rakentelupöytä ja pelikohtaiset rakentelupöydät.',
    w,
    h,
    startTiles: [
      [2, 8],
      [2, 9],
    ],
    namedSpawns: [{ name: 'from-hall', tiles: [[1, 8], [1, 9]], dir: 'right' }],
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
        stationId: 'racer-bench',
        url: 'https://pienajot.palikkaharrastajat.fi/?embed=club#build',
        title: 'Auton rakentelupöytä',
        tx: 3,
        ty: 5,
        tw: 3,
        th: 2,
        accentColor: '#EA580C',
      },
      {
        stationId: 'brick-racer',
        url: 'https://pienajot.palikkaharrastajat.fi',
        title: 'Mäkiautojen pienajot',
        tx: 8,
        ty: 5,
        tw: 4,
        th: 2,
        accentColor: '#C91A09',
      },
      {
        stationId: 'brick-play',
        url: 'https://rakenna.palikkaharrastajat.fi',
        title: 'Rakentelupöytä',
        tx: 20,
        ty: 5,
        tw: 4,
        th: 2,
        accentColor: '#237841',
      },
      {
        stationId: 'city-bench',
        url: 'https://kaupunki.palikkaharrastajat.fi/?embed=club#build',
        title: 'Tontin rakentelupöytä',
        tx: 3,
        ty: 11,
        tw: 3,
        th: 2,
        accentColor: '#D97706',
      },
      {
        stationId: 'brick-city',
        url: 'https://kaupunki.palikkaharrastajat.fi',
        title: 'Palikkakaupunki',
        tx: 8,
        ty: 11,
        tw: 4,
        th: 2,
        accentColor: '#FAC80A',
      },
      {
        stationId: 'sails-bench',
        url: 'https://ohoi.palikkaharrastajat.fi/?embed=club#build',
        title: 'Laivan rakentelupöytä',
        tx: 16,
        ty: 11,
        tw: 3,
        th: 2,
        accentColor: '#0EA5E9',
      },
      {
        stationId: 'brick-sails',
        url: 'https://ohoi.palikkaharrastajat.fi',
        title: 'Maata näkyvissä!',
        tx: 20,
        ty: 11,
        tw: 4,
        th: 2,
        accentColor: '#0284C7',
      },
    ],
  })
}

// ── 3. JÄSENTILA / JÄSENILLE (26 x 18) ───────────────────────────────────────
function createMembers() {
  const w = 26
  const h = 18
  const floor = grid(w, h)
  const accents = grid(w, h)
  const walls = grid(w, h)
  const furniture = grid(w, h)
  const furnitureTop = grid(w, h)
  const collisions = grid(w, h)
  const above = grid(w, h)

  // Cozy wood study parquet
  fillRect(floor, w, 0, 0, w, h, (x, y) => ((x + y) % 2 === 0 ? GID.honeyWood : GID.woodDark))

  // Red & gold study carpet in center (north of wide doorway boulevard)
  fillRect(accents, w, 8, 5, 8, 4, GID.carpetRed)
  fillRect(accents, w, 8, 5, 8, 1, GID.carpetGold)
  fillRect(accents, w, 8, 8, 8, 1, GID.carpetGold)

  // East corridor to Pääsali
  fillRect(floor, w, 22, 7, 4, 4, GID.woodA)
  fillRect(accents, w, 24, 8, 1, 2, GID.threshV)
  fillRect(accents, w, 23, 8, 1, 2, GID.arrowRight)

  // Warm wainscot walls with study windows
  fillRect(walls, w, 0, 0, w, 1, GID.wallCap)
  fillRect(walls, w, 0, 1, w, 1, (x) =>
    x === 5 || x === 12 || x === 18 ? GID.windowClub : GID.wallWainscot,
  )
  fillRect(walls, w, 0, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, w - 1, 2, 1, h - 2, GID.wallCorner)
  fillRect(walls, w, 0, h - 1, w, 1, GID.wallCap)
  fillRect(accents, w, 1, 2, w - 2, 1, GID.wallShadow)

  fillRect(collisions, w, 0, 0, w, 2, COLLIDE_GID)
  fillRect(collisions, w, 0, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, w - 1, 0, 1, h, COLLIDE_GID)
  fillRect(collisions, w, 0, h - 1, w, 1, COLLIDE_GID)

  // Carve East doorway to Pääsali (col 25, rows 8..9)
  set(walls, w, 25, 8, 0)
  set(walls, w, 25, 9, 0)
  set(collisions, w, 25, 8, 0)
  set(collisions, w, 25, 9, 0)

  // Portal pads (strictly inside walkable station zones)
  fillRect(accents, w, 4, 6, 2, 1, GID.padBlue)
  fillRect(accents, w, 17, 6, 2, 1, GID.padRed)
  fillRect(accents, w, 4, 14, 2, 1, GID.padGreen)
  fillRect(accents, w, 11, 14, 2, 1, GID.padYellow)
  fillRect(accents, w, 17, 14, 2, 1, GID.padPurple)

  // 5 Station desks (4 external + Palikkahakemisto)
  stampFurniture(furniture, w, 'TableBrown', 4, 3)
  stampFurniture(furnitureTop, w, 'BigScreenWhiteDown', 4, 4)

  stampFurniture(furniture, w, 'TableBrown', 17, 3)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 17, 4)

  stampFurniture(furniture, w, 'TableDarkBrown', 4, 11)
  stampFurniture(furnitureTop, w, 'LaptopBlackDown', 4, 12)

  stampFurniture(furniture, w, 'TableBrown', 11, 11)
  stampFurniture(furnitureTop, w, 'ScreenWhiteDown', 11, 12)

  stampFurniture(furniture, w, 'TableDarkBrown', 17, 11)
  stampFurniture(furnitureTop, w, 'BigScreenBlackDown', 17, 12)

  // Bookshelves, coffee corner & cozy lounge seating
  stampFurniture(furniture, w, 'ShelfBig', 1, 1)
  stampFurniture(furniture, w, 'ShelfBig', 11, 1)
  stampFurniture(furniture, w, 'Shelf', 21, 1)
  stampFurniture(furniture, w, 'CoffeeDispenser', 9, 2)
  stampFurniture(furniture, w, 'TableSmallWhite', 10, 2)
  stampFurniture(furnitureTop, w, 'Mugs', 10, 2)
  stampFurniture(furnitureTop, w, 'Clock', 14, 1)

  // Cozy walkable lounge seating (ZERO collisions so visitors can walk onto & "sit" on every seat)
  stampFurniture(furniture, w, 'CouchBrownDown', 11, 5)
  stampFurniture(furniture, w, 'CouchBlueUp', 11, 7)
  stampFurniture(furniture, w, 'ArmchairRedRight', 9, 5)
  stampFurniture(furniture, w, 'ArmchairBlueLeft', 14, 5)
  stampFurniture(furniture, w, 'PoufOrange', 9, 7)
  stampFurniture(furniture, w, 'PoufBrown', 14, 7)
  stampFurniture(furniture, w, 'ChairBlueDown', 8, 12)
  stampFurniture(furniture, w, 'ChairGreyDown', 15, 12)
  stampFurniture(furniture, w, 'ChairRedDown', 21, 12)
  stampFurniture(furniture, w, 'PlantSmall', 1, 14)
  stampFurniture(furniture, w, 'PlantSmall', 23, 14)
  stampFurniture(furniture, w, 'PlantSmall', 23, 4)

  const solidRects = [
    [4, 4, 2, 2],
    [17, 4, 2, 2],
    [4, 12, 2, 2],
    [11, 12, 2, 2],
    [17, 12, 2, 2],
    [1, 2, 2, 2],
    [11, 2, 2, 2],
    [21, 2, 2, 2],
    [9, 2, 1, 1],
    [10, 3, 1, 1],
  ]
  for (const [rx, ry, rw, rh] of solidRects) {
    fillRect(collisions, w, rx, ry, rw, rh, COLLIDE_GID)
  }

  return buildMap({
    name: 'Jäsentila',
    description:
      'Jäsentila: jäsenfoorumi, kirjoituskone, jäsenkortti, pöytäesitteet ja Palikkahakemisto.',
    w,
    h,
    startTiles: [
      [22, 8],
      [22, 9],
    ],
    namedSpawns: [{ name: 'from-hall', tiles: [[23, 8], [23, 9]], dir: 'left' }],
    exitLayers: [
      {
        name: 'exit-to-main-hall',
        tx: 25,
        ty: 8,
        tw: 1,
        th: 2,
        exitUrl: './main-hall.tmj#from-members',
        targetRoom: 'main-hall',
        targetSpawn: 'from-members',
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
        stationId: 'jasenfoorumi',
        url: 'https://forum.palikkaharrastajat.fi',
        title: 'Yhdistyksen jäsenfoorumi',
        tx: 3,
        ty: 6,
        tw: 4,
        th: 2,
        accentColor: '#0284C7',
      },
      {
        stationId: 'jasenkortti',
        url: 'https://kortti.palikkaharrastajat.fi',
        title: 'Yhdistyksen jäsenkortti',
        tx: 16,
        ty: 6,
        tw: 4,
        th: 2,
        accentColor: '#C91A09',
      },
      {
        stationId: 'kirjoituskone',
        url: 'https://muistio.palikkaharrastajat.fi',
        title: 'Yhdistyksen kirjoituskone',
        tx: 3,
        ty: 14,
        tw: 4,
        th: 2,
        accentColor: '#237841',
      },
      {
        stationId: 'poytaesitteet',
        url: 'https://esite.palikkaharrastajat.fi',
        title: 'Pöytäesitteet',
        tx: 10,
        ty: 14,
        tw: 4,
        th: 2,
        accentColor: '#EA580C',
      },
      {
        stationId: 'club-directory',
        url: '',
        title: 'Palikkahakemisto',
        tx: 16,
        ty: 14,
        tw: 4,
        th: 2,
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
  ['members.tmj', createMembers()],
]

for (const [filename, data] of maps) {
  const full = path.join(OUT_DIR, filename)
  fs.writeFileSync(full, `${JSON.stringify(data, null, 2)}\n`)
  console.log(`Generated ${full} (${data.width}x${data.height}, ${data.layers.length} layers)`)
}
