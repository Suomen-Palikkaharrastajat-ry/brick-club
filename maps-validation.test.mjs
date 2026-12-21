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
  const files = ['main-hall.tmj', 'arcade.tmj', 'members.tmj']
  const actualFiles = fs.readdirSync(MAPS_DIR).filter((f) => f.endsWith('.tmj')).sort()
  assert.deepEqual(actualFiles, [...files].sort(), 'Only the 3 active maps should exist in public/maps/')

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

    // Compulsory WorkAdventure `floorLayer` objectgroup with `abovePlayer` above it
    const floorLayerIdx = map.layers.findIndex((l) => l.name === 'floorLayer')
    const abovePlayerIdx = map.layers.findIndex((l) => l.name === 'abovePlayer')
    assert.ok(floorLayerIdx >= 0, `${file} missing compulsory floorLayer`)
    assert.equal(map.layers[floorLayerIdx].type, 'objectgroup', `${file} floorLayer must be an objectgroup`)
    assert.ok(abovePlayerIdx > floorLayerIdx, `${file} abovePlayer must be above floorLayer`)

    // Required tilelayers
    for (const req of ['start', 'floor', 'furniture', 'furnitureTop', 'collisions', 'abovePlayer']) {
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

    // Verify exit doorway tiles are carved cleanly through walls and collisions
    const wallsLayer = map.layers.find((l) => l.name === 'walls')
    for (const layer of map.layers) {
      if (layer.type !== 'tilelayer') continue
      const lp = propsToMap(layer.properties)
      if (typeof lp.exitUrl !== 'string') continue
      let count = 0
      for (let i = 0; i < layer.data.length; i++) {
        if (layer.data[i] !== 0) {
          count++
          assert.equal(
            colLayer.data[i],
            0,
            `${file} exit layer ${layer.name} collides at tile index ${i}`,
          )
          assert.equal(
            wallsLayer.data[i],
            0,
            `${file} exit layer ${layer.name} overlaps wall tile at index ${i}`,
          )
        }
      }
      assert.ok(count > 0, `${file} exit layer ${layer.name} has no non-zero tiles`)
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

    // Verify `floorLayer` station/area objects & zero overlap with solid collisions
    const floorLayer = map.layers.find((l) => l.name === 'floorLayer')
    const colLayer = map.layers.find((l) => l.name === 'collisions')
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
        assert.ok(op.openWebsiteTriggerMessage, `${file} station ${obj.name} missing openWebsiteTriggerMessage`)
        assert.equal(op.openWebsiteWidth, 50, `${file} station ${obj.name} openWebsiteWidth must be 50`)
        assert.equal(op.openWebsiteClosable, true, `${file} station ${obj.name} openWebsiteClosable must be true`)
        assert.ok(op.openWebsitePolicy, `${file} station ${obj.name} missing openWebsitePolicy`)
      } else if (op.action === 'directory') {
        assert.equal(obj.class, 'station', `${file} directory station must have class="station"`)
        assert.equal(obj.type, 'station', `${file} directory station must have type="station"`)
      }

      const startCol = Math.floor(obj.x / 32)
      const endCol = Math.floor((obj.x + obj.width - 1) / 32)
      const startRow = Math.floor(obj.y / 32)
      const endRow = Math.floor((obj.y + obj.height - 1) / 32)

      const isSurroundBuildingTable = [
        'racer-bench',
        'brick-play',
        'city-bench',
        'sails-bench',
      ].includes(op.stationId)

      if (isSurroundBuildingTable) {
        // Building tables sit in the center (`.xx.`) with walkable joining spots all around (`.... / .xx. / ....`)
        assert.ok(endCol - startCol >= 3, `${file} building table ${obj.name} zone must be at least 4 tiles wide`)
        assert.ok(endRow - startRow >= 2, `${file} building table ${obj.name} zone must be at least 3 tiles tall`)
        let centerBlocked = 0
        for (let r = startRow; r <= endRow; r++) {
          for (let c = startCol; c <= endCol; c++) {
            const onPerimeter = r === startRow || r === endRow || c === startCol || c === endCol
            if (onPerimeter) {
              assert.equal(
                colLayer.data[r * map.width + c],
                0,
                `${file} building table ${obj.name} perimeter joining spot (${c},${r}) must be walkable`,
              )
            } else if (colLayer.data[r * map.width + c] !== 0) {
              centerBlocked++
            }
          }
        }
        assert.ok(centerBlocked >= 2, `${file} building table ${obj.name} must contain a solid table in center`)
      } else {
        for (let r = startRow; r <= endRow; r++) {
          for (let c = startCol; c <= endCol; c++) {
            assert.equal(
              colLayer.data[r * map.width + c],
              0,
              `${file} station ${obj.name} overlaps solid collision at (${c},${r})`,
            )
          }
        }
      }
    }
  }

  // Verify every seating tile (Couch, Armchair, Chair, Pouf) in `furniture` is walkable (collision === 0)
  const furnMeta = readJson(path.join(ROOT, 'scripts/furniture-atlas-meta.json'))
  const seatingGids = new Set()
  for (const [spriteName, meta] of Object.entries(furnMeta.sprites)) {
    if (/^(Couch|Armchair|Chair|Pouf)/.test(spriteName)) {
      for (let dr = 0; dr < meta.tilesH; dr++) {
        for (let dc = 0; dc < meta.tilesW; dc++) {
          const localId = (meta.tileRow + dr) * furnMeta.columns + (meta.tileCol + dc)
          seatingGids.add(97 + localId)
        }
      }
    }
  }
  for (const [file, map] of parsed.entries()) {
    const furnLayer = map.layers.find((l) => l.name === 'furniture')
    const colLayer = map.layers.find((l) => l.name === 'collisions')
    let seatTiles = 0
    for (let i = 0; i < furnLayer.data.length; i++) {
      if (seatingGids.has(furnLayer.data[i])) {
        seatTiles++
        assert.equal(
          colLayer.data[i],
          0,
          `${file} seating tile GID ${furnLayer.data[i]} at index ${i} must be walkable (collision 0)`,
        )
      }
    }
    assert.ok(seatTiles >= 16, `${file} should have plenty of walkable seating tiles (got ${seatTiles})`)
  }

  // Exact 18 external stations (15 services/games + 3 game workbenches) + 2 Info desks (lobby + members)
  const expectedStations = [
    'kotisivut',
    'palikkakalenteri',
    'palikkakartta',
    'palikkalinkit',
    'palikkakuvat',
    'palikkatv',
    'ohjesivusto',
    'racer-bench',
    'brick-racer',
    'sails-bench',
    'brick-sails',
    'city-bench',
    'brick-city',
    'brick-play',
    'jasenfoorumi',
    'kirjoituskone',
    'jasenkortti',
    'poytaesitteet',
    'club-info',
    'club-directory',
  ]
  for (const id of expectedStations) {
    assert.ok(seenStations.has(id), `Station ${id} not placed on any club map`)
  }
  assert.equal(seenStations.size, expectedStations.length, 'Unexpected extra stations on club maps')

  for (const hidden of ['brick-studio', 'brick-frame', 'brick-catalog']) {
    assert.ok(!seenStations.has(hidden), `Hidden station ${hidden} must not appear on active club maps`)
  }
})
