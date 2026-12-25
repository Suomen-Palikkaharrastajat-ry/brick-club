// Live community feed loader for Kerhotila (`brick-club`) reading `planet`'s
// static `search-index.json` (`https://linkit.palikkaharrastajat.fi/search-index.json`).

export const DEFAULT_COMMUNITY_FEED_URL = (
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_COMMUNITY_FEED_URL
    ? import.meta.env.VITE_COMMUNITY_FEED_URL
    : 'https://linkit.palikkaharrastajat.fi/search-index.json'
).replace(/\s+/g, '')

const DEFAULT_LINKIT_ORIGIN = 'https://linkit.palikkaharrastajat.fi'
const DEFAULT_LIMIT = 5
const DEFAULT_TIMEOUT_MS = 5000

function sanitizeText(raw, maxLen) {
  const clean = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return ''
  return Array.from(clean).slice(0, maxLen).join('').trim()
}

function resolveItemUrl(item, title) {
  const rawUrl = typeof item?.url === 'string' ? item.url.trim() : ''
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl)
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href
      }
    } catch {
      // fall through to linkit search URL
    }
  }
  return `${DEFAULT_LINKIT_ORIGIN}/?type=feed&q=${encodeURIComponent(title)}`
}

/**
 * Normalize raw `planet` search-index JSON into compact headline items
 * `{ id, title, source, url }` for Kerhotila's Info panel.
 */
export function normalizeCommunityFeed(raw, limit = DEFAULT_LIMIT) {
  if (!Array.isArray(raw)) return []
  const maxItems = Math.max(1, Math.min(12, Number(limit) || DEFAULT_LIMIT))
  const seen = new Set()
  const out = []

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const title = sanitizeText(item.title, 96)
    if (!title) continue
    const id = sanitizeText(item.id, 48) || title.toLowerCase()
    if (seen.has(id)) continue
    seen.add(id)
    const source = sanitizeText(item.source, 40) || 'Palikkalinkit'
    out.push({
      id,
      title,
      source,
      url: resolveItemUrl(item, title),
    })
    if (out.length >= maxItems) break
  }

  return out
}

/**
 * Fetch the latest community headlines from `linkit.palikkaharrastajat.fi`.
 * Returns `[]` cleanly when offline or blocked by CORS.
 */
export async function loadCommunityFeed({
  feedUrl = DEFAULT_COMMUNITY_FEED_URL,
  fetchFn = typeof fetch === 'function' ? fetch : null,
  limit = DEFAULT_LIMIT,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (!feedUrl || typeof fetchFn !== 'function') return []
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null
  try {
    const res = await fetchFn(feedUrl, {
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    })
    if (!res.ok) return []
    const json = await res.json()
    return normalizeCommunityFeed(json, limit)
  } catch {
    return []
  } finally {
    if (timer) clearTimeout(timer)
  }
}
