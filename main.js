import './main.css'
import { createClubEngine } from './club-engine.js'
import {
  clubRoomShareHash,
  createClubSyncManager,
  parseClubRoomFromHash,
} from './club-sync.js'
import { DEFAULT_SIGNALING_URL } from './vendor/packages/brick-frame-game/runtime/share.js'
import { Elm } from './src/Main.elm'

const PROFILE_STORAGE_KEY = 'palikkakehys.club.profile'
const LANG_STORAGE_KEY = 'palikkakehys.club.lang'

function readLanguage() {
  try {
    const params = new URLSearchParams(window.location.search)
    const fromUrl = params.get('lang')
    if (fromUrl === 'fi' || fromUrl === 'en') {
      localStorage.setItem(LANG_STORAGE_KEY, fromUrl)
      return fromUrl
    }
    const stored = localStorage.getItem(LANG_STORAGE_KEY)
    if (stored === 'fi' || stored === 'en') return stored
    const nav = (navigator.language || 'fi').toLowerCase()
    return nav.startsWith('en') ? 'en' : 'fi'
  } catch {
    return 'fi'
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
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile))
  } catch {
    // ignore storage errors
  }
}

function readInitialRoom() {
  const params = new URLSearchParams(window.location.search)
  const q = params.get('map') || params.get('room')
  if (q && ['main-hall', 'arcade', 'gallery'].includes(q.toLowerCase())) {
    return q.toLowerCase()
  }
  return 'main-hall'
}

const lang = readLanguage()
document.documentElement.lang = lang

const signalingUrl = (import.meta.env.VITE_SIGNALING_URL || DEFAULT_SIGNALING_URL).replace(/\/+$/, '')
const coarsePointer =
  typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
const initialTogetherCode = parseClubRoomFromHash(window.location.href)
const initialRoomId = readInitialRoom()

let catalog = null
try {
  const res = await fetch('./assets/woka-catalog.json')
  if (res.ok) catalog = await res.json()
} catch (err) {
  console.error('[brick-club] Could not load woka-catalog.json:', err)
}

const savedProfile = readProfile()

const app = Elm.Main.init({
  node: document.getElementById('app'),
  flags: {
    language: lang,
    coarsePointer,
    initialRoomId,
    initialTogetherCode,
    baseUrl: new URL('./', window.location.href).toString(),
    savedProfile,
    catalog,
  },
})

let engine = null
let latestProfile = savedProfile

const sync = createClubSyncManager({
  signalingUrl,
  onPresence: (payload) => {
    app.ports.onPresenceChanged?.send(payload)
  },
  onVisitors: (list) => {
    engine?.setRemoteVisitors(list)
  },
})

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
    initialRoomId,
    initialProfile: latestProfile,
    onRoomChanged: (roomId) => app.ports.onRoomChanged?.send(roomId),
    onNearbyZoneChanged: (stationId) => app.ports.onNearbyZoneChanged?.send(stationId),
    onActivateZone: (stationId) => app.ports.onActivateZone?.send(stationId),
    onLocalState: (state) => sync.pushLocalState(state),
  })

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
  engine?.setProfile(profile)
  saveProfile(profile)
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

app.ports.saveLanguage?.subscribe((nextLang) => {
  document.documentElement.lang = nextLang
  try {
    localStorage.setItem(LANG_STORAGE_KEY, nextLang)
  } catch {
    // ignore
  }
})

app.ports.hostTogetherRoom?.subscribe(() => {
  const code = sync.hostRoom()
  if (code) {
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}${clubRoomShareHash(code)}`)
  }
})

app.ports.joinTogetherRoom?.subscribe((code) => {
  const ok = sync.joinRoom(code)
  if (ok) {
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}${clubRoomShareHash(code)}`)
  }
})

app.ports.leaveTogetherRoom?.subscribe(() => {
  sync.leaveRoom()
  history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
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

if (initialTogetherCode) {
  sync.joinRoom(initialTogetherCode)
}

// Mount canvas automatically right after Elm renders `#club-canvas-host`.
requestAnimationFrame(mountEngine)
