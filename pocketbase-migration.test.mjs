import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

const MIGRATION_PATH = path.resolve(
  'pocketbase/pb_migrations/1793000000_create_club_profiles.js',
)

function loadMigration() {
  const source = fs.readFileSync(MIGRATION_PATH, 'utf8')
  let upFn = null
  let downFn = null

  class MockCollection {
    constructor(def) {
      Object.assign(this, def)
    }
  }

  const sandbox = {
    Collection: MockCollection,
    migrate(up, down) {
      upFn = up
      downFn = down
    },
  }
  vm.runInNewContext(source, sandbox, { filename: MIGRATION_PATH })
  assert.equal(typeof upFn, 'function', 'up migration should be registered')
  assert.equal(typeof downFn, 'function', 'down migration should be registered')
  return { upFn, downFn, MockCollection }
}

function createMockApp() {
  const collections = new Map()
  return {
    collections,
    save(collection) {
      collections.set(collection.name, collection)
      return collection
    },
    findCollectionByNameOrId(nameOrId) {
      const found = collections.get(nameOrId)
      if (!found) {
        throw new Error(`Collection not found: ${nameOrId}`)
      }
      return found
    },
    delete(collection) {
      collections.delete(collection.name)
      return true
    },
  }
}

describe('PocketBase club_profiles migration', () => {
  it('creates club_profiles with expected fields, rules, and unique user index', () => {
    const { upFn } = loadMigration()
    const app = createMockApp()

    const saved = upFn(app)
    assert.equal(saved.name, 'club_profiles')
    assert.equal(saved.type, 'base')
    assert.equal(app.collections.has('club_profiles'), true)

    assert.equal(saved.listRule, '')
    assert.equal(saved.viewRule, '')
    assert.equal(
      saved.createRule,
      "@request.auth.id != '' && @request.body.user = @request.auth.id",
    )
    assert.equal(saved.updateRule, "@request.auth.id != '' && user = @request.auth.id")
    assert.equal(saved.deleteRule, "@request.auth.id != '' && user = @request.auth.id")

    const byName = new Map(saved.fields.map((f) => [f.name, f]))
    assert.deepEqual(
      {
        name: byName.get('user')?.name,
        type: byName.get('user')?.type,
        collectionId: byName.get('user')?.collectionId,
        maxSelect: byName.get('user')?.maxSelect,
        minSelect: byName.get('user')?.minSelect,
        required: byName.get('user')?.required,
        cascadeDelete: byName.get('user')?.cascadeDelete,
      },
      {
        name: 'user',
        type: 'relation',
        collectionId: '_pb_users_auth_',
        maxSelect: 1,
        minSelect: 0,
        required: true,
        cascadeDelete: true,
      },
    )
    assert.equal(byName.get('display_name')?.type, 'text')
    assert.equal(byName.get('display_name')?.max, 24)
    assert.equal(byName.get('avatar_config')?.type, 'json')
    assert.equal(byName.get('avatar_config')?.required, true)
    assert.equal(byName.get('companion_id')?.type, 'text')
    assert.equal(byName.get('companion_id')?.max, 32)
    assert.deepEqual(
      {
        type: byName.get('custom_sprite')?.type,
        maxSelect: byName.get('custom_sprite')?.maxSelect,
        maxSize: byName.get('custom_sprite')?.maxSize,
        mimeTypes: Array.from(byName.get('custom_sprite')?.mimeTypes || []),
      },
      {
        type: 'file',
        maxSelect: 1,
        maxSize: 65536,
        mimeTypes: ['image/png'],
      },
    )
    assert.deepEqual(
      {
        type: byName.get('created')?.type,
        onCreate: byName.get('created')?.onCreate,
        onUpdate: byName.get('created')?.onUpdate,
      },
      { type: 'autodate', onCreate: true, onUpdate: false },
    )
    assert.deepEqual(
      {
        type: byName.get('updated')?.type,
        onCreate: byName.get('updated')?.onCreate,
        onUpdate: byName.get('updated')?.onUpdate,
      },
      { type: 'autodate', onCreate: true, onUpdate: true },
    )

    assert.deepEqual(Array.from(saved.indexes), [
      'CREATE UNIQUE INDEX `idx_club_profiles_user` ON `club_profiles` (`user`)',
    ])
  })

  it('reverts cleanly on down migration', () => {
    const { upFn, downFn } = loadMigration()
    const app = createMockApp()

    upFn(app)
    assert.equal(app.collections.has('club_profiles'), true)

    const deleted = downFn(app)
    assert.equal(deleted, true)
    assert.equal(app.collections.has('club_profiles'), false)
  })
})
