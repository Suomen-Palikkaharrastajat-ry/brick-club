import test from 'node:test'
import assert from 'node:assert/strict'
import { findGridPath, findNearestWalkable, isWalkable } from './pathfinding.js'

function makeGrid(rows) {
  const height = rows.length
  const width = rows[0].length
  const blocked = []
  for (const row of rows) {
    for (const ch of row) {
      blocked.push(ch === '#')
    }
  }
  return { width, height, blocked }
}

test('isWalkable respects bounds and blocked cells', () => {
  const grid = makeGrid([
    '..#',
    '...',
  ])
  assert.equal(isWalkable(grid, 0, 0), true)
  assert.equal(isWalkable(grid, 2, 0), false)
  assert.equal(isWalkable(grid, -1, 0), false)
  assert.equal(isWalkable(grid, 0, 2), false)
})

test('findGridPath routes around walls using only 4-way steps', () => {
  const grid = makeGrid([
    '.....',
    '.###.',
    '.....',
  ])
  const path = findGridPath(grid, 2, 0, 2, 2)
  assert.ok(path.length > 0)
  assert.deepEqual(path[path.length - 1], { col: 2, row: 2 })

  let prev = { col: 2, row: 0 }
  for (const step of path) {
    assert.equal(isWalkable(grid, step.col, step.row), true)
    const manhattan = Math.abs(step.col - prev.col) + Math.abs(step.row - prev.row)
    assert.equal(manhattan, 1)
    prev = step
  }
})

test('findGridPath falls back to nearest walkable tile when clicking furniture', () => {
  const grid = makeGrid([
    '.....',
    '..#..',
    '.....',
  ])
  const near = findNearestWalkable(grid, 2, 1)
  assert.ok(near)
  assert.equal(isWalkable(grid, near.col, near.row), true)
  const path = findGridPath(grid, 0, 1, 2, 1)
  assert.ok(path.length > 0)
  const end = path[path.length - 1]
  assert.equal(isWalkable(grid, end.col, end.row), true)
})

test('findGridPath returns empty when completely walled off', () => {
  const grid = makeGrid([
    '.#...',
    '##...',
    '.....',
  ])
  assert.deepEqual(findGridPath(grid, 0, 0, 4, 2), [])
})
