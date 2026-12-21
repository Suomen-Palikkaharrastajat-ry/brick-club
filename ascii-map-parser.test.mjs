import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  deriveStationZone,
  findGlyphBlocks,
  parseClubroomsMarkdown,
} from './scripts/ascii-map-parser.mjs'
import { generateAllClubMaps } from './scripts/generate-club-maps.mjs'

const ROOT = import.meta.dirname

test('parseClubroomsMarkdown extracts all 3 rectangular ADOM-like clubroom grids', () => {
  const md = fs.readFileSync(path.join(ROOT, 'maps/clubrooms.md'), 'utf8')
  const rooms = parseClubroomsMarkdown(md)
  assert.deepEqual([...rooms.keys()].sort(), ['arcade', 'main-hall', 'members'])
  assert.equal(rooms.get('main-hall').width, 28)
  assert.equal(rooms.get('main-hall').height, 20)
  assert.equal(rooms.get('arcade').width, 30)
  assert.equal(rooms.get('arcade').height, 18)
  assert.equal(rooms.get('members').width, 26)
  assert.equal(rooms.get('members').height, 18)
})

test('parseClubroomsMarkdown rejects ragged rows', () => {
  assert.throws(
    () =>
      parseClubroomsMarkdown(
        '```ascii room:broken\n####\n###\n####\n```',
      ),
    /row 1 has width 3, expected 4/,
  )
})

test('findGlyphBlocks and deriveStationZone derive footprints from ASCII', () => {
  const rooms = parseClubroomsMarkdown(
    '```ascii room:mini\n########\n########\n#..DD..#\n#..DD..#\n#..11..#\n#......#\n########\n```',
  )
  const mini = rooms.get('mini')
  const desks = findGlyphBlocks(mini, 'D')
  assert.equal(desks.length, 1)
  assert.deepEqual(
    { x: desks[0].x, y: desks[0].y, w: desks[0].w, h: desks[0].h },
    { x: 3, y: 2, w: 2, h: 2 },
  )
  const zone = deriveStationZone(mini, 1)
  assert.deepEqual(
    { tx: zone.tx, ty: zone.ty, tw: zone.tw, th: zone.th },
    { tx: 2, ty: 4, tw: 4, th: 2 },
  )
})

test('committed public/maps/*.tmj files are in sync with maps/clubrooms.md', () => {
  const generated = generateAllClubMaps()
  for (const [filename, data] of generated) {
    const committedPath = path.join(ROOT, 'public/maps', filename)
    const committed = JSON.parse(fs.readFileSync(committedPath, 'utf8'))
    assert.deepEqual(
      committed,
      data,
      `${filename} is out of date with maps/clubrooms.md — run: node scripts/generate-club-maps.mjs`,
    )
  }
})
