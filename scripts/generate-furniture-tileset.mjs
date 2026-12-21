#!/usr/bin/env node
/**
 * Packs curated WorkAdventure furniture/office PNGs from `public/assets/collections/`
 * into a single 32x32-aligned Tiled tileset atlas at:
 *   - public/assets/tilesets/club-furniture.png
 *   - scripts/furniture-atlas-meta.json
 *
 * Pure Node.js + zlib PNG decoder/encoder (supports color types 2, 3, 6;
 * 8-bit / sub-8-bit indexed; filter types 0..4). Zero external dependencies.
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const ROOT = path.resolve(import.meta.dirname, '..')
const COLLECTIONS_DIR = path.join(ROOT, 'public/assets/collections')
const OUT_PNG = path.join(ROOT, 'public/assets/tilesets/club-furniture.png')
const OUT_META = path.join(ROOT, 'scripts/furniture-atlas-meta.json')

const TILE = 32
const ATLAS_COLS = 16

// Sprites actually placed in the 3 clubhouse rooms
const SPRITE_KEYS = [
  ['TableBrown', 'Furniture/Table/TableBrown.png'],
  ['TableDarkBrown', 'Furniture/Table/TableDarkBrown.png'],
  ['TableSmallWhite', 'Furniture/Table/TableSmallWhite.png'],
  ['TableSmallGrey', 'Furniture/Table/TableSmallGrey.png'],
  ['CouchBlueDown', 'Furniture/Couch/CouchBlueDown.png'],
  ['CouchBlueUp', 'Furniture/Couch/CouchBlueUp.png'],
  ['CouchRedDown', 'Furniture/Couch/CouchRedDown.png'],
  ['CouchBrownDown', 'Furniture/Couch/CouchBrownDown.png'],
  ['ArmchairRedDown', 'Furniture/Armchair/ArmchairRedDown.png'],
  ['ArmchairRedRight', 'Furniture/Armchair/ArmchairRedRight.png'],
  ['ArmchairRedLeft', 'Furniture/Armchair/ArmchairRedLeft.png'],
  ['ArmchairBlueDown', 'Furniture/Armchair/ArmchairBlueDown.png'],
  ['ArmchairBlueRight', 'Furniture/Armchair/ArmchairBlueRight.png'],
  ['ArmchairBlueLeft', 'Furniture/Armchair/ArmchairBlueLeft.png'],
  ['ChairBlueDown', 'Furniture/Chair/ChairBlueDown.png'],
  ['ChairBlueUp', 'Furniture/Chair/ChairBlueUp.png'],
  ['ChairGreyDown', 'Furniture/Chair/ChairGreyDown.png'],
  ['ChairRedDown', 'Furniture/Chair/ChairRedDown.png'],
  ['Shelf', 'Furniture/Shelf/Shelf.png'],
  ['ShelfBig', 'Furniture/Shelf/ShelfBig.png'],
  ['PoufOrange', 'Furniture/PoufOrange.png'],
  ['PoufBrown', 'Furniture/PoufBrown.png'],
  ['BigScreenBlackDown', 'Office/Computer/BigScreenBlackDown.png'],
  ['BigScreenWhiteDown', 'Office/Computer/BigScreenWhiteDown.png'],
  ['LaptopBlackDown', 'Office/Computer/LaptopBlackDown.png'],
  ['ScreenWhiteDown', 'Office/Computer/ScreenWhiteDown.png'],
  ['Plant', 'Office/Plant/Plant.png'],
  ['PlantLarge', 'Office/Plant/PlantLarge.png'],
  ['PlantSmall', 'Office/Plant/PlantSmall.png'],
  ['PlantBlue', 'Office/Plant/PlantBlue.png'],
  ['PlantRed', 'Office/Plant/PlantRed.png'],
  ['CoffeeDispenser', 'Office/Props/CoffeeDispenser.png'],
  ['Mugs', 'Office/Props/Mugs.png'],
  ['Clock', 'Office/Props/Clock.png'],
  // Custom Brick Club orthogonal v2 sprites (prepared from art/tiles-candidates-v2/)
  ['BuildingTableTrays', 'ClubArt/BuildingTableTrays.png'],
  ['BuildingTableRacer', 'ClubArt/BuildingTableRacer.png'],
  ['BuildingTableSails', 'ClubArt/BuildingTableSails.png'],
  ['BuildingTableCity', 'ClubArt/BuildingTableCity.png'],
  ['PartsDrawerCabinet', 'ClubArt/PartsDrawerCabinet.png'],
  ['InstructionTable', 'ClubArt/InstructionTable.png'],
  ['ShowcaseCastle', 'ClubArt/ShowcaseCastle.png'],
  ['ShowcaseTrain', 'ClubArt/ShowcaseTrain.png'],
  ['StudioDualDesk', 'ClubArt/StudioDualDesk.png'],
  ['ReceptionDesk', 'ClubArt/ReceptionDesk.png'],
  ['CouchV2BlueDown', 'ClubArt/CouchV2BlueDown.png'],
  ['CouchV2RedDown', 'ClubArt/CouchV2RedDown.png'],
  ['CouchV2GreenDown', 'ClubArt/CouchV2GreenDown.png'],
  ['CouchV3BlueUp', 'ClubArt/CouchV3BlueUp.png'],
  ['CouchV3RedUp', 'ClubArt/CouchV3RedUp.png'],
  ['CouchV5GreenUp', 'ClubArt/CouchV5GreenUp.png'],
  ['ArmchairV3RedRight', 'ClubArt/ArmchairV3RedRight.png'],
  ['ArmchairV3RedLeft', 'ClubArt/ArmchairV3RedLeft.png'],
  ['ArmchairV3BlueLeft', 'ClubArt/ArmchairV3BlueLeft.png'],
  ['ArmchairV3BlueRight', 'ClubArt/ArmchairV3BlueRight.png'],
  ['ArmchairV5GreenRight', 'ClubArt/ArmchairV5GreenRight.png'],
  ['ArmchairV5GreenLeft', 'ClubArt/ArmchairV5GreenLeft.png'],
  ['CoffeeTableMugs', 'ClubArt/CoffeeTableMugs.png'],
  ['PoufBrickRed', 'ClubArt/PoufBrickRed.png'],
  ['PoufBrickYellow', 'ClubArt/PoufBrickYellow.png'],
  ['PoufBrickBlue', 'ClubArt/PoufBrickBlue.png'],
  ['ChairStool', 'ClubArt/ChairStool.png'],
  ['ChairBeanbag', 'ClubArt/ChairBeanbag.png'],
  ['EspressoBar', 'ClubArt/EspressoBar.png'],
  ['FloorLamp', 'ClubArt/FloorLamp.png'],
  ['PlantMonstera', 'ClubArt/PlantMonstera.png'],
  ['ArcadeRacer', 'ClubArt/ArcadeRacer.png'],
  ['ArcadeSails', 'ClubArt/ArcadeSails.png'],
  ['ArcadeCity', 'ClubArt/ArcadeCity.png'],
  ['RetroComputerDesk', 'ClubArt/RetroComputerDesk.png'],
  ['TypewriterDesk', 'ClubArt/TypewriterDesk.png'],
  ['NewspaperStand', 'ClubArt/NewspaperStand.png'],
  ['TrophyPedestal', 'ClubArt/TrophyPedestal.png'],
  ['LegoBookshelf', 'ClubArt/LegoBookshelf.png'],
  ['MemberBadgeKiosk', 'ClubArt/MemberBadgeKiosk.png'],
  ['MapTableFinland', 'ClubArt/MapTableFinland.png'],
  ['CalendarKiosk', 'ClubArt/CalendarKiosk.png'],
  ['MicrofilmReader', 'ClubArt/MicrofilmReader.png'],
  ['RetroTvConsole', 'ClubArt/RetroTvConsole.png'],
  ['BrickHearth', 'ClubArt/BrickHearth.png'],
  ['ClubClock', 'ClubArt/ClubClock.png'],
  ['HarborBollard', 'ClubArt/HarborBollard.png'],
  ['HarborBuoy', 'ClubArt/HarborBuoy.png'],
  ['BrickCrates', 'ClubArt/BrickCrates.png'],
  ['BulletinBoard', 'ClubArt/BulletinBoard.png'],
  ['WallCalendar', 'ClubArt/WallCalendar.png'],
  ['FramedCastle', 'ClubArt/FramedCastle.png'],
  ['FramedLighthouse', 'ClubArt/FramedLighthouse.png'],
  ['PosterRacer', 'ClubArt/PosterRacer.png'],
  ['PosterSails', 'ClubArt/PosterSails.png'],
  ['PosterCity', 'ClubArt/PosterCity.png'],
  ['ClubCrestBanner', 'ClubArt/ClubCrestBanner.png'],
  ['ToolPegboard', 'ClubArt/ToolPegboard.png'],
]

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

function decodePngRgba(filePath) {
  const buf = fs.readFileSync(filePath)
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) throw new Error(`Invalid PNG signature: ${filePath}`)
  }

  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let interlace = 0
  let palette = null
  let trns = null
  const idatChunks = []

  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset)
    const type = buf.toString('ascii', offset + 4, offset + 8)
    const data = buf.subarray(offset + 8, offset + 8 + length)
    offset += 12 + length

    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
      interlace = data[12]
      if (interlace !== 0) {
        throw new Error(`Unsupported interlaced PNG: ${filePath}`)
      }
      if (bitDepth === 16) {
        throw new Error(`Unsupported 16-bit PNG: ${filePath}`)
      }
    } else if (type === 'PLTE') {
      palette = data
    } else if (type === 'tRNS') {
      trns = data
    } else if (type === 'IDAT') {
      idatChunks.push(data)
    } else if (type === 'IEND') {
      break
    }
  }

  const inflated = zlib.inflateSync(Buffer.concat(idatChunks))
  const channels =
    colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : 1
  const bitsPerPixel = channels * bitDepth
  const scanlineLen = Math.ceil((width * bitsPerPixel) / 8)
  const filterBpp = Math.max(1, Math.ceil(bitsPerPixel / 8))

  const raw = new Uint8Array(height * scanlineLen)
  let srcPos = 0
  for (let y = 0; y < height; y++) {
    const filter = inflated[srcPos++]
    const rowOut = y * scanlineLen
    const prevOut = (y - 1) * scanlineLen
    for (let x = 0; x < scanlineLen; x++) {
      const byte = inflated[srcPos++]
      const left = x >= filterBpp ? raw[rowOut + x - filterBpp] : 0
      const up = y > 0 ? raw[prevOut + x] : 0
      const upLeft = y > 0 && x >= filterBpp ? raw[prevOut + x - filterBpp] : 0
      let val = byte
      if (filter === 1) val = (byte + left) & 0xff
      else if (filter === 2) val = (byte + up) & 0xff
      else if (filter === 3) val = (byte + ((left + up) >> 1)) & 0xff
      else if (filter === 4) val = (byte + paeth(left, up, upLeft)) & 0xff
      raw[rowOut + x] = val
    }
  }

  const rgba = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    const rowBase = y * scanlineLen
    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4
      if (colorType === 6) {
        const i = rowBase + x * 4
        rgba[out] = raw[i]
        rgba[out + 1] = raw[i + 1]
        rgba[out + 2] = raw[i + 2]
        rgba[out + 3] = raw[i + 3]
      } else if (colorType === 2) {
        const i = rowBase + x * 3
        rgba[out] = raw[i]
        rgba[out + 1] = raw[i + 1]
        rgba[out + 2] = raw[i + 2]
        rgba[out + 3] = 255
      } else if (colorType === 3) {
        const pixelsPerByte = 8 / bitDepth
        const byte = raw[rowBase + Math.floor(x / pixelsPerByte)]
        const shift = (pixelsPerByte - 1 - (x % pixelsPerByte)) * bitDepth
        const mask = (1 << bitDepth) - 1
        const idx = (byte >> shift) & mask
        rgba[out] = palette[idx * 3]
        rgba[out + 1] = palette[idx * 3 + 1]
        rgba[out + 2] = palette[idx * 3 + 2]
        rgba[out + 3] = trns && idx < trns.length ? trns[idx] : 255
      } else if (colorType === 4) {
        const i = rowBase + x * 2
        rgba[out] = raw[i]
        rgba[out + 1] = raw[i]
        rgba[out + 2] = raw[i]
        rgba[out + 3] = raw[i + 1]
      } else if (colorType === 0) {
        const i = rowBase + x
        rgba[out] = raw[i]
        rgba[out + 1] = raw[i]
        rgba[out + 2] = raw[i]
        rgba[out + 3] = 255
      } else {
        throw new Error(`Unsupported PNG colorType ${colorType}: ${filePath}`)
      }
    }
  }

  return { width, height, rgba }
}

// Decode all sprites and shelf-pack them onto a 16-column tile grid
const decoded = SPRITE_KEYS.map(([key, rel]) => {
  const full = path.join(COLLECTIONS_DIR, rel)
  const img = decodePngRgba(full)
  const tilesW = Math.ceil(img.width / TILE)
  const tilesH = Math.ceil(img.height / TILE)
  return { key, rel, ...img, tilesW, tilesH }
})

let cursorCol = 0
let cursorRow = 0
let shelfH = 0
const placed = {}

for (const item of decoded) {
  if (cursorCol + item.tilesW > ATLAS_COLS) {
    cursorCol = 0
    cursorRow += shelfH
    shelfH = 0
  }
  placed[item.key] = {
    source: item.rel,
    tileCol: cursorCol,
    tileRow: cursorRow,
    tilesW: item.tilesW,
    tilesH: item.tilesH,
    pixelW: item.width,
    pixelH: item.height,
    // Keep reference to rgba buffer during blitting
    _rgba: item.rgba,
  }
  cursorCol += item.tilesW
  shelfH = Math.max(shelfH, item.tilesH)
}

const atlasRows = Math.max(1, cursorRow + shelfH)
const atlasW = ATLAS_COLS * TILE
const atlasH = atlasRows * TILE
const atlas = new Uint8Array(atlasW * atlasH * 4)

for (const entry of Object.values(placed)) {
  const ox = entry.tileCol * TILE
  const oy = entry.tileRow * TILE
  const { pixelW, pixelH, _rgba } = entry
  for (let y = 0; y < pixelH; y++) {
    for (let x = 0; x < pixelW; x++) {
      const si = (y * pixelW + x) * 4
      const di = ((oy + y) * atlasW + (ox + x)) * 4
      atlas[di] = _rgba[si]
      atlas[di + 1] = _rgba[si + 1]
      atlas[di + 2] = _rgba[si + 2]
      atlas[di + 3] = _rgba[si + 3]
    }
  }
  delete entry._rgba
}

// PNG encoder (CRC32 + zlib deflate)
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
ihdr.writeUInt32BE(atlasW, 0)
ihdr.writeUInt32BE(atlasH, 4)
ihdr[8] = 8
ihdr[9] = 6
ihdr[10] = 0
ihdr[11] = 0
ihdr[12] = 0

const stride = atlasW * 4
const raw = Buffer.alloc((stride + 1) * atlasH)
for (let y = 0; y < atlasH; y++) {
  raw[y * (stride + 1)] = 0
  raw.set(atlas.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
])

fs.mkdirSync(path.dirname(OUT_PNG), { recursive: true })
fs.writeFileSync(OUT_PNG, png)

const meta = {
  image: '../assets/tilesets/club-furniture.png',
  columns: ATLAS_COLS,
  rows: atlasRows,
  tilecount: ATLAS_COLS * atlasRows,
  imagewidth: atlasW,
  imageheight: atlasH,
  tilewidth: TILE,
  tileheight: TILE,
  sprites: placed,
}
fs.writeFileSync(OUT_META, `${JSON.stringify(meta, null, 2)}\n`)
console.log(
  `Packed ${decoded.length} furniture sprites into ${OUT_PNG} (${atlasW}x${atlasH}, ${ATLAS_COLS}x${atlasRows} tiles, ${png.length} bytes)`,
)
