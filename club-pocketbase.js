/**
 * PocketBase cloud avatar/profile sync helpers for Palikkakerho (`brick-club`).
 *
 * Keeps local saving working seamlessly even if the member is offline or the
 * `club_profiles` collection has not yet been migrated on the server.
 */

export const DEFAULT_POCKETBASE_URL = (
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_POCKETBASE_URL
    ? import.meta.env.VITE_POCKETBASE_URL
    : 'https://data.palikkaharrastajat.fi'
).replace(/\/+$/, '')

export const CLUB_PROFILES_COLLECTION = 'club_profiles'
export const MAX_DISPLAY_NAME_LEN = 24
export const MAX_COMPANION_ID_LEN = 32
export const MAX_CUSTOM_SPRITE_BYTES = 65536

function sanitizeFilterId(raw) {
  return String(raw ?? '').replace(/[^a-zA-Z0-9_-]/g, '')
}

function truncateChars(raw, maxLen) {
  const clean = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return ''
  return Array.from(clean).slice(0, maxLen).join('').trim()
}

function normalizeAvatarConfig(rawAvatar) {
  let avatar = rawAvatar
  if (typeof avatar === 'string') {
    try {
      avatar = JSON.parse(avatar)
    } catch {
      return null
    }
  }
  if (!avatar || typeof avatar !== 'object') return null

  if (avatar.mode === 'custom') {
    const parts = avatar.parts && typeof avatar.parts === 'object' ? avatar.parts : {}
    return {
      mode: 'custom',
      parts: {
        body: String(parts.body ?? ''),
        eyes: String(parts.eyes ?? ''),
        hair: String(parts.hair ?? ''),
        clothes: String(parts.clothes ?? ''),
        hat: String(parts.hat ?? ''),
        accessory: String(parts.accessory ?? ''),
      },
    }
  }

  const presetId = typeof avatar.presetId === 'string' ? avatar.presetId.trim() : ''
  if (!presetId) return null
  return {
    mode: 'preset',
    presetId,
  }
}

/**
 * Build the PocketBase `club_profiles` JSON payload from a user ID and profile.
 */
export function buildAvatarPayload(userId, profile) {
  const name = truncateChars(profile?.name, MAX_DISPLAY_NAME_LEN) || 'Rakentaja'
  const avatar = normalizeAvatarConfig(profile?.avatar) || { mode: 'preset', presetId: 'male1' }
  const companion = profile?.companion
    ? truncateChars(profile.companion, MAX_COMPANION_ID_LEN)
    : ''

  return {
    user: String(userId ?? '').trim(),
    display_name: name,
    avatar_config: avatar,
    companion_id: companion,
  }
}

/**
 * Convert a PocketBase `club_profiles` record into the Elm/engine profile shape
 * `{ name, avatar, companion }`. Returns `null` if the record lacks valid data.
 */
export function normalizeCloudProfile(record) {
  if (!record || typeof record !== 'object') return null
  const avatar = normalizeAvatarConfig(record.avatar_config)
  if (!avatar) return null

  const name = truncateChars(record.display_name, MAX_DISPLAY_NAME_LEN) || 'Rakentaja'
  const rawCompanion = truncateChars(record.companion_id, MAX_COMPANION_ID_LEN)

  return {
    name,
    avatar,
    companion: rawCompanion || null,
  }
}

/**
 * Fetch a member's cloud club profile by PocketBase user ID.
 * Returns `null` cleanly on 404 (no record yet or collection not migrated yet).
 */
export async function loadMemberClubProfile(pb, userId) {
  const safeId = sanitizeFilterId(userId)
  if (!pb || !safeId) return null

  try {
    const record = await pb
      .collection(CLUB_PROFILES_COLLECTION)
      .getFirstListItem(`user="${safeId}"`)
    return normalizeCloudProfile(record)
  } catch (err) {
    if (err?.status === 404) return null
    console.warn('[brick-club] Could not load cloud profile:', err)
    return null
  }
}

/**
 * Upsert a member's `club_profiles` record in PocketBase.
 * Uses `FormData` when a valid PNG `spritePngBlob` is provided so
 * `custom_sprite` uploads cleanly; falls back gracefully to `{ ok: false, status: 'local-only', reason }`.
 */
export async function saveMemberClubProfile(pb, userId, profile, spritePngBlob = null) {
  const safeId = sanitizeFilterId(userId)
  if (!pb || !safeId) {
    return { ok: false, status: 'local-only', reason: 'missing-auth' }
  }

  const payload = buildAvatarPayload(safeId, profile)
  const useFormData =
    typeof FormData !== 'undefined' &&
    spritePngBlob &&
    typeof spritePngBlob === 'object' &&
    typeof spritePngBlob.size === 'number' &&
    spritePngBlob.size > 0 &&
    spritePngBlob.size <= MAX_CUSTOM_SPRITE_BYTES

  let body = payload
  if (useFormData) {
    const formData = new FormData()
    formData.append('user', payload.user)
    formData.append('display_name', payload.display_name)
    formData.append('avatar_config', JSON.stringify(payload.avatar_config))
    formData.append('companion_id', payload.companion_id)
    formData.append('custom_sprite', spritePngBlob, 'avatar.png')
    body = formData
  }

  const col = pb.collection(CLUB_PROFILES_COLLECTION)

  try {
    let existing = null
    try {
      existing = await col.getFirstListItem(`user="${safeId}"`)
    } catch (findErr) {
      if (findErr?.status !== 404) {
        throw findErr
      }
    }

    const record = existing?.id ? await col.update(existing.id, body) : await col.create(body)
    return { ok: true, status: 'cloud', record }
  } catch (err) {
    const reason =
      err?.status === 404
        ? 'collection-not-found'
        : err?.status === 401 || err?.status === 403
          ? 'unauthorized'
          : String(err?.message || err || 'network-error')
    console.warn('[brick-club] Cloud profile save fell back to local-only:', reason)
    return { ok: false, status: 'local-only', reason }
  }
}
