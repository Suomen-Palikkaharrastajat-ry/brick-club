/**
 * Single shared room multiplayer presence, chat, station invites, and member
 * moderation for Kerhotila (`brick-club`).
 *
 * Uses the Brick Family Cloudflare signaling Worker (`notes/signaling`) via
 * `Broadcaster` / `Viewer` from `brick-frame-game/runtime/share.js`.
 *
 * Member-presence rule: Together is only available while at least one signed-in
 * association member is online. Only logged-in members may host (`Broadcaster`)
 * the shared room; non-member guests join strictly as `Viewer` and disconnect
 * automatically when the last logged-in member leaves or signs out.
 */
import {
  Broadcaster,
  Viewer,
  DEFAULT_SIGNALING_URL,
} from './vendor/packages/brick-frame-game/runtime/share.js'

export const SHARED_CLUB_ROOM = 'KERHOTILA'
export const VISITOR_TTL_MS = 10_000
export const MAX_CLUB_ROOM_SIZE = 12
export const MAX_CHAT_HISTORY = 40
export const MAX_CHAT_LENGTH = 140
export const KICK_COOLDOWN_MS = 5 * 60 * 1000
export const KICK_STORAGE_KEY = 'palikkakehys.club.kickedUntil'
export const HOST_ELECTION_MIN_MS = 500
export const HOST_ELECTION_MAX_MS = 1400
export const MEMBER_CONNECT_TIMEOUT_MS = 3500
export const MEMBER_HANDOFF_GRACE_MS = 3500

const STATION_ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/i
const ROOM_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i
const SESSION_CODE_RE = /^[A-Za-z0-9]{4,16}$/
const ALLOWED_SESSION_KINDS = new Set(['room', 'city', 'competition', 'watch', 'grid'])
const ALLOWED_CARRY_GAMES = new Set(['racer', 'sails', 'city', 'play'])

export function sanitizeActiveSession(raw) {
  if (!raw || typeof raw !== 'object') return null
  const stationId = String(raw.stationId ?? '').trim()
  if (!STATION_ID_RE.test(stationId)) return null
  const kind = String(raw.kind ?? '').trim().toLowerCase()
  if (!ALLOWED_SESSION_KINDS.has(kind)) return null
  const code = String(raw.code ?? '').trim().toUpperCase()
  if (!SESSION_CODE_RE.test(code)) return null
  const rawHash = String(raw.hash ?? '').trim()
  if (!rawHash.startsWith('#') || rawHash.length > 96) return null
  const game = String(raw.game ?? '').trim().toLowerCase()
  return {
    stationId,
    game: ALLOWED_CARRY_GAMES.has(game) ? game : '',
    kind,
    code,
    hash: rawHash,
  }
}

function sanitizeCarriedBuild(raw) {
  if (!raw || typeof raw !== 'object') return null
  const game = String(raw.game ?? '').trim().toLowerCase()
  if (!ALLOWED_CARRY_GAMES.has(game)) return null
  const title = sanitizeChatText(raw.title).slice(0, 60)
  const rawHash = String(raw.hash ?? '').trim()
  const hash = rawHash.startsWith('#b/') && rawHash.length <= 24_000 ? rawHash : ''
  return { game, title, hash }
}

