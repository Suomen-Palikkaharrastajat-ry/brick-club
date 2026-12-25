import './main.css'
import { loadCommunityFeed } from './club-community-feed.js'
import { createClubEngine } from './club-engine.js'
import {
  DEFAULT_POCKETBASE_URL,
  loadMemberClubProfile,
  saveMemberClubProfile,
} from './club-pocketbase.js'
import { createClubSyncManager } from './club-sync.js'
import { createClubTiltRelay } from './club-tilt-relay.js'
import { mountClub3dPreview } from './club-viewer-3d.js'
import { setupClubVirtualJoystick } from './club-virtual-joystick.js'
import {
  getInitAuth,
  triggerBackgroundAuthRefresh,
  wirePocketBaseAuthPorts,
} from './packages/app-toolkit/js/pocketbase-auth.js'
import { DEFAULT_SIGNALING_URL } from './vendor/packages/brick-frame-game/runtime/share.js'
import { Elm } from './src/Main.elm'

const PROFILE_STORAGE_KEY = 'palikkakehys.club.profile'
const CARRIED_STORAGE_KEY = 'palikkakehys.club.carriedBuild'
const TOGETHER_PREF_KEY = 'palikkakehys.club.togetherPref'
const TOGETHER_HINT_DATE_KEY = 'palikkakehys.club.togetherHintDate'
const loadPocketBase = () => import('pocketbase').then((m) => m.default)

function isAllowedCarryOrigin(origin) {
  if (typeof origin !== 'string' || !origin) return false
  try {
    const parsed = new URL(origin)
    if (parsed.protocol === 'https:') {
      return (
        parsed.hostname === 'palikkaharrastajat.fi' ||
        parsed.hostname.endsWith('.palikkaharrastajat.fi')
      )
    }
    if (parsed.protocol === 'http:') {
      return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
    }
    return false
  } catch {
    return false
  }
}

