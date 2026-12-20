/**
 * Optional lightweight multiplayer presence sync for Brick Club (`brick-club`).
 * Uses the Brick Family Cloudflare signaling Worker (`notes/signaling`) via
 * `Broadcaster` / `Viewer` from `brick-frame-game/runtime/share.js`.
 *
 * Pure helpers (`parseClubRoomFromHash`, `clubRoomShareHash`, `pruneStaleVisitors`)
 * are exported for Node unit tests.
 */
import {
  Broadcaster,
  Viewer,
  randomRoomId,
  DEFAULT_SIGNALING_URL,
} from './vendor/packages/brick-frame-game/runtime/share.js'

export const VISITOR_TTL_MS = 10_000
export const MAX_CLUB_ROOM_SIZE = 12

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

function makeSelfId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 12)
  }
  return `v-${Math.random().toString(36).slice(2, 10)}`
}

export function createClubSyncManager({
  signalingUrl = DEFAULT_SIGNALING_URL,
  onPresence = () => {},
  onVisitors = () => {},
} = {}) {
  const selfId = makeSelfId()
  let role = 'solo'
  let roomCode = ''
  let broadcaster = null
  let viewer = null
  let tickTimer = null
  let lastLocalState = null
  let visitors = new Map()
  let viewerIdsByPeer = new Map()

  function emitPresence(status, detail = '') {
    onPresence({
      status,
      roomCode,
      detail,
      selfId,
      visitors: Array.from(visitors.values()).map(({ updatedAt: _u, ...rest }) => rest),
    })
  }

  function broadcastHostSnapshot() {
    if (!broadcaster || role !== 'host') return
    const now = Date.now()
    visitors = pruneStaleVisitors(visitors, now)
    const list = Array.from(visitors.values()).map(({ updatedAt: _u, ...rest }) => rest)
    if (lastLocalState) {
      list.push(lastLocalState)
    }
    broadcaster.broadcast({ type: 'club_visitors', visitors: list })
    onVisitors(list.filter((v) => v.id !== selfId))
    emitPresence('hosting')
  }

  function cleanup() {
    if (tickTimer) {
      clearInterval(tickTimer)
      tickTimer = null
    }
    if (broadcaster) {
      try {
        broadcaster.stop()
      } catch {
        // ignore
      }
      broadcaster = null
    }
    if (viewer) {
      try {
        viewer.stop()
      } catch {
        // ignore
      }
      viewer = null
    }
    visitors = new Map()
    viewerIdsByPeer = new Map()
    onVisitors([])
  }

  function hostRoom(requestedCode = '') {
    cleanup()
    role = 'host'
    roomCode = String(requestedCode || randomRoomId(6)).toUpperCase()
    emitPresence('connecting')

    try {
      broadcaster = new Broadcaster({
        signalingUrl,
        roomId: roomCode,
        reconnect: true,
        onStatus: (state) => {
          if (state === 'open' || state === 'waiting' || state === 'connected' || state === 'live') {
            emitPresence('hosting')
          } else if (state === 'error' || state === 'closed') {
            emitPresence('error', String(state))
          }
        },
        onViewerMessage: (peerId, msg) => {
          if (!msg || typeof msg !== 'object') return
          if (msg.type === 'club_state' && msg.state && typeof msg.state.id === 'string') {
            const safe = msg.state
            viewerIdsByPeer.set(peerId, safe.id)
            visitors.set(safe.id, { ...safe, updatedAt: Date.now() })
          }
        },
        onViewerLeave: (peerId) => {
          const vid = viewerIdsByPeer.get(peerId)
          if (vid) {
            visitors.delete(vid)
            viewerIdsByPeer.delete(peerId)
          }
        },
      })
      broadcaster.start()
      tickTimer = setInterval(broadcastHostSnapshot, 100)
      emitPresence('hosting')
      return roomCode
    } catch (err) {
      cleanup()
      role = 'solo'
      roomCode = ''
      emitPresence('error', String(err?.message || err))
      return ''
    }
  }

  function joinRoom(code) {
    const clean = String(code ?? '').trim().toUpperCase()
    if (!/^[A-Za-z0-9]{4,12}$/.test(clean)) {
      emitPresence('error', 'invalid-code')
      return false
    }
    cleanup()
    role = 'viewer'
    roomCode = clean
    emitPresence('connecting')

    try {
      viewer = new Viewer({
        signalingUrl,
        roomId: roomCode,
        onStatus: (state) => {
          if (state === 'connected' || state === 'open' || state === 'live') {
            emitPresence('joined')
          } else if (state === 'ended' || state === 'closed') {
            emitPresence('error', 'host-left')
          } else if (state === 'error') {
            emitPresence('error', 'connection-error')
          }
        },
        onMessage: (msg) => {
          if (!msg || typeof msg !== 'object') return
          if (msg.type === 'club_visitors' && Array.isArray(msg.visitors)) {
            const now = Date.now()
            const next = new Map()
            for (const v of msg.visitors) {
              if (v && typeof v.id === 'string' && v.id !== selfId) {
                next.set(v.id, { ...v, updatedAt: now })
              }
            }
            visitors = next
            const list = Array.from(visitors.values()).map(({ updatedAt: _u, ...rest }) => rest)
            onVisitors(list)
            emitPresence('joined')
          }
        },
      })
      viewer.start()
      tickTimer = setInterval(() => {
        if (viewer && lastLocalState) {
          try {
            viewer.send({ type: 'club_state', state: lastLocalState })
          } catch {
            // channel not open yet
          }
        }
      }, 100)
      return true
    } catch (err) {
      cleanup()
      role = 'solo'
      roomCode = ''
      emitPresence('error', String(err?.message || err))
      return false
    }
  }

  function leaveRoom() {
    cleanup()
    role = 'solo'
    roomCode = ''
    emitPresence('solo')
  }

  function pushLocalState(state) {
    lastLocalState = { ...state, id: selfId }
  }

  return {
    selfId,
    hostRoom,
    joinRoom,
    leaveRoom,
    pushLocalState,
    getState: () => ({ role, roomCode, selfId }),
  }
}
