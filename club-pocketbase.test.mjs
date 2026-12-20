import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  CLUB_PROFILES_COLLECTION,
  buildAvatarPayload,
  normalizeCloudProfile,
  loadMemberClubProfile,
  saveMemberClubProfile,
} from './club-pocketbase.js'

function makeMockPocketBase({
  existing = null,
  findError = null,
  createError = null,
  updateError = null,
} = {}) {
  const calls = []
  const col = {
    async getFirstListItem(filter) {
      calls.push({ op: 'getFirstListItem', filter })
      if (findError) throw findError
      if (!existing) {
        const err = new Error('Not found')
        err.status = 404
        throw err
      }
      return existing
    },
    async create(body) {
      calls.push({ op: 'create', body })
      if (createError) throw createError
      return { id: 'prof_new', ...(body instanceof FormData ? Object.fromEntries(body.entries()) : body) }
    },
    async update(id, body) {
      calls.push({ op: 'update', id, body })
      if (updateError) throw updateError
      return { id, ...(body instanceof FormData ? Object.fromEntries(body.entries()) : body) }
    },
  }
  return {
    calls,
    collection(name) {
      assert.equal(name, CLUB_PROFILES_COLLECTION)
      return col
    },
  }
}

describe('club-pocketbase helpers', () => {
  it('buildAvatarPayload normalizes and truncates preset profiles', () => {
    const payload = buildAvatarPayload('usr_123', {
      name: '  Erittäin Pitkä Rakentajanimi Joka Katkaistaan  ',
      avatar: { mode: 'preset', presetId: 'female2' },
      companion: 'cat1',
    })

    assert.equal(payload.user, 'usr_123')
    assert.equal(Array.from(payload.display_name).length, 24)
    assert.deepEqual(payload.avatar_config, { mode: 'preset', presetId: 'female2' })
    assert.equal(payload.companion_id, 'cat1')
  })

  it('buildAvatarPayload handles custom modular Woka and missing companion', () => {
    const payload = buildAvatarPayload('usr_456', {
      name: 'Woka',
      avatar: {
        mode: 'custom',
        parts: { body: 'b1', eyes: 'e1', hair: 'h1', clothes: 'c1' },
      },
      companion: null,
    })

    assert.deepEqual(payload, {
      user: 'usr_456',
      display_name: 'Woka',
      avatar_config: {
        mode: 'custom',
        parts: {
          body: 'b1',
          eyes: 'e1',
          hair: 'h1',
          clothes: 'c1',
          hat: '',
          accessory: '',
        },
      },
      companion_id: '',
    })
  })

  it('normalizeCloudProfile decodes object and JSON string avatar_config', () => {
    const fromObj = normalizeCloudProfile({
      display_name: 'Matti',
      avatar_config: { mode: 'preset', presetId: 'male3' },
      companion_id: 'dog1',
    })
    assert.deepEqual(fromObj, {
      name: 'Matti',
      avatar: { mode: 'preset', presetId: 'male3' },
      companion: 'dog1',
    })

    const fromStr = normalizeCloudProfile({
      display_name: 'Liisa',
      avatar_config: JSON.stringify({
        mode: 'custom',
        parts: { body: 'body2', eyes: 'eyes1', hair: '', clothes: 'c2', hat: '', accessory: '' },
      }),
      companion_id: '',
    })
    assert.deepEqual(fromStr, {
      name: 'Liisa',
      avatar: {
        mode: 'custom',
        parts: { body: 'body2', eyes: 'eyes1', hair: '', clothes: 'c2', hat: '', accessory: '' },
      },
      companion: null,
    })

    assert.equal(normalizeCloudProfile({ display_name: 'Broken', avatar_config: '{bad' }), null)
    assert.equal(normalizeCloudProfile(null), null)
  })

  it('loadMemberClubProfile returns null cleanly on 404', async () => {
    const pb = makeMockPocketBase({ existing: null })
    const result = await loadMemberClubProfile(pb, 'usr_404')
    assert.equal(result, null)
    assert.equal(pb.calls[0].filter, 'user="usr_404"')
  })

  it('loadMemberClubProfile normalizes an existing record', async () => {
    const pb = makeMockPocketBase({
      existing: {
        id: 'rec_1',
        display_name: 'Kaisa',
        avatar_config: { mode: 'preset', presetId: 'female1' },
        companion_id: 'cat2',
      },
    })
    const result = await loadMemberClubProfile(pb, 'usr_1')
    assert.deepEqual(result, {
      name: 'Kaisa',
      avatar: { mode: 'preset', presetId: 'female1' },
      companion: 'cat2',
    })
  })

  it('saveMemberClubProfile creates with JSON when no record exists', async () => {
    const pb = makeMockPocketBase({ existing: null })
    const res = await saveMemberClubProfile(pb, 'usr_new', {
      name: 'Pekka',
      avatar: { mode: 'preset', presetId: 'male1' },
      companion: 'cat1',
    })
    assert.equal(res.ok, true)
    assert.equal(res.status, 'cloud')
    assert.equal(pb.calls[1].op, 'create')
    assert.equal(pb.calls[1].body.display_name, 'Pekka')
  })

  it('saveMemberClubProfile updates with FormData when spritePngBlob is supplied', async () => {
    const pb = makeMockPocketBase({
      existing: { id: 'prof_existing', user: 'usr_up' },
    })
    const blob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })
    const res = await saveMemberClubProfile(
      pb,
      'usr_up',
      {
        name: 'Aino',
        avatar: { mode: 'preset', presetId: 'female2' },
        companion: null,
      },
      blob,
    )
    assert.equal(res.ok, true)
    assert.equal(res.status, 'cloud')
    assert.equal(pb.calls[1].op, 'update')
    assert.equal(pb.calls[1].id, 'prof_existing')
    assert.ok(pb.calls[1].body instanceof FormData)
    assert.equal(pb.calls[1].body.get('display_name'), 'Aino')
    assert.ok(pb.calls[1].body.get('custom_sprite'))
  })

  it('saveMemberClubProfile falls back to local-only when collection is missing (404)', async () => {
    const notFoundErr = new Error('Missing collection context.')
    notFoundErr.status = 404
    const pb = makeMockPocketBase({ existing: null, createError: notFoundErr })
    const res = await saveMemberClubProfile(pb, 'usr_1', {
      name: 'Ville',
      avatar: { mode: 'preset', presetId: 'male2' },
      companion: null,
    })
    assert.equal(res.ok, false)
    assert.equal(res.status, 'local-only')
    assert.equal(res.reason, 'collection-not-found')
  })
})
