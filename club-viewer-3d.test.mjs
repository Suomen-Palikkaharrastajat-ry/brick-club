import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CLUB_SHOWCASES,
  buildFramePreviewUrl,
  mountClub3dPreview,
} from './club-viewer-3d.js'

describe('club-viewer-3d', () => {
  it('builds a clean brick-frame URL from #b/... hashes and rejects invalid hashes', () => {
    assert.equal(
      buildFramePreviewUrl('#b/ABC123', 'https://kehys.palikkaharrastajat.fi/'),
      'https://kehys.palikkaharrastajat.fi/#b/ABC123',
    )
    assert.equal(
      buildFramePreviewUrl('#build&b/XYZ9', 'https://kehys.palikkaharrastajat.fi'),
      'https://kehys.palikkaharrastajat.fi/#b/XYZ9',
    )
    assert.equal(buildFramePreviewUrl('#map=only'), '')
    assert.equal(buildFramePreviewUrl(''), '')
  })

  it('includes valid LDraw showcase definitions for castle and train', () => {
    assert.ok(CLUB_SHOWCASES.castle.ldr.includes('3001.dat'))
    assert.ok(CLUB_SHOWCASES.train.ldr.includes('3020.dat'))
  })

  it('mounts a bricks-viewer element for showcase previews when registered', async () => {
    const loadedTexts = []
    const children = []
    const container = {
      innerHTML: '',
      appendChild: (el) => children.push(el),
    }
    const fakeDoc = {
      createElement: (tag) => {
        const attrs = new Map()
        return {
          tag,
          attrs,
          style: { setProperty: () => {} },
          setAttribute: (k, v) => attrs.set(k, v),
          loadFromText: async (text, name) => loadedTexts.push({ text, name }),
        }
      },
    }
    const ok = await mountClub3dPreview(
      container,
      { kind: 'showcase', showcaseId: 'castle' },
      {
        doc: fakeDoc,
        customElementsRef: { get: (name) => (name === 'bricks-viewer' ? true : undefined) },
      },
    )
    assert.equal(ok, true)
    assert.equal(children[0].tag, 'bricks-viewer')
    assert.equal(loadedTexts.length, 1)
    assert.equal(loadedTexts[0].name, 'castle.ldr')
  })

  it('mounts an embedded brick-frame iframe for #b/... build previews', async () => {
    const children = []
    const container = {
      innerHTML: '',
      appendChild: (el) => children.push(el),
    }
    const fakeDoc = {
      createElement: (tag) => ({
        tag,
        src: '',
        title: '',
        style: {},
        setAttribute: () => {},
      }),
    }
    const ok = await mountClub3dPreview(
      container,
      { kind: 'build', hash: '#b/SHIP77', title: 'Laiva' },
      { doc: fakeDoc },
    )
    assert.equal(ok, true)
    assert.equal(children[0].tag, 'iframe')
    assert.equal(children[0].src, 'https://kehys.palikkaharrastajat.fi/#b/SHIP77')
  })
})
