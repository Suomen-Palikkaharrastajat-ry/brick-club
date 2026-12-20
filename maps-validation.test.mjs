import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = import.meta.dirname
const PUBLIC = path.join(ROOT, 'public')
const MAPS_DIR = path.join(PUBLIC, 'maps')

function propsToMap(props) {
  const out = {}
  for (const p of props || []) {
    out[p.name] = p.value
  }
  return out
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

test('woka-catalog.json references only existing local files', () => {
  const catalogPath = path.join(PUBLIC, 'assets/woka-catalog.json')
  const catalog = readJson(catalogPath)
  assert.ok(catalog.presets.length >= 12)
  assert.ok(catalog.companions.length >= 4)

  const checkUrl = (url) => {
    assert.ok(url.startsWith('./'), `Expected relative URL, got: ${url}`)
    const file = path.join(PUBLIC, url.slice(2))
    assert.ok(fs.existsSync(file), `Missing asset referenced in catalog: ${file}`)
  }

  for (const p of catalog.presets) checkUrl(p.url)
  for (const c of catalog.companions) checkUrl(c.url)
  for (const list of Object.values(catalog.layers)) {
    assert.ok(list.length > 0)
    for (const item of list) checkUrl(item.url)
  }
})

test('all 3 clubhouse .tmj maps satisfy real WorkAdventure AND brick-club rules', () => {
  const files = ['main-hall.tmj', 'arcade.tmj', 'gallery.tmj']
  const parsed = new Map()

  for (const file of files) {
    const full = path.join(MAPS_DIR, file)
    assert.ok(fs.existsSync(full), `Missing map ${file}`)
    const map = readJson(full)

    // Orthogonal 32x32 Tiled map
    assert.equal(map.orientation, 'orthogonal', `${file} must be orthogonal`)
    assert.equal(map.tilewidth, 32, `${file} tilewidth must be 32`)
    assert.equal(map.tileheight, 32, `${file} tileheight must be 32`)
    assert.ok(map.width > 0 && map.height > 0)

    // Embedded tilesets only (no external .tsx source) + existing PNG image + copyright
    for (const ts of map.tilesets) {
      assert.equal(ts.source, undefined, `${file} tileset ${ts.name} must be embedded, not external .tsx`)
      assert.ok(ts.image, `${file} tileset ${ts.name} missing image`)
      const imgFile = path.resolve(MAPS_DIR, ts.image)
      assert.ok(fs.existsSync(imgFile), `${file} missing tileset image: ${imgFile}`)
      assert.ok(propsToMap(ts.properties).tilesetCopyright, `${file} tileset ${ts.name} missing tilesetCopyright`)
    }

    // Compulsory WorkAdventure `floorLayer` objectgroup
    const floorLayer = map.layers.find((l) => l.name === 'floorLayer')
    assert.ok(floorLayer, `${file} missing compulsory floorLayer`)
    assert.equal(floorLayer.type, 'objectgroup', `${file} floorLayer must be an objectgroup`)

    // Required tilelayers
    for (const req of ['start', 'floor', 'furniture', 'collisions', 'abovePlayer']) {
      const layer = map.layers.find((l) => l.name === req)
      assert.ok(layer && layer.type === 'tilelayer', `${file} missing tilelayer ${req}`)
    }

    // Collision tile has `collides: true`
    const clubTiles = map.tilesets.find((t) => t.name === 'club-tiles')
    const collideTile = clubTiles.tiles.find((t) => propsToMap(t.properties).collides === true)
    assert.ok(collideTile, `${file} missing collides: true tile property`)

    // Verify `start` and all `startLayer: true` tilelayers are non-empty and walkable
    const colLayer = map.layers.find((l) => l.name === 'collisions')
    for (const layer of map.layers) {
      if (layer.type !== 'tilelayer') continue
      const lp = propsToMap(layer.properties)
      if (layer.name === 'start' || lp.startLayer === true) {
        let count = 0
        for (let i = 0; i < layer.data.length; i++) {
          if (layer.data[i] !== 0) {
            count++
            assert.equal(
              colLayer.data[i],
              0,
              `${file} spawn layer ${layer.name} has blocked tile at index ${i}`,
            )
          }
        }
        assert.ok(count > 0, `${file} spawn layer ${layer.name} has no non-zero tiles`)
      }
    }

    parsed.set(file, map)
  }

  // Verify every `exitUrl` tilelayer targets an existing map + `startLayer: true` layer
  const seenStations = new Set()
  for (const [file, map] of parsed.entries()) {
    const exitLayers = map.layers.filter(
      (l) => l.type === 'tilelayer' && typeof propsToMap(l.properties).exitUrl === 'string',
    )
    assert.ok(exitLayers.length > 0, `${file} must have at least one exitUrl tilelayer`)

    for (const ex of exitLayers) {
      const lp = propsToMap(ex.properties)
      const [targetRel, spawnName] = String(lp.exitUrl).split('#')
      const targetName = path.basename(targetRel)
      const targetMap = parsed.get(targetName)
      assert.ok(targetMap, `${file} exit layer ${ex.name} targets unknown map ${targetName}`)
      const targetSpawn = targetMap.layers.find(
        (l) =>
          l.type === 'tilelayer' &&
          l.name === spawnName &&
          propsToMap(l.properties).startLayer === true,
      )
      assert.ok(
        targetSpawn,
        `${file} exit ${ex.name} targets missing startLayer:true layer #${spawnName} in ${targetName}`,
      )
    }

    // Verify `floorLayer` station/area objects
    const floorLayer = map.layers.find((l) => l.name === 'floorLayer')
    for (const obj of floorLayer.objects) {
      const op = propsToMap(obj.properties)
      if (op.stationId) seenStations.add(op.stationId)
      if (op.openWebsite) {
        assert.equal(obj.class, 'area', `${file} external station ${obj.name} must have class="area"`)
        assert.ok(
          op.openWebsite.startsWith('https://'),
          `${file} station ${obj.name} openWebsite must start with https://`,
        )
        assert.equal(
          op.openWebsiteTrigger,
          'onaction',
          `${file} station ${obj.name} should use openWebsiteTrigger="onaction"`,
        )
      }
    }
  }

  for (const id of [
    'brick-frame',
    'brick-play',
    'brick-studio',
    'brick-racer',
    'brick-sails',
    'brick-city',
    'brick-catalog',
    'brick-notes',
    'master-builder',
    'club-directory',
  ]) {
    assert.ok(seenStations.has(id), `Station ${id} not placed on any club map`)
  }
})