export function parseClubRoomFromHash(rawInput) {
  const str = String(rawInput ?? '').trim()
  if (!str) return ''
  const pathMatch = str.match(/#\/club\/([A-Za-z0-9]{4,12})(?:[/?#&]|$)/i)
  if (pathMatch && pathMatch[1]) {
    return pathMatch[1].toUpperCase()
  }
  const paramMatch = str.match(/[?#&](?:club|together|join)=([A-Za-z0-9]{4,12})(?:[&#]|$)/i)
  if (paramMatch && paramMatch[1]) {
    return paramMatch[1].toUpperCase()
  }
  return ''
}

export function clubRoomShareHash(roomId) {
  const clean = String(roomId ?? '').trim().toUpperCase()
  return clean ? `#/club/${clean}` : ''
}

export function pruneStaleVisitors(visitorMap, nowMs = Date.now(), ttlMs = VISITOR_TTL_MS) {
  const next = new Map()
  for (const [id, entry] of visitorMap.entries()) {
    if (entry && nowMs - (entry.updatedAt || 0) <= ttlMs) {
      next.set(id, entry)
    }
  }
  return next
}

export function sanitizeChatText(raw) {
  const collapsed = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!collapsed) return ''
  return Array.from(collapsed).slice(0, MAX_CHAT_LENGTH).join('').trim()
}

export function validateInvitePayload(msg) {
  if (!msg || typeof msg !== 'object') return null
  const stationId = String(msg.stationId ?? '').trim()
  if (!STATION_ID_RE.test(stationId)) return null

  const fromId = String(msg.fromId ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, '')
    .trim()
    .slice(0, 64)
  if (!fromId) return null

  const rawName = sanitizeChatText(msg.fromName)
  const fromName = rawName ? Array.from(rawName).slice(0, 32).join('') : 'Kävijä'

  const rawRoom = String(msg.room ?? '').trim().toLowerCase()
  if (rawRoom && !ROOM_SLUG_RE.test(rawRoom)) return null

  const ts =
    typeof msg.ts === 'number' && Number.isFinite(msg.ts) && msg.ts > 0 ? msg.ts : Date.now()

  const rawCode = String(msg.sessionCode ?? '').trim().toUpperCase()
  const sessionCode = SESSION_CODE_RE.test(rawCode) ? rawCode : ''
  const rawHash = String(msg.sessionHash ?? '').trim()
  const sessionHash =
    rawHash.startsWith('#') && rawHash.length <= 96 ? rawHash : ''

  return {
    fromId,
    fromName,
    stationId,
    room: rawRoom,
    ts,
    ...(sessionCode ? { sessionCode } : {}),
    ...(sessionHash ? { sessionHash } : {}),
  }
}

export function canModerate(actor, target) {
  if (!actor || !target || typeof actor !== 'object' || typeof target !== 'object') {
    return false
  }
  if (typeof actor.id !== 'string' || !actor.id || typeof target.id !== 'string' || !target.id) {
    return false
  }
  return Boolean(actor.isMember) && !Boolean(target.isMember) && actor.id !== target.id
}

export function applyModerationAction(mutedSet, actor, target, action) {
  const next = new Set(mutedSet instanceof Set ? mutedSet : [])
  if (!canModerate(actor, target)) {
    return next
  }
  if (action === 'mute') {
    next.add(target.id)
  } else if (action === 'unmute') {
    next.delete(target.id)
  }
  return next
}

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

function readKickedUntil(storage, nowMs) {
  if (!storage) return 0
  try {
    const raw = storage.getItem(KICK_STORAGE_KEY)
    const parsed = Number(raw)
    if (Number.isFinite(parsed) && parsed > nowMs) {
      return parsed
    }
    if (raw !== null) {
      storage.removeItem(KICK_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors
  }
  return 0
}

function writeKickedUntil(storage, untilMs) {
  if (!storage) return
  try {
    if (untilMs > 0) {
      storage.setItem(KICK_STORAGE_KEY, String(untilMs))
    } else {
      storage.removeItem(KICK_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

function makeSelfId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 12)
  }
  return `v-${Math.random().toString(36).slice(2, 10)}`
}

function makeMessageId(nowMs) {
  const rand = Math.random().toString(36).slice(2, 8)
  return `${nowMs.toString(36)}-${rand}`
}

export function createClubSyncManager({
  signalingUrl = DEFAULT_SIGNALING_URL,
  initialIsMember = false,
  initialAuthToken = '',
  memberConnectTimeoutMs = MEMBER_CONNECT_TIMEOUT_MS,
  memberHandoffGraceMs = MEMBER_HANDOFF_GRACE_MS,
  onPresence = () => {},
  onVisitors = () => {},
  onChatMessage = () => {},
  onInvite = () => {},
  onKicked = () => {},
  onModNotice = () => {},
  storage = defaultStorage(),
  BroadcasterClass = Broadcaster,
  ViewerClass = Viewer,
  randomFn = Math.random,
  nowFn = Date.now,
} = {}) {
  const selfId = makeSelfId()
  let isLocalMember = Boolean(initialIsMember)
  let authToken = typeof initialAuthToken === 'string' ? initialAuthToken.trim() : ''
  let activeSession = null
  let role = 'solo'
  let roomCode = ''
  let broadcaster = null
  let viewer = null
  let tickTimer = null
  let retryTimer = null
  let memberWaitTimer = null
  let kickTimers = new Set()
  let sessionToken = 0
  let lastLocalState = null
  let visitors = new Map()
  let viewerIdsByPeer = new Map()
  let peerByVisitorId = new Map()
  let verifiedMemberByPeer = new Map()
  let mutedIds = new Set()
  let chatHistory = []
  let seenChatIds = new Set()
  let kickedUntil = readKickedUntil(storage, nowFn())

  function activeKickedUntil() {
    const now = nowFn()
    if (kickedUntil > now) return kickedUntil
    if (kickedUntil !== 0) {
      kickedUntil = 0
      writeKickedUntil(storage, 0)
    }
    return 0
  }

  function toVisitorSummary(entry) {
    return {
      id: entry.id,
      name: entry.name || 'Kävijä',
      room: entry.room || 'main-hall',
      isMember: Boolean(entry.isMember),
      isMuted: mutedIds.has(entry.id),
      carriedBuild: sanitizeCarriedBuild(entry.carriedBuild),
      activeSession: sanitizeActiveSession(entry.activeSession),
    }
  }

  function toVisitorRenderable(entry) {
    const { updatedAt: _u, ...rest } = entry
    return {
      ...rest,
      isMember: Boolean(rest.isMember),
      isMuted: mutedIds.has(rest.id),
    }
  }

  function emitPresence(status, detail = '') {
    onPresence({
      status,
      roomCode,
      detail,
      selfId,
      kickedUntil: activeKickedUntil(),
      isMuted: mutedIds.has(selfId),
      mutedIds: Array.from(mutedIds),
      visitors: Array.from(visitors.values()).map(toVisitorSummary),
    })
  }

  function recordChatMessage(rawEntry) {
    if (!rawEntry || typeof rawEntry !== 'object') return null
    const text = sanitizeChatText(rawEntry.text)
    if (!text) return null
    const id = String(rawEntry.id || makeMessageId(nowFn()))
    if (seenChatIds.has(id)) return null
    seenChatIds.add(id)
    if (seenChatIds.size > MAX_CHAT_HISTORY * 5) {
      const oldest = seenChatIds.values().next().value
      if (oldest !== undefined) seenChatIds.delete(oldest)
    }
    const entry = {
      type: 'club_chat',
      id,
      senderId: String(rawEntry.senderId || ''),
      name: sanitizeChatText(rawEntry.name) || 'Kävijä',
      isMember: Boolean(rawEntry.isMember),
      room: String(rawEntry.room || 'main-hall'),
      text,
      ts: typeof rawEntry.ts === 'number' && Number.isFinite(rawEntry.ts) ? rawEntry.ts : nowFn(),
    }
    chatHistory.push(entry)
    if (chatHistory.length > MAX_CHAT_HISTORY) {
      chatHistory = chatHistory.slice(chatHistory.length - MAX_CHAT_HISTORY)
    }
    onChatMessage(entry)
    return entry
  }

  function clearRetryTimer() {
    if (retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
  }

  function clearMemberWaitTimer() {
    if (memberWaitTimer) {
      clearTimeout(memberWaitTimer)
      memberWaitTimer = null
    }
  }

  function clearKickTimers() {
    for (const id of kickTimers) {
      clearTimeout(id)
    }
    kickTimers.clear()
  }

  function hasAnyOtherMember() {
    for (const entry of visitors.values()) {
      if (entry && entry.isMember) return true
    }
    return false
  }

  function cleanup({ notifyRoom = false } = {}) {
    clearMemberWaitTimer()
    if (tickTimer) {
      clearInterval(tickTimer)
      tickTimer = null
    }
    clearKickTimers()
    if (broadcaster) {
      const b = broadcaster
      broadcaster = null
      try {
        b.stop({ notifyRoom })
      } catch {
        // ignore
      }
    }
    if (viewer) {
      const v = viewer
      viewer = null
      try {
        v.stop()
      } catch {
        // ignore
      }
    }
    visitors = new Map()
    viewerIdsByPeer = new Map()
    peerByVisitorId = new Map()
    verifiedMemberByPeer = new Map()
    onVisitors([])
  }

  function disconnectNoMember(reason = 'no-member-online', { notifyRoom = false } = {}) {
    sessionToken++
    clearRetryTimer()
    clearMemberWaitTimer()
    cleanup({ notifyRoom })
    mutedIds = new Set()
    role = 'solo'
    roomCode = ''
    emitPresence('no-member', reason)
  }

  function startMemberWaitTimer(expectedToken, timeoutMs, reason) {
    clearMemberWaitTimer()
    const waitMs = Math.max(10, Number(timeoutMs) || MEMBER_CONNECT_TIMEOUT_MS)
    memberWaitTimer = setTimeout(() => {
      memberWaitTimer = null
      if (sessionToken === expectedToken && !isLocalMember) {
        disconnectNoMember(reason)
      }
    }, waitMs)
  }

  function broadcastHostSnapshot() {
    if (!broadcaster || role !== 'host') return
    if (!isLocalMember) {
      setMemberStatus(false)
      return
    }
    const now = nowFn()
    visitors = pruneStaleVisitors(visitors, now)
    for (const [vid, pid] of Array.from(peerByVisitorId.entries())) {
      if (!visitors.has(vid)) {
        peerByVisitorId.delete(vid)
        viewerIdsByPeer.delete(pid)
      }
    }
    const list = Array.from(visitors.values()).map(toVisitorRenderable)
    if (lastLocalState) {
      list.push({
        ...lastLocalState,
        isMember: true,
        isMuted: mutedIds.has(selfId),
        activeSession,
      })
    } else {
      list.push({
        id: selfId,
        name: 'Jäsen',
        room: 'main-hall',
        isMember: true,
        isMuted: false,
        activeSession,
      })
    }
    broadcaster.broadcast({
      type: 'club_visitors',
      visitors: list,
      mutedIds: Array.from(mutedIds),
    })
    onVisitors(list.filter((v) => v.id !== selfId))
    emitPresence('hosting')
  }

  function applyLocalKickCooldown(byName = '') {
    kickedUntil = nowFn() + KICK_COOLDOWN_MS
    writeKickedUntil(storage, kickedUntil)
    sessionToken++
    clearRetryTimer()
    cleanup({ notifyRoom: false })
    mutedIds = new Set()
    role = 'solo'
    roomCode = ''
    onKicked({ byName: sanitizeChatText(byName), kickedUntil })
    emitPresence('kicked', sanitizeChatText(byName))
  }

  function handleHostModeration(actor, targetId, action) {
    if (action !== 'mute' && action !== 'unmute' && action !== 'kick') return false
    const target =
      targetId === selfId
        ? lastLocalState
          ? { ...lastLocalState, id: selfId, isMember: Boolean(lastLocalState.isMember) }
          : null
        : visitors.get(targetId)
    if (!canModerate(actor, target)) return false

    if (action === 'mute' || action === 'unmute') {
      mutedIds = applyModerationAction(mutedIds, actor, target, action)
      const notice = {
        type: 'club_mod_notice',
        muted: action === 'mute',
        byName: actor.name || 'Jäsen',
      }
      if (targetId === selfId) {
        onModNotice(notice)
      } else {
        const targetPeerId = peerByVisitorId.get(targetId)
        if (targetPeerId && broadcaster) {
          broadcaster.sendTo(targetPeerId, notice)
        }
      }
      broadcastHostSnapshot()
      return true
    }

    if (targetId === selfId) {
      applyLocalKickCooldown(actor.name || 'Jäsen')
      return true
    }

    const targetPeerId = peerByVisitorId.get(targetId)
    if (targetPeerId && broadcaster) {
      broadcaster.sendTo(targetPeerId, {
        type: 'club_kicked',
        byName: actor.name || 'Jäsen',
      })
      const dropRef = broadcaster
      const tid = setTimeout(() => {
        kickTimers.delete(tid)
        if (broadcaster === dropRef) {
          try {
            dropRef.dropViewer(targetPeerId)
          } catch {
            // ignore
          }
        }
      }, 150)
      kickTimers.add(tid)
      viewerIdsByPeer.delete(targetPeerId)
    }
    peerByVisitorId.delete(targetId)
    visitors.delete(targetId)
    broadcastHostSnapshot()
    return true
  }

  function resolvedPeerMemberFlag(peerId, claimed) {
    if (verifiedMemberByPeer.has(peerId)) {
      return Boolean(verifiedMemberByPeer.get(peerId))
    }
    return Boolean(claimed)
  }

  function handleHostParticipantMessage(peerId, msg) {
    if (!msg || typeof msg !== 'object') return

    if (msg.type === 'club_state' && msg.state && typeof msg.state.id === 'string') {
      const safe = msg.state
      if (!safe.id) return
      viewerIdsByPeer.set(peerId, safe.id)
      peerByVisitorId.set(safe.id, peerId)
      visitors.set(safe.id, {
        ...safe,
        isMember: resolvedPeerMemberFlag(peerId, safe.isMember),
        carriedBuild: sanitizeCarriedBuild(safe.carriedBuild),
        activeSession: sanitizeActiveSession(safe.activeSession),
        updatedAt: nowFn(),
      })
      return
    }

    const senderId = viewerIdsByPeer.get(peerId)
    if (!senderId) return
    const sender = visitors.get(senderId)
    if (!sender) return

    if (msg.type === 'club_chat') {
      if (mutedIds.has(senderId)) return
      const entry = recordChatMessage({
        id: msg.id || makeMessageId(nowFn()),
        senderId,
        name: sender.name || 'Kävijä',
        isMember: Boolean(sender.isMember),
        room: sender.room || 'main-hall',
        text: msg.text,
        ts: nowFn(),
      })
      if (entry && broadcaster) {
        broadcaster.broadcast(entry)
      }
      return
    }

    if (msg.type === 'club_invite') {
      if (mutedIds.has(senderId)) return
      const invite = validateInvitePayload({
        fromId: senderId,
        fromName: sender.name || 'Kävijä',
        stationId: msg.stationId,
        room: sender.room || msg.room || 'main-hall',
        sessionCode: msg.sessionCode || sender.activeSession?.code || '',
        sessionHash: msg.sessionHash || sender.activeSession?.hash || '',
        ts: nowFn(),
      })
      if (!invite) return
      const payload = { type: 'club_invite', ...invite }
      onInvite(invite)
      if (broadcaster) {
        broadcaster.broadcast(payload)
      }
      return
    }

    if (msg.type === 'club_mod') {
      handleHostModeration(
        { id: senderId, name: sender.name || 'Jäsen', isMember: Boolean(sender.isMember) },
        String(msg.targetId || ''),
        String(msg.action || ''),
      )
    }
  }

  function scheduleHostElectionRetry(expectedToken) {
    if (!isLocalMember || retryTimer || sessionToken !== expectedToken || activeKickedUntil() > 0) {
      return
    }
    const span = HOST_ELECTION_MAX_MS - HOST_ELECTION_MIN_MS + 1
    const delay = HOST_ELECTION_MIN_MS + Math.floor(Math.max(0, Math.min(0.9999, randomFn())) * span)
    retryTimer = setTimeout(() => {
      retryTimer = null
      if (sessionToken === expectedToken && isLocalMember && activeKickedUntil() === 0) {
        void joinSharedClub()
      }
    }, delay)
  }

  async function connectAsViewer(
    token,
    { waitReason = null, waitTimeoutMs = memberConnectTimeoutMs } = {},
  ) {
    if (sessionToken !== token) return 'cancelled'
    role = 'connecting'
    let sawLive = false
    if (!isLocalMember && waitReason) {
      startMemberWaitTimer(token, waitTimeoutMs, waitReason)
    }

    const candidateViewer = new ViewerClass({
      signalingUrl,
      roomId: SHARED_CLUB_ROOM,
      authToken,
      reconnectOnClosed: true,
      onStatus: (state) => {
        if (sessionToken !== token) return
        if (state === 'live' || state === 'connected' || state === 'open') {
          clearMemberWaitTimer()
          sawLive = true
          role = 'viewer'
          emitPresence('joined')
        } else if (state === 'ended' || state === 'closed') {
          if (isLocalMember) {
            scheduleHostElectionRetry(token)
          } else {
            startMemberWaitTimer(token, memberHandoffGraceMs, 'last-member-left')
          }
          emitPresence('connecting', 're-electing')
        } else if (state === 'connecting' || state === 'reconnecting') {
          if (!sawLive) emitPresence('connecting')
        } else if (state === 'error') {
          if (!isLocalMember) {
            disconnectNoMember(sawLive ? 'last-member-left' : 'no-member-online')
          } else {
            emitPresence('error', 'connection-error')
          }
        }
      },
      onChannelOpen: () => {
        if (sessionToken !== token || !viewer) return
        clearMemberWaitTimer()
        sawLive = true
        role = 'viewer'
        if (lastLocalState) {
          viewer.sendMessage({ type: 'club_state', state: lastLocalState })
        }
        emitPresence('joined')
      },
      onChannelClose: () => {
        if (sessionToken !== token) return
        if (isLocalMember) {
          scheduleHostElectionRetry(token)
        } else {
          startMemberWaitTimer(token, memberHandoffGraceMs, 'last-member-left')
        }
        emitPresence('connecting', 'channel-closed')
      },
      onSnapshot: (msg) => {
        if (sessionToken !== token || !msg || typeof msg !== 'object') return

        if (msg.type === 'club_closed_no_members') {
          if (isLocalMember) {
            scheduleHostElectionRetry(token)
          } else {
            disconnectNoMember('last-member-left')
          }
          return
        }

        if (msg.type === 'club_visitors' && Array.isArray(msg.visitors)) {
          const roomHasMember =
            isLocalMember || msg.visitors.some((v) => Boolean(v && v.isMember))
          if (!roomHasMember) {
            disconnectNoMember('last-member-left')
            return
          }
          clearMemberWaitTimer()
          if (Array.isArray(msg.mutedIds)) {
            mutedIds = new Set(msg.mutedIds.filter((id) => typeof id === 'string'))
          }
          const now = nowFn()
          const next = new Map()
          for (const v of msg.visitors) {
            if (v && typeof v.id === 'string' && v.id !== selfId) {
              next.set(v.id, {
                ...v,
                isMember: Boolean(v.isMember),
                updatedAt: now,
              })
            }
          }
          visitors = next
          role = 'viewer'
          sawLive = true
          onVisitors(Array.from(visitors.values()).map(toVisitorRenderable))
          emitPresence('joined')
          return
        }

        if (msg.type === 'club_chat') {
          recordChatMessage(msg)
          return
        }

        if (msg.type === 'club_invite') {
          const invite = validateInvitePayload(msg)
          if (invite && invite.fromId !== selfId) {
            onInvite(invite)
          }
          return
        }

        if (msg.type === 'club_mod_notice') {
          const nextMuted = new Set(mutedIds)
          if (msg.muted) nextMuted.add(selfId)
          else nextMuted.delete(selfId)
          mutedIds = nextMuted
          onModNotice({ muted: Boolean(msg.muted), byName: sanitizeChatText(msg.byName) })
          emitPresence(role === 'viewer' ? 'joined' : 'connecting')
          return
        }

        if (msg.type === 'club_kicked') {
          applyLocalKickCooldown(msg.byName || '')
        }
      },
    })

    viewer = candidateViewer
    try {
      await candidateViewer.start()
      if (sessionToken !== token || viewer !== candidateViewer) {
        try {
          candidateViewer.stop()
        } catch {
          // ignore
        }
        return 'cancelled'
      }
      tickTimer = setInterval(() => {
        if (viewer === candidateViewer && lastLocalState && role === 'viewer') {
          viewer.sendMessage({ type: 'club_state', state: lastLocalState })
        }
      }, 100)
      return sawLive ? 'viewer' : 'connecting'
    } catch (err) {
      if (sessionToken === token) {
        if (!isLocalMember) {
          disconnectNoMember('no-member-online')
        } else {
          cleanup({ notifyRoom: false })
          role = 'solo'
          roomCode = ''
          emitPresence('error', String(err?.message || err))
        }
      }
      return !isLocalMember ? 'no-member' : 'error'
    }
  }

  async function joinSharedClub() {
    const remainingKick = activeKickedUntil()
    if (remainingKick > 0) {
      role = 'solo'
      roomCode = ''
      emitPresence('kicked')
      return 'kicked'
    }

    clearRetryTimer()
    clearMemberWaitTimer()
    const token = ++sessionToken
    cleanup({ notifyRoom: false })
    mutedIds = new Set()
    roomCode = SHARED_CLUB_ROOM
    role = 'connecting'
    emitPresence('connecting')

    // Non-member guests can never open or host the Together room on their own;
    // they only connect as viewers if a logged-in member is actively hosting.
    if (!isLocalMember) {
      return connectAsViewer(token, {
        waitReason: 'no-member-online',
        waitTimeoutMs: memberConnectTimeoutMs,
      })
    }

    const candidateBroadcaster = new BroadcasterClass({
      signalingUrl,
      roomId: SHARED_CLUB_ROOM,
      authToken,
      reconnect: true,
      takeover: true,
      closeOnUnload: true,
      onParticipantJoin: (peerId, meta) => {
        if (sessionToken !== token || broadcaster !== candidateBroadcaster) return
        if (typeof meta?.verifiedMember === 'boolean') {
          verifiedMemberByPeer.set(peerId, meta.verifiedMember)
        }
      },
      onStatus: (state) => {
        if (sessionToken !== token || broadcaster !== candidateBroadcaster) return
        if (state === 'live' || state === 'open' || state === 'connected' || state === 'waiting') {
          emitPresence('hosting')
        } else if (state === 'reconnecting') {
          emitPresence('hosting', 'reconnecting')
        } else if (state === 'ended' || state === 'closed') {
          emitPresence('error', String(state))
        }
      },
      onParticipantMessage: (peerId, msg) => {
        if (sessionToken !== token || broadcaster !== candidateBroadcaster) return
        handleHostParticipantMessage(peerId, msg)
      },
      onParticipantLeave: (peerId) => {
        if (sessionToken !== token || broadcaster !== candidateBroadcaster) return
        verifiedMemberByPeer.delete(peerId)
        const vid = viewerIdsByPeer.get(peerId)
        if (vid) {
          visitors.delete(vid)
          peerByVisitorId.delete(vid)
          viewerIdsByPeer.delete(peerId)
        }
      },
    })

    try {
      await candidateBroadcaster.start()
      if (sessionToken !== token) {
        try {
          candidateBroadcaster.stop({ notifyRoom: false })
        } catch {
          // ignore
        }
        return 'cancelled'
      }
      broadcaster = candidateBroadcaster
      role = 'host'
      tickTimer = setInterval(broadcastHostSnapshot, 100)
      broadcastHostSnapshot()
      emitPresence('hosting')
      return 'host'
    } catch {
      try {
        candidateBroadcaster.stop({ notifyRoom: false })
      } catch {
        // ignore
      }
      if (sessionToken !== token) return 'cancelled'
      return connectAsViewer(token)
    }
  }

  function leaveRoom() {
    if (role === 'host' && broadcaster && !hasAnyOtherMember()) {
      try {
        broadcaster.broadcast({ type: 'club_closed_no_members' })
      } catch {
        // ignore
      }
    }
    sessionToken++
    clearRetryTimer()
    clearMemberWaitTimer()
    cleanup({ notifyRoom: true })
    mutedIds = new Set()
    role = 'solo'
    roomCode = ''
    emitPresence('solo')
  }

  function setMemberStatus(nextIsMember) {
    const next = Boolean(nextIsMember)
    const prev = isLocalMember
    isLocalMember = next
    if (lastLocalState) {
      lastLocalState = { ...lastLocalState, isMember: next }
    }
    if (!prev || next) return

    // Logged-in member signed out while in Together mode.
    if (role === 'host' && broadcaster) {
      if (!hasAnyOtherMember()) {
        try {
          broadcaster.broadcast({ type: 'club_closed_no_members' })
        } catch {
          // ignore
        }
        disconnectNoMember('last-member-left', { notifyRoom: true })
      } else {
        // Yield host so a remaining logged-in member takes over, and stay as guest viewer.
        const token = ++sessionToken
        clearRetryTimer()
        clearMemberWaitTimer()
        cleanup({ notifyRoom: true })
        role = 'connecting'
        emitPresence('connecting', 'yielding-host')
        void connectAsViewer(token, {
          waitReason: 'last-member-left',
          waitTimeoutMs: memberHandoffGraceMs,
        })
      }
      return
    }

    if (role === 'viewer') {
      if (!hasAnyOtherMember()) {
        disconnectNoMember('last-member-left')
      } else if (viewer && lastLocalState) {
        viewer.sendMessage({ type: 'club_state', state: lastLocalState })
      }
    }
  }

  function setAuthToken(nextToken) {
    authToken = typeof nextToken === 'string' ? nextToken.trim() : ''
  }

  function setActiveSession(nextSession) {
    activeSession = sanitizeActiveSession(nextSession)
    if (lastLocalState) {
      lastLocalState = { ...lastLocalState, activeSession }
    }
    if (role === 'host' && broadcaster) {
      broadcastHostSnapshot()
    } else if (role === 'viewer' && viewer && lastLocalState) {
      viewer.sendMessage({ type: 'club_state', state: lastLocalState })
    }
  }

  function pushLocalState(state) {
    const memberFlag =
      typeof state?.isMember === 'boolean' ? state.isMember : isLocalMember
    lastLocalState = {
      ...state,
      id: selfId,
      isMember: memberFlag,
      activeSession,
    }
    if (memberFlag !== isLocalMember) {
      setMemberStatus(memberFlag)
    }
  }

  function sendChat(rawText) {
    const text = sanitizeChatText(rawText)
    if (!text) return null
    if (mutedIds.has(selfId)) return null

    const entry = recordChatMessage({
      id: makeMessageId(nowFn()),
      senderId: selfId,
      name: lastLocalState?.name || 'Rakentaja',
      isMember: Boolean(lastLocalState?.isMember),
      room: lastLocalState?.room || 'main-hall',
      text,
      ts: nowFn(),
    })
    if (!entry) return null

    if (role === 'host' && broadcaster) {
      broadcaster.broadcast(entry)
    } else if (role === 'viewer' && viewer) {
      viewer.sendMessage({
        type: 'club_chat',
        id: entry.id,
        text: entry.text,
      })
    }
    return entry
  }

  function sendInvite(stationId, sessionOverride = null) {
    if (mutedIds.has(selfId) || (role !== 'host' && role !== 'viewer')) return false
    const liveSession =
      sanitizeActiveSession(sessionOverride) ||
      (activeSession && activeSession.stationId === stationId ? activeSession : null)
    const invite = validateInvitePayload({
      fromId: selfId,
      fromName: lastLocalState?.name || 'Rakentaja',
      stationId,
      room: lastLocalState?.room || 'main-hall',
      sessionCode: liveSession?.code || '',
      sessionHash: liveSession?.hash || '',
      ts: nowFn(),
    })
    if (!invite) return false

    if (role === 'host' && broadcaster) {
      broadcaster.broadcast({ type: 'club_invite', ...invite })
      return true
    }
    if (role === 'viewer' && viewer) {
      return viewer.sendMessage({
        type: 'club_invite',
        stationId: invite.stationId,
        room: invite.room,
        ...(invite.sessionCode ? { sessionCode: invite.sessionCode } : {}),
        ...(invite.sessionHash ? { sessionHash: invite.sessionHash } : {}),
      })
    }
    return false
  }

  function moderateVisitor(targetId, action) {
    const actor = {
      id: selfId,
      name: lastLocalState?.name || 'Jäsen',
      isMember: Boolean(lastLocalState?.isMember),
    }
    const target = visitors.get(targetId)
    if (!canModerate(actor, target)) return false
    if (action !== 'mute' && action !== 'unmute' && action !== 'kick') return false

    if (role === 'host' && broadcaster) {
      return handleHostModeration(actor, targetId, action)
    }
    if (role === 'viewer' && viewer) {
      return viewer.sendMessage({
        type: 'club_mod',
        targetId,
        action,
      })
    }
    return false
  }

  return {
    selfId,
    joinSharedClub,
    leaveRoom,
    setMemberStatus,
    setAuthToken,
    setActiveSession,
    pushLocalState,
    sendChat,
    sendInvite,
    moderateVisitor,
    getChatHistory: () => chatHistory.slice(),
    getState: () => ({
      role,
      roomCode,
      selfId,
      isMember: isLocalMember,
      kickedUntil: activeKickedUntil(),
      isMuted: mutedIds.has(selfId),
      mutedIds: Array.from(mutedIds),
    }),
  }
}
