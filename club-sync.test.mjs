import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clubRoomShareHash,
  parseClubRoomFromHash,
  pruneStaleVisitors,
} from './club-sync.js'

test('parseClubRoomFromHash handles hash routes and query params', () => {
  assert.equal(parseClubRoomFromHash('#/club/ab12cd'), 'AB12CD')
  assert.equal(parseClubRoomFromHash('https://example.com/#/club/XYZ789'), 'XYZ789')
  assert.equal(parseClubRoomFromHash('?club=k3r8o2'), 'K3R8O2')
  assert.equal(parseClubRoomFromHash('?join=abcd12'), 'ABCD12')
  assert.equal(parseClubRoomFromHash('#/invalid'), '')
})

test('clubRoomShareHash formats uppercase share hash', () => {
  assert.equal(clubRoomShareHash('abc123'), '#/club/ABC123')
  assert.equal(clubRoomShareHash(''), '')
})

test('pruneStaleVisitors drops expired entries only', () => {
  const m = new Map([
    ['fresh', { id: 'fresh', updatedAt: 9500 }],
    ['stale', { id: 'stale', updatedAt: 100 }],
  ])
  const pruned = pruneStaleVisitors(m, 10000, 5000)
  assert.equal(pruned.has('fresh'), true)
  assert.equal(pruned.has('stale'), false)
})
