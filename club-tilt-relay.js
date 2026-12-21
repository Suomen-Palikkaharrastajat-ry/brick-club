// Parent-to-iframe DeviceOrientation relay for Brick Club embedded games.
//
// Android / Chromium / Firefox embedded games receive native DeviceOrientation
// events directly once the iframe has `allow="... accelerometer; gyroscope; magnetometer"`.
// On iOS Safari, however, `DeviceOrientationEvent.requestPermission()` cannot be
// called from a cross-origin iframe. This helper requests motion permission on
// the top-level club origin synchronously inside a user tap (e.g., opening a
// game station or tapping the drawer header tilt button) and relays validated
// `{ type: 'brick-club:device-orientation', beta, gamma }` messages into the
// active `[data-station-iframe="true"]` iframe.

export const CLUB_TILT_POLICY =
  'fullscreen; clipboard-read; clipboard-write; accelerometer; gyroscope; magnetometer; gamepad; camera'

export const CLUB_DEVICE_ORIENTATION_TYPE = 'brick-club:device-orientation'

export function isAllowedRelayOrigin(origin) {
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

export function createClubTiltRelay({
  win = typeof window !== 'undefined' ? window : undefined,
  doc = typeof document !== 'undefined' ? document : undefined,
  onStateChange = () => {},
} = {}) {
  const hasApi = Boolean(win && 'DeviceOrientationEvent' in win)
  const needsPermission =
    hasApi && typeof win.DeviceOrientationEvent?.requestPermission === 'function'

  let state = !hasApi ? 'unsupported' : needsPermission ? 'prompt' : 'not-needed'
  let listening = false
  let requesting = false

  function setState(next) {
    if (state === next) return
    state = next
    onStateChange(next)
  }

  function resolveIframeTarget() {
    if (!doc || typeof doc.querySelector !== 'function') return null
    const iframe = doc.querySelector('iframe[data-station-iframe="true"]')
    if (!iframe || !iframe.contentWindow) return null
    const rawSrc =
      typeof iframe.getAttribute === 'function'
        ? iframe.getAttribute('src') || iframe.src
        : iframe.src
    if (!rawSrc) return null
    try {
      const baseHref = win?.location?.href || 'https://kerhotila.palikkaharrastajat.fi/'
      const origin = new URL(rawSrc, baseHref).origin
      if (!isAllowedRelayOrigin(origin)) return null
      return { contentWindow: iframe.contentWindow, origin }
    } catch {
      return null
    }
  }

  function onOrientation(event) {
    const hasBeta = typeof event?.beta === 'number' && Number.isFinite(event.beta)
    const hasGamma = typeof event?.gamma === 'number' && Number.isFinite(event.gamma)
    if (!hasBeta && !hasGamma) return
    const target = resolveIframeTarget()
    if (!target) return
    try {
      target.contentWindow.postMessage(
        {
          type: CLUB_DEVICE_ORIENTATION_TYPE,
          beta: hasBeta ? event.beta : null,
          gamma: hasGamma ? event.gamma : null,
        },
        target.origin,
      )
    } catch {
      // Ignore transient cross-window postMessage errors during iframe teardown.
    }
  }

  function attachListener() {
    if (listening || !win || typeof win.addEventListener !== 'function') return
    listening = true
    win.addEventListener('deviceorientation', onOrientation, true)
  }

  // Must be invoked synchronously inside a user tap/click handler on iOS Safari.
  function requestPermissionFromGesture() {
    if (!hasApi) return
    if (!needsPermission) {
      attachListener()
      return
    }
    if (state === 'granted') {
      attachListener()
      return
    }
    if (requesting) return
    requesting = true
    let req
    try {
      req = win.DeviceOrientationEvent.requestPermission()
    } catch {
      requesting = false
      setState('denied')
      return
    }
    Promise.resolve(req)
      .then((result) => {
        requesting = false
        if (result === 'granted') {
          setState('granted')
          attachListener()
        } else {
          setState('denied')
        }
      })
      .catch(() => {
        requesting = false
        setState('denied')
      })
  }

  function handleClick(event) {
    if (state !== 'prompt') return
    const target = event?.target
    if (!target || typeof target.closest !== 'function') return
    if (target.closest('[data-tilt-permission-trigger="true"]')) {
      requestPermissionFromGesture()
    }
  }

  if (hasApi && !needsPermission) {
    attachListener()
  }

  if (needsPermission && doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('click', handleClick, true)
  }

  return {
    getState: () => state,
    requestPermissionFromGesture,
    destroy: () => {
      if (listening && win && typeof win.removeEventListener === 'function') {
        win.removeEventListener('deviceorientation', onOrientation, true)
        listening = false
      }
      if (needsPermission && doc && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('click', handleClick, true)
      }
    },
  }
}
