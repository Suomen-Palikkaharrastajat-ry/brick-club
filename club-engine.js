/**
 * Lightweight HTML5 2D Canvas Tiled engine for Brick Club (`brick-club`).
 *
 * Loads 100% WorkAdventure-compatible `.tmj` / `.json` Tiled maps:
 *   - Renders visual tilelayers below `floorLayer`, then Y-sorted characters
 *     (player, companion, remote visitors), then tilelayers above `floorLayer`.
 *   - Skips metadata-only tilelayers (`start`, `startLayer: true`, `exitUrl`, `collisions`).
 *   - Reads spawns from `start` / `startLayer: true` tilelayers (with `spawns` objectgroup fallback).
 *   - Reads exits from `exitUrl` tilelayers (with `exits` objectgroup fallback).
 *   - Reads interactive stations from `floorLayer` (`area` / `station` objects) and `zones`.
 *   - Supports optional `props` objectgroup fallback for custom maps.
 */
import { findGridPath } from './pathfinding.js'

const TILE_SIZE = 32
const SPRITE_W = 32
const SPRITE_H = 32
const WALK_SPEED = 148
const SPRINT_MULT = 1.65
const EMOTE_DURATION_MS = 2600
const SPEECH_DURATION_MS = 4500
const MAX_SPEECH_CHARS_PER_LINE = 26
const MAX_SPEECH_LINES = 4
const MAX_SPEECH_BUBBLE_WIDTH = 160

const GAME_COLORS = {
  racer: '#C91A09',
  sails: '#0284C7',
  city: '#FAC80A',
  play: '#237841',
}

// Classic RPG Maker / Pipoya 96x128 row indices
const DIR_ROW = {
  down: 0,
  left: 1,
  right: 2,
  up: 3,
}

function propsToMap(propsList) {
  const out = {}
  if (!Array.isArray(propsList)) return out
  for (const p of propsList) {
    if (p && typeof p.name === 'string') {
      out[p.name] = p.value
    }
  }
  return out
}

function resolveRelative(baseUrl, relPath) {
  try {
    return new URL(relPath, new URL(baseUrl, window.location.href)).toString()
  } catch {
    return relPath
  }
}

function extractRoomAndSpawn(exitUrl) {
  const raw = String(exitUrl ?? '')
  const [filePart, hashPart] = raw.split('#')
  const match = filePart.match(/([a-z0-9_-]+)\.(?:tmj|json)$/i)
  return {
    roomId: match ? match[1].toLowerCase() : '',
    spawn: hashPart ? hashPart.trim() : 'default',
  }
}

function cleanSpeechText(raw) {
  const collapsed = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!collapsed) return ''
  return Array.from(collapsed).slice(0, 140).join('').trim()
}

function wrapSpeechLines(text, maxChars = MAX_SPEECH_CHARS_PER_LINE, maxLines = MAX_SPEECH_LINES) {
  const clean = cleanSpeechText(text)
  if (!clean) return []
  const words = clean.split(' ')
  const lines = []
  let current = ''

  const pushChunkedWord = (word) => {
    const chars = Array.from(word)
    let i = 0
    while (i < chars.length && lines.length < maxLines) {
      lines.push(chars.slice(i, i + maxChars).join(''))
      i += maxChars
    }
  }

  for (const word of words) {
    if (lines.length >= maxLines) break
    if (!current) {
      if (Array.from(word).length > maxChars) {
        pushChunkedWord(word)
      } else {
        current = word
      }
    } else if (Array.from(current).length + 1 + Array.from(word).length <= maxChars) {
      current = `${current} ${word}`
    } else {
      lines.push(current)
      if (lines.length >= maxLines) {
        current = ''
        break
      }
      if (Array.from(word).length > maxChars) {
        pushChunkedWord(word)
        current = ''
      } else {
        current = word
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current)
  }
  return lines
}

function computeTileBounds(data, width, height, tileW, tileH) {
  let minC = width
  let minR = height
  let maxC = -1
  let maxR = -1
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (data[r * width + c] !== 0) {
        if (c < minC) minC = c
        if (c > maxC) maxC = c
        if (r < minR) minR = r
        if (r > maxR) maxR = r
      }
    }
  }
  if (maxC < minC || maxR < minR) return null
  return {
    x: minC * tileW,
    y: minR * tileH,
    w: (maxC - minC + 1) * tileW,
    h: (maxR - minR + 1) * tileH,
    cx: ((minC + maxC + 1) / 2) * tileW,
    cy: ((minR + maxR + 1) / 2) * tileH,
  }
}

