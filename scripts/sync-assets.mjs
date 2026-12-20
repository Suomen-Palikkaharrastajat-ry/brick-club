#!/usr/bin/env node
/**
 * Copies curated WorkAdventure / Pipoya sprites and furniture collections into
 * `public/assets/` and emits `public/assets/woka-catalog.json` with relative
 * `./assets/...` paths. Zero external dependencies.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const WA_PUBLIC = path.resolve(ROOT, '../workadventure/play/public')
const WA_DATA = path.resolve(ROOT, '../workadventure/play/src/pusher/data')
const OUT_ASSETS = path.join(ROOT, 'public/assets')

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function readPngSize(file) {
  const buf = fs.readFileSync(file)
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) {
    throw new Error(`Not a valid PNG: ${file}`)
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
}

function copyAsset(srcRel, dstRel) {
  const src = path.join(WA_PUBLIC, srcRel)
  const dst = path.join(OUT_ASSETS, dstRel)
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source asset: ${src}`)
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.copyFileSync(src, dst)
  return dst
}

function flattenTextures(section) {
  if (!section || !Array.isArray(section.collections)) return []
  return section.collections.flatMap((c) => c.textures || [])
}

function pickEvenly(list, count) {
  if (list.length <= count) return list
  const out = []
  const step = (list.length - 1) / (count - 1)
  for (let i = 0; i < count; i++) {
    out.push(list[Math.round(i * step)])
  }
  return out
}

const wokaJson = readJson(path.join(WA_DATA, 'woka.json'))
const companionsJson = readJson(path.join(WA_DATA, 'companions.json'))

// 1. Pipoya human presets (16 diverse presets)
const allPresets = flattenTextures(wokaJson.woka)
const desiredPresetIds = [
  'male1',
  'male2',
  'male3',
  'male4',
  'male5',
  'male6',
  'male11',
  'male12',
  'female1',
  'female2',
  'female3',
  'female4',
  'female5',
  'female6',
  'female7',
  'female11',
]
const selectedPresets = desiredPresetIds
  .map((id) => allPresets.find((t) => t.id === id))
  .filter(Boolean)

// Fallback if any id wasn't found
const presets = (selectedPresets.length >= 12 ? selectedPresets : pickEvenly(allPresets, 16)).map(
  (t) => {
    const srcRel = t.url
    const dstRel = srcRel.replace(/^resources\//, '')
    const copied = copyAsset(srcRel, dstRel)
    const size = readPngSize(copied)
    if (size.width !== 96 || size.height !== 128) {
      console.warn(`Preset ${t.id} unexpected size: ${size.width}x${size.height}`)
    }
    return {
      id: t.id,
      label: t.name,
      url: `./assets/${dstRel}`,
    }
  },
)

// Copy Pipoya attribution file
copyAsset('resources/characters/pipoya/about.txt', 'characters/pipoya/about.txt')

// 2. Pet companions (all 6: 3 dogs + 3 cats)
const rawCompanions = companionsJson.flatMap((c) => c.textures || [])
const companions = rawCompanions.map((t) => {
  const srcRel = t.url
  const dstRel = srcRel.replace(/^resources\//, '')
  const copied = copyAsset(srcRel, dstRel)
  const size = readPngSize(copied)
  if (size.width !== 96 || size.height !== 128) {
    console.warn(`Companion ${t.id} unexpected size: ${size.width}x${size.height}`)
  }
  return {
    id: t.id,
    label: t.name,
    behavior: t.behavior || 'pet',
    url: `./assets/${dstRel}`,
  }
})

// 3. Modular Woka layers (curated selection per category)
const layerSpecs = [
  { key: 'body', count: 8 },
  { key: 'eyes', count: 8 },
  { key: 'hair', count: 10 },
  { key: 'clothes', count: 10 },
  { key: 'hat', count: 8 },
  { key: 'accessory', count: 8 },
]

const layers = {}
for (const { key, count } of layerSpecs) {
  const all = flattenTextures(wokaJson[key]).filter((t) => {
    const full = path.join(WA_PUBLIC, t.url)
    return fs.existsSync(full)
  })
  const picked = pickEvenly(all, count)
  layers[key] = picked.map((t) => {
    const srcRel = t.url
    const dstRel = srcRel.replace(/^resources\//, '')
    const copied = copyAsset(srcRel, dstRel)
    const size = readPngSize(copied)
    if (size.width !== 96 || size.height !== 128) {
      throw new Error(`Woka layer ${key}/${t.id} unexpected size: ${size.width}x${size.height}`)
    }
    return {
      id: t.id,
      label: t.name,
      url: `./assets/${dstRel}`,
    }
  })
}

// 4. Office & Furniture props for the 3 club rooms
const propFiles = [
  'Furniture/Table/TableBrown.png',
  'Furniture/Table/TableDarkBrown.png',
  'Furniture/Table/TableNarrowBrown.png',
  'Furniture/Table/TableSmallWhite.png',
  'Furniture/Table/TableSmallGrey.png',
  'Furniture/Couch/CouchBlueDown.png',
  'Furniture/Couch/CouchBlueUp.png',
  'Furniture/Couch/CouchRedDown.png',
  'Furniture/Couch/CouchBrownDown.png',
  'Furniture/Armchair/ArmchairBlueDown.png',
  'Furniture/Armchair/ArmchairBlueLeft.png',
  'Furniture/Armchair/ArmchairBlueRight.png',
  'Furniture/Armchair/ArmchairRedDown.png',
  'Furniture/Armchair/ArmchairRedLeft.png',
  'Furniture/Armchair/ArmchairRedRight.png',
  'Furniture/Chair/ChairBlueDown.png',
  'Furniture/Chair/ChairBlueUp.png',
  'Furniture/Chair/ChairRedDown.png',
  'Furniture/Chair/ChairGreyDown.png',
  'Furniture/Shelf/Shelf.png',
  'Furniture/Shelf/ShelfBig.png',
  'Furniture/Shelf/MuralShelf.png',
  'Furniture/PoufOrange.png',
  'Furniture/PoufBrown.png',
  'Office/Computer/BigScreenBlackDown.png',
  'Office/Computer/BigScreenWhiteDown.png',
  'Office/Computer/LaptopBlackDown.png',
  'Office/Computer/ScreenBlackDown.png',
  'Office/Computer/ScreenWhiteDown.png',
  'Office/Computer/Printer.png',
  'Office/Plant/Plant.png',
  'Office/Plant/PlantLarge.png',
  'Office/Plant/PlantSmall.png',
  'Office/Plant/PlantBlue.png',
  'Office/Plant/PlantRed.png',
  'Office/Plant/MuralPlant.png',
  'Office/Props/CoffeeDispenser.png',
  'Office/Props/Book1.png',
  'Office/Props/Book2.png',
  'Office/Props/Book3.png',
  'Office/Props/Clock.png',
  'Office/Props/Folders.png',
  'Office/Props/Mugs.png',
  'Office/Props/Basket.png',
]

const propSizes = {}
for (const rel of propFiles) {
  const copied = copyAsset(`collections/${rel}`, `collections/${rel}`)
  propSizes[rel] = readPngSize(copied)
}

const catalog = {
  version: 1,
  presets,
  companions,
  layers,
}

fs.writeFileSync(path.join(OUT_ASSETS, 'woka-catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`)
console.log(
  `Synced ${presets.length} presets, ${companions.length} companions, ` +
    `${Object.values(layers).reduce((s, a) => s + a.length, 0)} Woka layers, ` +
    `${propFiles.length} props.`,
)
console.log('Sample prop sizes:')
for (const key of [
  'Furniture/Table/TableBrown.png',
  'Furniture/Table/TableSmallWhite.png',
  'Furniture/Couch/CouchBlueDown.png',
  'Furniture/Armchair/ArmchairBlueDown.png',
  'Furniture/Shelf/ShelfBig.png',
  'Office/Computer/BigScreenBlackDown.png',
  'Office/Computer/ScreenWhiteDown.png',
  'Office/Plant/PlantLarge.png',
  'Office/Props/CoffeeDispenser.png',
]) {
  console.log(`  ${key}: ${propSizes[key].width}x${propSizes[key].height}`)
}