function localTodayDate() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function readJsonStorage(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function readStringStorage(key) {
  try {
    return localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}

function writeStringStorage(key, value) {
  try {
    if (value) {
      localStorage.setItem(key, String(value))
    } else {
      localStorage.removeItem(key)
    }
  } catch {
    // ignore storage errors
  }
}

function parseAuthUserId(modelJson) {
  if (!modelJson) return ''
  try {
    const parsed = typeof modelJson === 'string' ? JSON.parse(modelJson) : modelJson
    return typeof parsed?.id === 'string' ? parsed.id : ''
  } catch {
    return ''
  }
}

function readProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveProfile(profile) {
  try {
    const { isMember: _m, ...persistable } = profile || {}
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(persistable))
  } catch {
    // ignore storage errors
  }
}

function readInitialRoom() {
  const params = new URLSearchParams(window.location.search)
  const q = params.get('map') || params.get('room')
  if (q && ['main-hall', 'arcade', 'members'].includes(q.toLowerCase())) {
    return q.toLowerCase()
  }
  return 'main-hall'
}

const lang = 'fi'
document.documentElement.lang = lang

const signalingUrl = (import.meta.env.VITE_SIGNALING_URL || DEFAULT_SIGNALING_URL).replace(/\/+$/, '')
const coarsePointer =
  typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
const initialRoomId = readInitialRoom()

let catalog = null
try {
  const res = await fetch('./assets/woka-catalog.json')
  if (res.ok) catalog = await res.json()
} catch (err) {
  console.error('[brick-club] Could not load woka-catalog.json:', err)
}

const savedProfile = readProfile()
const savedCarriedBuild = readJsonStorage(CARRIED_STORAGE_KEY)
const togetherPref = readStringStorage(TOGETHER_PREF_KEY)
const lastTogetherHintDate = readStringStorage(TOGETHER_HINT_DATE_KEY)
const todayDate = localTodayDate()
const initAuth = getInitAuth()
let activeAuth = {
  token: initAuth.authToken || '',
  model: initAuth.authModel || '',
  userId: parseAuthUserId(initAuth.authModel),
}

let engine = null
let latestProfile = savedProfile
  ? { ...savedProfile, isMember: Boolean(activeAuth.token) }
  : null
let app = null

const TILT_STATION_IDS = new Set(['brick-racer', 'brick-sails'])

const tiltRelay = createClubTiltRelay({
  onStateChange: (state) => {
    app?.ports.onTiltRelayState?.send(state)
  },
})

const virtualJoystick = setupClubVirtualJoystick({
  onVector: (x, y) => {
    engine?.setTouchVector(x, y)
  },
})

const sync = createClubSyncManager({
  signalingUrl,
  initialIsMember: Boolean(activeAuth.token),
  initialAuthToken: activeAuth.token,
  onPresence: (payload) => {
    app?.ports.onPresenceChanged?.send(payload)
  },
  onVisitors: (list) => {
    engine?.setRemoteVisitors(list)
  },
  onChatMessage: (entry) => {
    if (entry.senderId === sync.selfId) {
      engine?.triggerSpeech(entry.text)
    } else if (entry.senderId) {
      engine?.showVisitorSpeech(entry.senderId, entry.text)
    }
    app?.ports.onChatMessage?.send(entry)
  },
  onInvite: (invite) => {
    app?.ports.onStationInvite?.send(invite)
  },
  onKicked: (payload) => {
    app?.ports.onKicked?.send(payload)
  },
  onModNotice: (payload) => {
    app?.ports.onModNotice?.send(payload)
  },
})

app = Elm.Main.init({
  node: document.getElementById('app'),
  flags: {
    coarsePointer,
    viewportWidth: window.innerWidth || 1280,
    tiltRelayNeedsPrompt: tiltRelay.getState() === 'prompt',
    initialRoomId,
    kickedUntil: sync.getState().kickedUntil,
    nowMs: Date.now(),
    baseUrl: new URL('./', window.location.href).toString(),
    savedProfile,
    savedCarriedBuild,
    togetherPref,
    todayDate,
    lastTogetherHintDate,
    catalog,
    authToken: initAuth.authToken,
    authModel: initAuth.authModel,
    pbBaseUrl: DEFAULT_POCKETBASE_URL,
  },
})

async function createAuthorizedPb(token, modelJson) {
  if (!token) return null
  const PB = await loadPocketBase()
  const pb = new PB(DEFAULT_POCKETBASE_URL)
  let record = null
  try {
    record = modelJson ? JSON.parse(modelJson) : null
  } catch {
    record = null
  }
  pb.authStore.save(token, record)
  return pb
}

async function syncCloudProfileOnSignIn(token, modelJson) {
  const userId = parseAuthUserId(modelJson)
  if (!token || !userId) return
  try {
    const pb = await createAuthorizedPb(token, modelJson)
    if (!pb || activeAuth.token !== token) return
    const cloudProfile = await loadMemberClubProfile(pb, userId)
    if (cloudProfile && activeAuth.token === token) {
      app?.ports.onCloudProfileLoaded?.send(cloudProfile)
    }
  } catch (err) {
    console.warn('[brick-club] Could not fetch cloud profile on sign-in:', err)
  }
}

wirePocketBaseAuthPorts(app, {
  loadPocketBase,
  provider: 'oidc',
})

function pushVisitorContextToActiveIframe() {
  const iframe = document.querySelector('iframe[data-station-iframe="true"]')
  if (!iframe || !iframe.contentWindow) return
  const rawSrc = iframe.getAttribute('src') || iframe.src
  if (!rawSrc) return
  try {
    const origin = new URL(rawSrc, window.location.href).origin
    if (!isAllowedCarryOrigin(origin)) return
    iframe.contentWindow.postMessage(
      {
        type: 'brick-club:visitor-context',
        name: String(latestProfile?.name || '').trim(),
        lang,
        isMember: Boolean(activeAuth.token || latestProfile?.isMember),
      },
      origin,
    )
  } catch {
    // ignore cross-window postMessage errors during iframe teardown
  }
}

document.addEventListener(
  'load',
  (event) => {
    const target = event?.target
    if (
      target &&
      typeof target.matches === 'function' &&
      target.matches('iframe[data-station-iframe="true"]')
    ) {
      pushVisitorContextToActiveIframe()
    }
  },
  true,
)

app.ports.saveAuthToken?.subscribe(({ token, model }) => {
  activeAuth = {
    token: token || '',
    model: model || '',
    userId: parseAuthUserId(model),
  }
  sync.setAuthToken(activeAuth.token)
  sync.setMemberStatus(Boolean(activeAuth.token))
  pushVisitorContextToActiveIframe()
  void syncCloudProfileOnSignIn(activeAuth.token, activeAuth.model)
})

app.ports.clearAuthToken?.subscribe(() => {
  activeAuth = { token: '', model: '', userId: '' }
  sync.setAuthToken('')
  sync.setMemberStatus(false)
  pushVisitorContextToActiveIframe()
})

app.ports.saveProfileToCloud?.subscribe(async (profile) => {
  if (!activeAuth.token || !activeAuth.userId) {
    app?.ports.onCloudSaveStatus?.send('local-only')
    return
  }
  app?.ports.onCloudSaveStatus?.send('saving')
  try {
    const pb = await createAuthorizedPb(activeAuth.token, activeAuth.model)
    if (!pb || !activeAuth.token) {
      app?.ports.onCloudSaveStatus?.send('local-only')
      return
    }
    const spriteBlob = engine ? await engine.exportAvatarPngBlob(profile?.avatar) : null
    const result = await saveMemberClubProfile(pb, activeAuth.userId, profile, spriteBlob)
    app?.ports.onCloudSaveStatus?.send(result.ok ? 'cloud' : 'local-only')
  } catch (err) {
    console.warn('[brick-club] Cloud avatar save failed:', err)
    app?.ports.onCloudSaveStatus?.send('local-only')
  }
})

if (initAuth.authToken && initAuth.authModel) {
  triggerBackgroundAuthRefresh(DEFAULT_POCKETBASE_URL, initAuth, {
    loadPocketBase,
    onInvalidAuth: () => window.location.reload(),
  })
  void syncCloudProfileOnSignIn(initAuth.authToken, initAuth.authModel)
}

let latestCarriedBuild = savedCarriedBuild

function canEnterClubRoom(targetRoom) {
  return targetRoom !== 'members' || Boolean(activeAuth.token || latestProfile?.isMember)
}

function mountEngine() {
  if (engine) return
  const host = document.getElementById('club-canvas-host')
  if (!host) {
    requestAnimationFrame(mountEngine)
    return
  }
  engine = createClubEngine({
    hostElement: host,
    catalog,
    initialRoomId: canEnterClubRoom(initialRoomId) ? initialRoomId : 'main-hall',
    initialProfile: latestProfile,
    canEnterRoom: canEnterClubRoom,
    onRoomChanged: (roomId) => app.ports.onRoomChanged?.send(roomId),
    onRoomAccessDenied: (targetRoom) => app.ports.onRoomAccessDenied?.send(targetRoom),
    onNearbyZoneChanged: (stationId) => app.ports.onNearbyZoneChanged?.send(stationId),
    onActivateZone: (stationId) => {
      virtualJoystick.reset()
      app.ports.onActivateZone?.send(stationId)
    },
    onStationTapGesture: (stationId) => {
      if (TILT_STATION_IDS.has(stationId)) {
        tiltRelay.requestPermissionFromGesture()
      }
    },
    onLocalState: (state) => sync.pushLocalState(state),
  })
  if (latestCarriedBuild) {
    engine.setCarriedBuild(latestCarriedBuild)
  }

  if (new URLSearchParams(window.location.search).get('testApi') === '1') {
    window.__brickClubTest = {
      snapshot: () => engine.snapshot(),
      switchRoom: (roomId, spawn) => engine.switchRoom(roomId, spawn),
      walkToTile: (col, row) => engine.walkToTile(col, row),
      activateZone: (stationId) => engine.activateZone(stationId),
      setAvatar: (avatar) => {
        latestProfile = { ...(latestProfile || {}), avatar }
        engine.setProfile(latestProfile)
      },
      triggerSpeech: (text) => engine.triggerSpeech(text),
      getChatHistory: () => sync.getChatHistory(),
    }
  }
}

app.ports.initEngine?.subscribe(() => {
  requestAnimationFrame(mountEngine)
})

app.ports.switchRoom?.subscribe((roomId) => {
  engine?.switchRoom(roomId, 'default')
})

app.ports.updateProfile?.subscribe((profile) => {
  latestProfile = profile
  if (typeof profile?.isMember === 'boolean') {
    sync.setMemberStatus(profile.isMember)
  }
  engine?.setProfile(profile)
  saveProfile(profile)
  pushVisitorContextToActiveIframe()
})

app.ports.setTouchVector?.subscribe(({ x, y }) => {
  engine?.setTouchVector(x, y)
})

app.ports.adjustZoom?.subscribe((delta) => {
  engine?.adjustZoom(delta)
})

app.ports.triggerEmote?.subscribe((emoji) => {
  engine?.triggerEmote(emoji)
})

app.ports.joinSharedClub?.subscribe(() => {
  void sync.joinSharedClub()
})

app.ports.leaveTogetherRoom?.subscribe(() => {
  sync.leaveRoom()
})

app.ports.sendChatMessage?.subscribe((text) => {
  sync.sendChat(text)
})

app.ports.sendStationInvite?.subscribe((payload) => {
  if (typeof payload === 'string') {
    sync.sendInvite(payload)
  } else if (payload && typeof payload === 'object') {
    const hasSession = Boolean(payload.sessionCode && payload.sessionHash)
    sync.sendInvite(
      payload.stationId,
      hasSession
        ? {
            stationId: payload.stationId,
            kind: 'room',
            code: payload.sessionCode,
            hash: payload.sessionHash,
          }
        : null,
    )
  }
})

app.ports.clearActiveSession?.subscribe(() => {
  sync.setActiveSession(null)
})

app.ports.mount3dPreview?.subscribe((request) => {
  requestAnimationFrame(() => {
    const host = document.getElementById('club-3d-preview-host')
    if (host) {
      void mountClub3dPreview(host, request)
    }
  })
})

app.ports.moderateVisitor?.subscribe(({ targetId, action }) => {
  sync.moderateVisitor(targetId, action)
})

app.ports.focusChatInput?.subscribe(() => {
  requestAnimationFrame(() => {
    const input = document.getElementById('club-chat-input')
    if (input) input.focus()
  })
})

app.ports.copyToClipboard?.subscribe(async (text) => {
  try {
    await navigator.clipboard.writeText(text)
    app.ports.onToast?.send('copied')
  } catch {
    app.ports.onToast?.send('copy-failed')
  }
})

app.ports.openExternalUrl?.subscribe((url) => {
  window.open(url, '_blank', 'noopener,noreferrer')
})

app.ports.saveCarriedBuild?.subscribe((value) => {
  try {
    if (value && typeof value === 'object') {
      localStorage.setItem(CARRIED_STORAGE_KEY, JSON.stringify(value))
    } else {
      localStorage.removeItem(CARRIED_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors
  }
})

app.ports.setCarriedBuild?.subscribe((value) => {
  latestCarriedBuild = value && typeof value === 'object' ? value : null
  engine?.setCarriedBuild(latestCarriedBuild)
})

app.ports.saveTogetherPref?.subscribe((pref) => {
  writeStringStorage(TOGETHER_PREF_KEY, pref === 'auto' || pref === 'solo' ? pref : '')
})

app.ports.saveTogetherHintDate?.subscribe((dateStr) => {
  writeStringStorage(TOGETHER_HINT_DATE_KEY, dateStr)
})

const GAME_TO_STATION_ID = {
  racer: 'brick-racer',
  sails: 'brick-sails',
  city: 'brick-city',
  play: 'brick-play',
}

window.addEventListener('message', (event) => {
  if (!isAllowedCarryOrigin(event.origin)) return
  const data = event.data
  if (!data || typeof data !== 'object') return

  if (data.type === 'brick-club:carry-build') {
    app?.ports.onBuildCarried?.send({
      game: String(data.game || ''),
      hash: String(data.hash || ''),
      title: String(data.title || '').slice(0, 60),
    })
    return
  }

  if (data.type === 'brick-club:session-state') {
    if (!data.active) {
      sync.setActiveSession(null)
      app?.ports.onLiveSessionChanged?.send(null)
      return
    }
    const game = String(data.game || '').toLowerCase().trim()
    const stationId = GAME_TO_STATION_ID[game] || ''
    if (!stationId) return
    const nextSession = {
      stationId,
      game,
      kind: String(data.kind || '').toLowerCase().trim(),
      code: String(data.code || '').trim().toUpperCase(),
      hash: String(data.hash || '').trim(),
    }
    sync.setActiveSession(nextSession)
    app?.ports.onLiveSessionChanged?.send(nextSession)
  }
})

void loadCommunityFeed().then((items) => {
  if (items.length > 0) {
    app?.ports.onCommunityFeedLoaded?.send(items)
  }
})

// Mount canvas automatically right after Elm renders `#club-canvas-host`.
requestAnimationFrame(mountEngine)