export function createClubEngine({
  hostElement,
  catalog,
  initialRoomId = 'main-hall',
  initialProfile,
  onRoomChanged = () => {},
  onRoomAccessDenied = () => {},
  canEnterRoom = () => true,
  onNearbyZoneChanged = () => {},
  onActivateZone = () => {},
  onStationTapGesture = () => {},
  onLocalState = () => {},
}) {
  const canvas = document.createElement('canvas')
  canvas.id = 'club-canvas'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.display = 'block'
  canvas.style.cursor = 'pointer'
  canvas.style.imageRendering = 'pixelated'
  hostElement.innerHTML = ''
  hostElement.appendChild(canvas)

  const ctx = canvas.getContext('2d')
  const imageCache = new Map()
  const wokaCanvasCache = new Map()
  const mapCache = new Map()

  let rafId = null
  let lastTs = 0
  let disposed = false
  let viewW = 800
  let viewH = 600
  let dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1))
  let zoom = 1.65

  let roomId = initialRoomId
  let currentMap = null
  let isLoadingMap = false
  let transition = null // { phase: 'out'|'in', alpha: 0..1, targetRoom, targetSpawn, switching }

  let player = {
    x: 0,
    y: 0,
    dir: 'down',
    moving: false,
    animPhase: 0,
    emote: '',
    emoteUntil: 0,
    speech: '',
    speechUntil: 0,
  }
  let companion = {
    x: 0,
    y: 0,
    dir: 'down',
    moving: false,
    animPhase: 0,
  }
  let profile = initialProfile || {
    name: 'Rakentaja',
    avatar: { mode: 'preset', presetId: catalog?.presets?.[0]?.id || 'male1' },
    companion: 'cat1',
    isMember: false,
  }
  let carriedBuild = null
  let remoteVisitors = []
  const remoteSpeechState = new Map()
  let activePath = []
  let targetMarker = null
  let pendingActivateStationId = null
  let lastNearbyStationId = null
  let exitCooldownUntil = 0

  let camera = { x: 0, y: 0 }
  const keys = new Set()
  let touchVec = { x: 0, y: 0 }

  const presetUrlById = new Map((catalog?.presets || []).map((p) => [p.id, p.url]))
  const companionUrlById = new Map((catalog?.companions || []).map((c) => [c.id, c.url]))
  const layerUrlByKeyAndId = new Map()
  for (const [k, list] of Object.entries(catalog?.layers || {})) {
    for (const item of list) {
      layerUrlByKeyAndId.set(`${k}:${item.id}`, item.url)
    }
  }

  function loadImage(url) {
    if (!url) return Promise.resolve(null)
    if (imageCache.has(url)) return imageCache.get(url)
    const p = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => {
        console.warn('[brick-club] Failed to load image:', url)
        resolve(null)
      }
      img.src = url
    })
    imageCache.set(url, p)
    return p
  }

  function getCachedImage(url) {
    if (!url) return null
    const existing = imageCache.get(url)
    if (!existing) {
      loadImage(url)
      return null
    }
    if (existing._resolved !== undefined) return existing._resolved
    existing.then((img) => {
      existing._resolved = img
    })
    return null
  }

  function getWokaSprite(avatar) {
    if (!avatar || avatar.mode !== 'custom') {
      const id = avatar?.presetId || catalog?.presets?.[0]?.id || 'male1'
      const url = presetUrlById.get(id) || catalog?.presets?.[0]?.url
      return getCachedImage(url)
    }
    const parts = avatar.parts || {}
    const cacheKey = [
      parts.body || '',
      parts.eyes || '',
      parts.clothes || '',
      parts.hair || '',
      parts.hat || '',
      parts.accessory || '',
    ].join('|')
    const cached = wokaCanvasCache.get(cacheKey)
    if (cached && cached.ready) return cached.canvas
    if (!cached) {
      const entry = { ready: false, canvas: null }
      wokaCanvasCache.set(cacheKey, entry)
      const order = [
        ['body', parts.body],
        ['eyes', parts.eyes],
        ['clothes', parts.clothes],
        ['hair', parts.hair],
        ['hat', parts.hat],
        ['accessory', parts.accessory],
      ]
      const urls = order
        .map(([k, id]) => (id ? layerUrlByKeyAndId.get(`${k}:${id}`) : null))
        .filter(Boolean)
      Promise.all(urls.map(loadImage)).then((imgs) => {
        const off = document.createElement('canvas')
        off.width = 96
        off.height = 128
        const octx = off.getContext('2d')
        octx.imageSmoothingEnabled = false
        for (const img of imgs) {
          if (img) octx.drawImage(img, 0, 0)
        }
        entry.canvas = off
        entry.ready = true
      })
    }
    return null
  }

  function getCompanionSprite(companionId) {
    if (!companionId) return null
    const url = companionUrlById.get(companionId)
    return url ? getCachedImage(url) : null
  }

  function canvasToPngBlob(offscreen) {
    return new Promise((resolve) => {
      try {
        if (!offscreen || typeof offscreen.toBlob !== 'function') {
          resolve(null)
          return
        }
        offscreen.toBlob((blob) => resolve(blob || null), 'image/png')
      } catch {
        resolve(null)
      }
    })
  }

  async function exportAvatarPngBlob(targetAvatar = profile?.avatar) {
    if (typeof document === 'undefined') return null
    try {
      const off = document.createElement('canvas')
      off.width = 96
      off.height = 128
      const octx = off.getContext('2d')
      if (!octx) return null
      octx.imageSmoothingEnabled = false

      if (!targetAvatar || targetAvatar.mode !== 'custom') {
        const id = targetAvatar?.presetId || catalog?.presets?.[0]?.id || 'male1'
        const url = presetUrlById.get(id) || catalog?.presets?.[0]?.url
        if (!url) return null
        const img = await loadImage(url)
        if (!img) return null
        octx.drawImage(img, 0, 0, 96, 128)
        return canvasToPngBlob(off)
      }

      const parts = targetAvatar.parts || {}
      const order = [
        ['body', parts.body],
        ['eyes', parts.eyes],
        ['clothes', parts.clothes],
        ['hair', parts.hair],
        ['hat', parts.hat],
        ['accessory', parts.accessory],
      ]
      const urls = order
        .map(([k, id]) => (id ? layerUrlByKeyAndId.get(`${k}:${id}`) : null))
        .filter(Boolean)
      if (urls.length === 0) return null
      const imgs = await Promise.all(urls.map(loadImage))
      let drewAny = false
      for (const img of imgs) {
        if (img) {
          octx.drawImage(img, 0, 0, 96, 128)
          drewAny = true
        }
      }
      if (!drewAny) return null
      return canvasToPngBlob(off)
    } catch {
      return null
    }
  }

  async function loadMap(targetRoomId) {
    const cleanId = String(targetRoomId || 'main-hall').toLowerCase()
    const mapUrl = `./maps/${cleanId}.tmj`
    if (mapCache.has(cleanId)) {
      return mapCache.get(cleanId)
    }
    const res = await fetch(mapUrl)
    if (!res.ok) {
      throw new Error(`Failed to fetch map ${mapUrl}: HTTP ${res.status}`)
    }
    const raw = await res.json()
    const width = raw.width
    const height = raw.height
    const tileW = raw.tilewidth || TILE_SIZE
    const tileH = raw.tileheight || TILE_SIZE

    // Load embedded tilesets and track colliding GIDs
    const tilesets = []
    const collidingGids = new Set()
    for (const ts of raw.tilesets || []) {
      const imgUrl = ts.image ? resolveRelative(mapUrl, ts.image) : null
      const img = imgUrl ? await loadImage(imgUrl) : null
      tilesets.push({
        firstgid: ts.firstgid,
        tilecount: ts.tilecount || 0,
        columns: ts.columns || Math.max(1, Math.floor((ts.imagewidth || TILE_SIZE) / tileW)),
        tileW: ts.tilewidth || tileW,
        tileH: ts.tileheight || tileH,
        img,
      })
      for (const t of ts.tiles || []) {
        const tp = propsToMap(t.properties)
        if (tp.collides === true) {
          collidingGids.add(ts.firstgid + t.id)
        }
      }
    }

    const blocked = new Array(width * height).fill(false)
    const belowLayers = []
    const aboveLayers = []
    const spawns = []
    const exits = []
    const zones = []
    const props = []

    let seenFloorLayer = false

    for (const layer of raw.layers || []) {
      const lprops = propsToMap(layer.properties)

      if (layer.name === 'floorLayer' && layer.type === 'objectgroup') {
        seenFloorLayer = true
      }

      if (layer.type === 'tilelayer' && Array.isArray(layer.data)) {
        const isStartLayer = layer.name === 'start' || lprops.startLayer === true
        const isExitLayer = typeof lprops.exitUrl === 'string' && lprops.exitUrl.length > 0
        const isCollisionLayer = layer.name === 'collisions'

        if (isCollisionLayer) {
          for (let i = 0; i < layer.data.length; i++) {
            if (layer.data[i] !== 0) blocked[i] = true
          }
        } else if (isStartLayer) {
          const bounds = computeTileBounds(layer.data, width, height, tileW, tileH)
          if (bounds) {
            spawns.push({
              name: layer.name === 'start' ? 'default' : layer.name,
              x: bounds.cx,
              y: bounds.cy,
              dir: lprops.direction || 'down',
            })
          }
        } else if (isExitLayer) {
          const bounds = computeTileBounds(layer.data, width, height, tileW, tileH)
          if (bounds) {
            const parsed = extractRoomAndSpawn(lprops.exitUrl)
            exits.push({
              name: layer.name,
              targetRoom: lprops.targetRoom || parsed.roomId,
              targetSpawn: lprops.targetSpawn || parsed.spawn || 'default',
              label: lprops.label || lprops.targetRoom || parsed.roomId,
              x: bounds.x,
              y: bounds.y,
              w: bounds.w,
              h: bounds.h,
            })
          }
        } else {
          // Visual tilelayer — also check for per-tile `collides: true`
          for (let i = 0; i < layer.data.length; i++) {
            if (collidingGids.has(layer.data[i])) blocked[i] = true
          }
          if (layer.visible !== false) {
            if (seenFloorLayer) {
              aboveLayers.push(layer)
            } else {
              belowLayers.push(layer)
            }
          }
        }
      } else if (layer.type === 'objectgroup' && Array.isArray(layer.objects)) {
        for (const obj of layer.objects) {
          const p = propsToMap(obj.properties)
          if (layer.name === 'props' && p.image) {
            const imgUrl = resolveRelative(mapUrl, p.image)
            const img = await loadImage(imgUrl)
            props.push({
              id: obj.name || `prop-${obj.id}`,
              x: obj.x,
              y: obj.y,
              w: obj.width || tileW,
              h: obj.height || tileH,
              img,
              sortY: obj.y + (obj.height || tileH),
            })
          } else if (layer.name === 'spawns') {
            spawns.push({
              name: obj.name || 'default',
              x: obj.x + (obj.width || tileW) / 2,
              y: obj.y + (obj.height || tileH) / 2,
              dir: p.direction || 'down',
            })
          } else if (layer.name === 'exits' && p.exitUrl) {
            const parsed = extractRoomAndSpawn(p.exitUrl)
            exits.push({
              name: obj.name,
              targetRoom: p.targetRoom || parsed.roomId,
              targetSpawn: p.targetSpawn || parsed.spawn || 'default',
              label: p.label || p.targetRoom || parsed.roomId,
              x: obj.x,
              y: obj.y,
              w: obj.width || tileW,
              h: obj.height || tileH,
            })
          } else if (
            layer.name === 'floorLayer' ||
            layer.name === 'zones' ||
            obj.class === 'area' ||
            obj.type === 'area' ||
            obj.type === 'station'
          ) {
            if (p.stationId || p.openWebsite || p.action) {
              zones.push({
                stationId: p.stationId || obj.name,
                title: p.openWebsiteTitle || obj.name,
                url: p.openWebsite || '',
                action: p.action || '',
                accentColor: p.accentColor || '#FAC80A',
                x: obj.x,
                y: obj.y,
                w: obj.width || tileW,
                h: obj.height || tileH,
              })
            }
          }
        }
      }
    }

    const parsedMap = {
      id: cleanId,
      name: propsToMap(raw.properties).mapName || cleanId,
      width,
      height,
      tileW,
      tileH,
      pixelW: width * tileW,
      pixelH: height * tileH,
      tilesets,
      belowLayers,
      aboveLayers,
      blocked,
      props,
      zones,
      exits,
      spawns,
    }
    mapCache.set(cleanId, parsedMap)
    return parsedMap
  }

  function placeAtSpawn(map, spawnName = 'default') {
    const found =
      map.spawns.find((s) => s.name === spawnName) ||
      map.spawns.find((s) => s.name === 'default') ||
      { x: map.pixelW / 2, y: map.pixelH / 2, dir: 'down' }
    player.x = found.x
    player.y = found.y
    player.dir = found.dir || 'down'
    player.moving = false
    companion.x = found.x - 24
    companion.y = found.y + 8
    companion.dir = player.dir
    activePath = []
    pendingActivateStationId = null
    targetMarker = null
    camera.x = player.x
    camera.y = player.y
    exitCooldownUntil = performance.now() + 550
  }

  async function enterRoomImmediate(targetRoomId, spawnName = 'default', notify = true) {
    if (isLoadingMap) return
    isLoadingMap = true
    try {
      const map = await loadMap(targetRoomId)
      roomId = map.id
      currentMap = map
      zoom = alignZoom(zoom)
      placeAtSpawn(map, spawnName)
      lastNearbyStationId = null
      onNearbyZoneChanged('')
      if (notify) {
        onRoomChanged(roomId)
      }
    } catch (err) {
      console.error('[brick-club] enterRoomImmediate failed:', err)
    } finally {
      isLoadingMap = false
    }
  }

  function startRoomTransition(targetRoom, targetSpawn = 'default') {
    if (transition || isLoadingMap) return
    if (!canEnterRoom(targetRoom)) {
      onRoomAccessDenied(targetRoom)
      return
    }
    if (targetRoom === roomId && currentMap) {
      placeAtSpawn(currentMap, targetSpawn)
      return
    }
    transition = {
      phase: 'out',
      alpha: 0,
      targetRoom,
      targetSpawn,
      switching: false,
    }
  }

  function isBlockedAtPixel(px, py) {
    if (!currentMap) return true
    const halfW = 10
    const footH = 7
    const corners = [
      [px - halfW, py - footH],
      [px + halfW, py - footH],
      [px - halfW, py + footH],
      [px + halfW, py + footH],
    ]
    for (const [cx, cy] of corners) {
      const col = Math.floor(cx / currentMap.tileW)
      const row = Math.floor(cy / currentMap.tileH)
      if (col < 0 || row < 0 || col >= currentMap.width || row >= currentMap.height) {
        return true
      }
      if (currentMap.blocked[row * currentMap.width + col]) {
        return true
      }
    }
    return false
  }

  function findNearbyZone() {
    if (!currentMap) return null
    for (const z of currentMap.zones) {
      if (
        player.x >= z.x &&
        player.x <= z.x + z.w &&
        player.y >= z.y &&
        player.y <= z.y + z.h
      ) {
        return z
      }
    }
    return null
  }

  function findOverlappingExit() {
    if (!currentMap || performance.now() < exitCooldownUntil) return null
    for (const e of currentMap.exits) {
      if (
        player.x >= e.x - 4 &&
        player.x <= e.x + e.w + 4 &&
        player.y >= e.y - 4 &&
        player.y <= e.y + e.h + 4
      ) {
        return e
      }
    }
    return null
  }

  function nudgeAwayFromExit(exit) {
    if (!currentMap || !exit) return
    const exitCx = exit.x + exit.w / 2
    const exitCy = exit.y + exit.h / 2
    const rawDx = currentMap.pixelW / 2 - exitCx
    const rawDy = currentMap.pixelH / 2 - exitCy
    const len = Math.hypot(rawDx, rawDy)
    const dx = len > 0.001 ? rawDx / len : 1
    const dy = len > 0.001 ? rawDy / len : 0
    const dist = 28
    const candidates = [
      [player.x + dx * dist, player.y + dy * dist],
      [player.x + dx * dist, player.y],
      [player.x, player.y + dy * dist],
    ]
    for (const [nx, ny] of candidates) {
      if (!isBlockedAtPixel(nx, ny)) {
        player.x = nx
        player.y = ny
        return
      }
    }
  }

  function resolveTilesetForGid(map, gid) {
    if (gid <= 0) return null
    for (const ts of map.tilesets) {
      if (gid >= ts.firstgid && gid < ts.firstgid + ts.tilecount) {
        return ts
      }
    }
    return null
  }

  function drawTileLayerObj(layer) {
    if (!currentMap || !layer) return
    const { width, height, tileW, tileH } = currentMap
    const data = layer.data
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        const gid = data[r * width + c]
        if (gid === 0) continue
        const ts = resolveTilesetForGid(currentMap, gid)
        if (!ts || !ts.img) continue
        const localId = gid - ts.firstgid
        const sx = (localId % ts.columns) * ts.tileW
        const sy = Math.floor(localId / ts.columns) * ts.tileH
        ctx.drawImage(ts.img, sx, sy, ts.tileW, ts.tileH, c * tileW, r * tileH, tileW, tileH)
      }
    }
  }

  function drawRoundedRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + rr, y)
    ctx.arcTo(x + w, y, x + w, y + h, rr)
    ctx.arcTo(x + w, y + h, x, y + h, rr)
    ctx.arcTo(x, y + h, x, y, rr)
    ctx.arcTo(x, y, x + w, y, rr)
    ctx.closePath()
  }

  function drawCharacter(
    sprite,
    x,
    y,
    dir,
    moving,
    animPhase,
    label,
    emote,
    isSelf,
    isMember = false,
    speech = '',
    carried = null,
  ) {
    ctx.fillStyle = 'rgba(5, 19, 29, 0.34)'
    ctx.beginPath()
    ctx.ellipse(x, y + 7, 10, 4.5, 0, 0, Math.PI * 2)
    ctx.fill()

    if (sprite) {
      const row = DIR_ROW[dir] ?? 0
      const frame = moving ? [0, 1, 2, 1][Math.floor(animPhase) % 4] : 1
      ctx.drawImage(
        sprite,
        frame * SPRITE_W,
        row * SPRITE_H,
        SPRITE_W,
        SPRITE_H,
        Math.round(x - SPRITE_W / 2),
        Math.round(y - SPRITE_H + 10),
        SPRITE_W,
        SPRITE_H,
      )
    } else {
      ctx.fillStyle = isSelf ? '#FAC80A' : '#38BDF8'
      ctx.beginPath()
      ctx.arc(x, y - 8, 9, 0, Math.PI * 2)
      ctx.fill()
    }

    if (label) {
      ctx.save()
      ctx.font = '600 9px Outfit, system-ui, sans-serif'
      const starText = isMember ? '★ ' : ''
      const starW = isMember ? ctx.measureText(starText).width : 0
      const nameW = ctx.measureText(label).width
      const pillW = starW + nameW + 10
      const pillH = 14
      const px = Math.round(x - pillW / 2)
      const py = Math.round(y - SPRITE_H - 6)
      ctx.fillStyle = isSelf ? 'rgba(5, 19, 29, 0.84)' : 'rgba(15, 23, 42, 0.80)'
      drawRoundedRect(px, py, pillW, pillH, 7)
      ctx.fill()
      if (isMember) {
        ctx.strokeStyle = '#FAC80A'
        ctx.lineWidth = 1.5
        ctx.stroke()
      } else if (isSelf) {
        ctx.strokeStyle = 'rgba(250, 200, 10, 0.65)'
        ctx.lineWidth = 1
        ctx.stroke()
      }
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const textStartX = px + 5
      if (isMember) {
        ctx.fillStyle = '#FAC80A'
        ctx.fillText(starText, textStartX, py + pillH / 2 + 0.5)
      }
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(label, textStartX + starW, py + pillH / 2 + 0.5)
      ctx.restore()
    }

    if (carried && carried.game && GAME_COLORS[carried.game]) {
      ctx.save()
      const bx = Math.round(x + 11)
      const by = Math.round(y - 16)
      ctx.fillStyle = GAME_COLORS[carried.game]
      drawRoundedRect(bx - 5, by - 5, 10, 10, 3)
      ctx.fill()
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = '#FFFFFF'
      ctx.beginPath()
      ctx.arc(bx - 2, by - 1, 1.1, 0, Math.PI * 2)
      ctx.arc(bx + 2, by - 1, 1.1, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    let bubbleBaseY = y - SPRITE_H - 12

    if (emote) {
      ctx.save()
      const bx = x
      const by = y - SPRITE_H - 22
      ctx.fillStyle = '#FFFFFF'
      drawRoundedRect(bx - 12, by - 10, 24, 18, 8)
      ctx.fill()
      ctx.font = '12px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(emote, bx, by - 1)
      ctx.restore()
      bubbleBaseY = by - 14
    }

    if (speech) {
      const lines = wrapSpeechLines(speech, MAX_SPEECH_CHARS_PER_LINE, MAX_SPEECH_LINES)
      if (lines.length > 0) {
        ctx.save()
        ctx.font = '600 9px Outfit, system-ui, sans-serif'
        const padX = 8
        const padY = 5
        const lineH = 11.5
        const maxInnerW = MAX_SPEECH_BUBBLE_WIDTH - padX * 2
        const clippedLines = lines.map((line) => {
          if (ctx.measureText(line).width <= maxInnerW) return line
          let out = line
          while (out.length > 1 && ctx.measureText(`${out}…`).width > maxInnerW) {
            out = out.slice(0, -1)
          }
          return `${out}…`
        })
        const widest = clippedLines.reduce((acc, l) => Math.max(acc, ctx.measureText(l).width), 16)
        const bw = Math.min(MAX_SPEECH_BUBBLE_WIDTH, Math.ceil(widest + padX * 2))
        const bh = Math.ceil(clippedLines.length * lineH + padY * 2)
        const bx = Math.round(x - bw / 2)
        const tailH = 5
        const by = Math.round(bubbleBaseY - tailH - bh)

        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)'
        ctx.strokeStyle = isMember ? 'rgba(250, 200, 10, 0.9)' : 'rgba(5, 19, 29, 0.30)'
        ctx.lineWidth = isMember ? 1.4 : 1
        drawRoundedRect(bx, by, bw, bh, 8)
        ctx.fill()
        ctx.stroke()

        // Speech tail triangle
        ctx.beginPath()
        ctx.moveTo(x - 4, by + bh - 0.5)
        ctx.lineTo(x + 4, by + bh - 0.5)
        ctx.lineTo(x, by + bh + tailH)
        ctx.closePath()
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)'
        ctx.fill()
        ctx.strokeStyle = isMember ? 'rgba(250, 200, 10, 0.9)' : 'rgba(5, 19, 29, 0.30)'
        ctx.beginPath()
        ctx.moveTo(x - 4, by + bh)
        ctx.lineTo(x, by + bh + tailH)
        ctx.lineTo(x + 4, by + bh)
        ctx.stroke()

        ctx.fillStyle = '#05131D'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        for (let i = 0; i < clippedLines.length; i++) {
          const ly = by + padY + lineH * i + lineH / 2
          ctx.fillText(clippedLines[i], x, ly)
        }
        ctx.restore()
      }
    }
  }

  function resize() {
    const rect = hostElement.getBoundingClientRect()
    viewW = Math.max(1, Math.round(rect.width))
    viewH = Math.max(1, Math.round(rect.height))
    dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1))
    zoom = alignZoom(zoom)
    canvas.width = Math.round(viewW * dpr)
    canvas.height = Math.round(viewH * dpr)
  }

  function alignZoom(value) {
    const tilePixelSpan = (currentMap?.tileW || TILE_SIZE) * dpr
    return Math.round(value * tilePixelSpan) / tilePixelSpan
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect()
    const sx = clientX - rect.left
    const sy = clientY - rect.top
    return {
      x: camera.x + (sx - viewW / 2) / zoom,
      y: camera.y + (sy - viewH / 2) / zoom,
    }
  }

  function isTextInputFocused() {
    const el = document.activeElement
    if (!el) return false
    const tag = el.tagName?.toLowerCase()
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable
  }

  function handleKeyDown(e) {
    if (isTextInputFocused()) return
    const k = e.key.toLowerCase()
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault()
    }
    if (k === 'e' || k === 'enter' || k === ' ') {
      const z = findNearbyZone()
      if (z && !e.repeat) {
        onActivateZone(z.stationId)
        return
      }
    }
    keys.add(k)
  }

  function handleKeyUp(e) {
    keys.delete(e.key.toLowerCase())
  }

  function handlePointerDown(e) {
    if (!currentMap || transition) return
    if (e.button !== undefined && e.button !== 0) return
    const world = screenToWorld(e.clientX, e.clientY)
    const goalCol = Math.floor(world.x / currentMap.tileW)
    const goalRow = Math.floor(world.y / currentMap.tileH)
    if (goalCol < 0 || goalRow < 0 || goalCol >= currentMap.width || goalRow >= currentMap.height) {
      return
    }

    let clickedStationId = null
    for (const z of currentMap.zones) {
      if (world.x >= z.x && world.x <= z.x + z.w && world.y >= z.y - 48 && world.y <= z.y + z.h) {
        clickedStationId = z.stationId
        break
      }
    }

    if (clickedStationId) {
      onStationTapGesture(clickedStationId)
    }

    const nearby = findNearbyZone()
    if (clickedStationId && nearby && nearby.stationId === clickedStationId) {
      onActivateZone(clickedStationId)
      return
    }

    const startCol = Math.floor(player.x / currentMap.tileW)
    const startRow = Math.floor(player.y / currentMap.tileH)
    const path = findGridPath(
      { width: currentMap.width, height: currentMap.height, blocked: currentMap.blocked },
      startCol,
      startRow,
      goalCol,
      goalRow,
    )
    activePath = path
    pendingActivateStationId = clickedStationId
    const lastStep = path[path.length - 1]
    if (lastStep) {
      targetMarker = {
        col: lastStep.col,
        row: lastStep.row,
        expiresAt: performance.now() + 900,
      }
    }
  }

  function handleWheel(e) {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    zoom = alignZoom(Math.max(1.0, Math.min(3.0, zoom + (e.deltaY < 0 ? 0.15 : -0.15))))
  }

  function update(dt, now) {
    if (transition) {
      if (transition.phase === 'out') {
        transition.alpha = Math.min(1, transition.alpha + dt * 4.5)
        if (transition.alpha >= 1 && !transition.switching) {
          transition.switching = true
          enterRoomImmediate(transition.targetRoom, transition.targetSpawn, true).then(() => {
            if (transition) transition.phase = 'in'
          })
        }
      } else {
        transition.alpha = Math.max(0, transition.alpha - dt * 4.0)
        if (transition.alpha <= 0) {
          transition = null
        }
      }
    }

    if (!currentMap) return

    let vx = 0
    let vy = 0
    if (!isTextInputFocused()) {
      if (keys.has('w') || keys.has('arrowup')) vy -= 1
      if (keys.has('s') || keys.has('arrowdown')) vy += 1
      if (keys.has('a') || keys.has('arrowleft')) vx -= 1
      if (keys.has('d') || keys.has('arrowright')) vx += 1
    }
    if (Math.hypot(touchVec.x, touchVec.y) > 0.1) {
      vx = touchVec.x
      vy = touchVec.y
    }

    let moved = false
    const sprinting = keys.has('shift')
    const speed = WALK_SPEED * (sprinting ? SPRINT_MULT : 1)

    if (vx !== 0 || vy !== 0) {
      activePath = []
      pendingActivateStationId = null
      const len = Math.hypot(vx, vy)
      vx /= len
      vy /= len
      const dx = vx * speed * dt
      const dy = vy * speed * dt

      if (!isBlockedAtPixel(player.x + dx, player.y)) {
        player.x += dx
        moved = true
      }
      if (!isBlockedAtPixel(player.x, player.y + dy)) {
        player.y += dy
        moved = true
      }
      player.dir =
        Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up'
    } else if (activePath.length > 0) {
      const next = activePath[0]
      const tx = next.col * currentMap.tileW + currentMap.tileW / 2
      const ty = next.row * currentMap.tileH + currentMap.tileH / 2
      const dx = tx - player.x
      const dy = ty - player.y
      const dist = Math.hypot(dx, dy)
      const step = speed * dt
      if (dist <= step) {
        player.x = tx
        player.y = ty
        activePath.shift()
        moved = true
        if (activePath.length === 0 && pendingActivateStationId) {
          const toOpen = pendingActivateStationId
          pendingActivateStationId = null
          onActivateZone(toOpen)
        }
      } else {
        player.x += (dx / dist) * step
        player.y += (dy / dist) * step
        player.dir =
          Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
        moved = true
      }
    }

    player.moving = moved
    if (moved) {
      player.animPhase += dt * (sprinting ? 11 : 8)
    }

    const cdx = player.x - companion.x
    const cdy = player.y - companion.y
    const cdist = Math.hypot(cdx, cdy)
    if (cdist > 34) {
      const cspeed = Math.min(speed * 1.15, (cdist - 26) * 4.5)
      companion.x += (cdx / cdist) * cspeed * dt
      companion.y += (cdy / cdist) * cspeed * dt
      companion.dir =
        Math.abs(cdx) > Math.abs(cdy) ? (cdx > 0 ? 'right' : 'left') : cdy > 0 ? 'down' : 'up'
      companion.moving = true
      companion.animPhase += dt * 9
    } else {
      companion.moving = false
    }

    if (player.emote && now > player.emoteUntil) {
      player.emote = ''
    }
    if (player.speech && now > player.speechUntil) {
      player.speech = ''
    }

    const nearby = findNearbyZone()
    const nextNearbyId = nearby ? nearby.stationId : ''
    if (nextNearbyId !== lastNearbyStationId) {
      lastNearbyStationId = nextNearbyId
      onNearbyZoneChanged(nextNearbyId)
    }

    const exit = findOverlappingExit()
    if (exit && !transition) {
      if (!canEnterRoom(exit.targetRoom)) {
        activePath = []
        targetMarker = null
        pendingActivateStationId = null
        nudgeAwayFromExit(exit)
        exitCooldownUntil = performance.now() + 1800
        onRoomAccessDenied(exit.targetRoom)
      } else {
        startRoomTransition(exit.targetRoom, exit.targetSpawn)
      }
    }

    const lerp = 1 - Math.exp(-dt * 8)
    camera.x += (player.x - camera.x) * lerp
    camera.y += (player.y - camera.y) * lerp
    const halfViewW = viewW / (2 * zoom)
    const halfViewH = viewH / (2 * zoom)
    if (currentMap.pixelW <= halfViewW * 2) {
      camera.x = currentMap.pixelW / 2
    } else {
      camera.x = Math.max(halfViewW, Math.min(currentMap.pixelW - halfViewW, camera.x))
    }
    if (currentMap.pixelH <= halfViewH * 2) {
      camera.y = currentMap.pixelH / 2
    } else {
      camera.y = Math.max(halfViewH, Math.min(currentMap.pixelH - halfViewH, camera.y))
    }

    onLocalState({
      name: profile.name,
      room: roomId,
      x: Math.round(player.x),
      y: Math.round(player.y),
      dir: player.dir,
      moving: player.moving,
      avatar: profile.avatar,
      companion: profile.companion,
      emote: player.emote,
      speech: player.speech,
      speechUntil: player.speechUntil,
      isMember: Boolean(profile.isMember),
      carriedBuild: carriedBuild ? { game: carriedBuild.game, title: carriedBuild.title } : null,
    })
  }

  function render(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#05131D'
    ctx.fillRect(0, 0, viewW, viewH)
    if (!currentMap) return

    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.translate(
      Math.round((viewW / 2 - Math.round(camera.x) * zoom) * dpr) / dpr,
      Math.round((viewH / 2 - Math.round(camera.y) * zoom) * dpr) / dpr,
    )
    ctx.scale(zoom, zoom)

    // Render every visible tilelayer below `floorLayer`
    for (const layer of currentMap.belowLayers) {
      drawTileLayerObj(layer)
    }

    // Pulsing portal zone indicators
    const pulse = 0.22 + 0.14 * Math.sin(now / 380)
    for (const z of currentMap.zones) {
      const isNear = lastNearbyStationId === z.stationId
      ctx.save()
      ctx.strokeStyle = z.accentColor
      ctx.globalAlpha = isNear ? 0.92 : pulse + 0.25
      ctx.lineWidth = isNear ? 2.5 : 1.5
      drawRoundedRect(z.x + 6, z.y + 6, z.w - 12, z.h - 12, 10)
      ctx.stroke()
      ctx.fillStyle = z.accentColor
      ctx.globalAlpha = isNear ? 0.22 : pulse * 0.45
      ctx.fill()
      ctx.restore()
    }

    // Click-to-walk marker
    if (targetMarker && now < targetMarker.expiresAt && activePath.length > 0) {
      const tx = targetMarker.col * currentMap.tileW + currentMap.tileW / 2
      const ty = targetMarker.row * currentMap.tileH + currentMap.tileH / 2
      const r = 6 + 3 * Math.sin(now / 120)
      ctx.save()
      ctx.strokeStyle = '#FAC80A'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(tx, ty, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // Y-sorted optional props + companion + player + remote visitors
    const drawables = []
    for (const p of currentMap.props) {
      if (!p.img) continue
      drawables.push({
        sortY: p.sortY,
        draw: () => ctx.drawImage(p.img, p.x, p.y, p.w, p.h),
      })
    }

    if (profile.companion) {
      const compSprite = getCompanionSprite(profile.companion)
      drawables.push({
        sortY: companion.y + 4,
        draw: () =>
          drawCharacter(
            compSprite,
            companion.x,
            companion.y,
            companion.dir,
            companion.moving,
            companion.animPhase,
            '',
            '',
            false,
          ),
      })
    }

    const selfSprite = getWokaSprite(profile.avatar)
    drawables.push({
      sortY: player.y + 8,
      draw: () =>
        drawCharacter(
          selfSprite,
          player.x,
          player.y,
          player.dir,
          player.moving,
          player.animPhase,
          profile.name,
          player.emote,
          true,
          Boolean(profile.isMember),
          player.speech,
          carriedBuild,
        ),
    })

    for (const rv of remoteVisitors) {
      if (rv.room !== roomId) continue
      const rSprite = getWokaSprite(rv.avatar)
      const rvSpeechEntry = remoteSpeechState.get(rv.id)
      const rvSpeech =
        rvSpeechEntry && now <= rvSpeechEntry.until ? rvSpeechEntry.text : ''
      drawables.push({
        sortY: (rv.y || 0) + 8,
        draw: () =>
          drawCharacter(
            rSprite,
            rv.x || 0,
            rv.y || 0,
            rv.dir || 'down',
            Boolean(rv.moving),
            now / 140,
            rv.name || 'Kävijä',
            rv.emote || '',
            false,
            Boolean(rv.isMember),
            rvSpeech,
            rv.carriedBuild || null,
          ),
      })
    }

    drawables.sort((a, b) => a.sortY - b.sortY)
    for (const item of drawables) {
      item.draw()
    }

    // Render every visible tilelayer above `floorLayer`
    for (const layer of currentMap.aboveLayers) {
      drawTileLayerObj(layer)
    }

    // Floating station signs
    ctx.save()
    ctx.font = '700 10px Outfit, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const z of currentMap.zones) {
      const isNear = lastNearbyStationId === z.stationId
      const cx = z.x + z.w / 2
      // Surround building tables (h >= 96) have their sprite inside the zone,
      // while standard desk/cabinet zones (h == 64) sit immediately south of a
      // 64x64 station sprite — lift their label above the sprite so art stays clear.
      const baseOffsetY = z.h >= 96 ? 16 : 70
      const cy = Math.max(20, z.y - baseOffsetY) + Math.sin(now / 500 + cx) * (isNear ? 2.5 : 1.0)
      const label = z.title
      const tw = ctx.measureText(label).width
      const pw = tw + 16
      const ph = 18
      ctx.fillStyle = isNear ? z.accentColor : 'rgba(5, 19, 29, 0.82)'
      drawRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 9)
      ctx.fill()
      ctx.strokeStyle = isNear ? '#FFFFFF' : z.accentColor
      ctx.lineWidth = isNear ? 1.5 : 1
      ctx.stroke()
      ctx.fillStyle = isNear && z.accentColor === '#FAC80A' ? '#05131D' : '#FFFFFF'
      ctx.fillText(label, cx, cy + 0.5)
    }

    // Floating doorway exit labels
    ctx.font = '600 9px Outfit, system-ui, sans-serif'
    for (const ex of currentMap.exits) {
      const cx = Math.max(24, Math.min(currentMap.pixelW - 24, ex.x + ex.w / 2))
      const cy = Math.max(20, ex.y - 6)
      const text = `→ ${ex.label}`
      const tw = ctx.measureText(text).width
      const pw = tw + 12
      ctx.fillStyle = 'rgba(250, 200, 10, 0.92)'
      drawRoundedRect(cx - pw / 2, cy - 8, pw, 16, 8)
      ctx.fill()
      ctx.fillStyle = '#05131D'
      ctx.fillText(text, cx, cy + 0.5)
    }
    ctx.restore()

    ctx.restore()

    if (transition && transition.alpha > 0) {
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = `rgba(5, 19, 29, ${transition.alpha.toFixed(3)})`
      ctx.fillRect(0, 0, viewW, viewH)
      ctx.restore()
    }
  }

  function frame(ts) {
    if (disposed) return
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016
    lastTs = ts
    update(dt, ts)
    render(ts)
    rafId = requestAnimationFrame(frame)
  }

  const ro = new ResizeObserver(resize)
  ro.observe(hostElement)
  resize()

  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('keyup', handleKeyUp)
  canvas.addEventListener('pointerdown', handlePointerDown)
  canvas.addEventListener('wheel', handleWheel, { passive: false })

  enterRoomImmediate(initialRoomId, 'default', true)
  rafId = requestAnimationFrame(frame)

  return {
    switchRoom: (targetRoomId, spawnName = 'default') => {
      startRoomTransition(targetRoomId, spawnName)
    },
    setProfile: (nextProfile) => {
      if (nextProfile) profile = nextProfile
    },
    setCarriedBuild: (nextCarried) => {
      carriedBuild =
        nextCarried && nextCarried.game
          ? {
              game: String(nextCarried.game),
              title: String(nextCarried.title || '').slice(0, 60),
            }
          : null
    },
    exportAvatarPngBlob: (targetAvatar) => exportAvatarPngBlob(targetAvatar),
    setTouchVector: (x, y) => {
      touchVec = { x: Number(x) || 0, y: Number(y) || 0 }
    },
    adjustZoom: (delta) => {
      zoom = alignZoom(Math.max(1.0, Math.min(3.0, zoom + Number(delta || 0))))
    },
    triggerEmote: (emoji = '👋') => {
      player.emote = emoji
      player.emoteUntil = performance.now() + EMOTE_DURATION_MS
    },
    triggerSpeech: (text = '') => {
      const clean = cleanSpeechText(text)
      if (!clean) {
        player.speech = ''
        player.speechUntil = 0
        return
      }
      player.speech = clean
      player.speechUntil = performance.now() + SPEECH_DURATION_MS
    },
    showVisitorSpeech: (visitorId, text = '') => {
      const clean = cleanSpeechText(text)
      if (!visitorId || !clean) return
      remoteSpeechState.set(visitorId, {
        text: clean,
        lastSeenRaw: clean,
        until: performance.now() + SPEECH_DURATION_MS,
      })
    },
    setRemoteVisitors: (list) => {
      remoteVisitors = Array.isArray(list) ? list : []
      const now = performance.now()
      const activeIds = new Set()
      for (const rv of remoteVisitors) {
        if (!rv || !rv.id) continue
        activeIds.add(rv.id)
        const raw = cleanSpeechText(rv.speech)
        const prev = remoteSpeechState.get(rv.id)
        if (raw && (!prev || prev.lastSeenRaw !== raw)) {
          remoteSpeechState.set(rv.id, {
            text: raw,
            lastSeenRaw: raw,
            until: now + SPEECH_DURATION_MS,
          })
        } else if (!raw && prev && now > prev.until) {
          remoteSpeechState.delete(rv.id)
        }
      }
      for (const id of Array.from(remoteSpeechState.keys())) {
        if (!activeIds.has(id)) {
          remoteSpeechState.delete(id)
        }
      }
    },
    snapshot: () => ({
      roomId,
      roomName: currentMap?.name || '',
      player: {
        x: Math.round(player.x),
        y: Math.round(player.y),
        col: currentMap ? Math.floor(player.x / currentMap.tileW) : 0,
        row: currentMap ? Math.floor(player.y / currentMap.tileH) : 0,
        dir: player.dir,
        moving: player.moving,
        speech: player.speech,
        isMember: Boolean(profile.isMember),
      },
      nearbyStationId: lastNearbyStationId || '',
      zoom,
      visitorCount: remoteVisitors.length,
      zones: (currentMap?.zones || []).map((z) => z.stationId),
      exits: (currentMap?.exits || []).map((e) => e.targetRoom),
    }),
    walkToTile: (col, row) => {
      if (!currentMap) return []
      const path = findGridPath(
        { width: currentMap.width, height: currentMap.height, blocked: currentMap.blocked },
        Math.floor(player.x / currentMap.tileW),
        Math.floor(player.y / currentMap.tileH),
        col,
        row,
      )
      activePath = path
      return path
    },
    activateZone: (stationId) => {
      onActivateZone(stationId)
    },
    dispose: () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      ro.disconnect()
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('wheel', handleWheel)
    },
  }
}
