import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loadCommunityFeed, normalizeCommunityFeed } from './club-community-feed.js'

describe('club-community-feed', () => {
  it('normalizes planet search-index items, deduplicates, and caps count', () => {
    const items = normalizeCommunityFeed(
      [
        { id: '1', title: '  Suuri   Palikkanäyttely\n2026 ', source: 'Blogi A' },
        { id: '1', title: 'Duplicate id ignored', source: 'Blogi A' },
        { id: '2', title: 'Tekniikkavinkki', source: 'YouTube', url: 'https://example.com/v2' },
        { id: '3', title: 'Bad url fallback', source: 'Kuvat', url: 'javascript:alert(1)' },
        { id: '4', title: '' },
      ],
      2,
    )
    assert.deepEqual(items, [
      {
        id: '1',
        title: 'Suuri Palikkanäyttely 2026',
        source: 'Blogi A',
        url: 'https://linkit.palikkaharrastajat.fi/?type=feed&q=Suuri%20Palikkan%C3%A4yttely%202026',
      },
      {
        id: '2',
        title: 'Tekniikkavinkki',
        source: 'YouTube',
        url: 'https://example.com/v2',
      },
    ])
  })

  it('fetches feed JSON and degrades gracefully to empty array on errors', async () => {
    const okItems = await loadCommunityFeed({
      feedUrl: 'https://linkit.palikkaharrastajat.fi/search-index.json',
      fetchFn: async () =>
        new Response(JSON.stringify([{ id: 'a', title: 'Uutinen', source: 'Palikka' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    })
    assert.equal(okItems.length, 1)
    assert.equal(okItems[0].title, 'Uutinen')

    const failed = await loadCommunityFeed({
      feedUrl: 'https://linkit.palikkaharrastajat.fi/search-index.json',
      fetchFn: async () => new Response('nope', { status: 503 }),
    })
    assert.deepEqual(failed, [])
  })
})
