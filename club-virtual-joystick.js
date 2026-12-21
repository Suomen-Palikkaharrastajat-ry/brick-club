// Free-axis round virtual joystick for mobile/touch movement in Brick Club.
//
// Translates pointer drag inside `[data-club-joystick="true"]` into a clamped
// circular 2D vector `{ x, y }` in `[-1, 1]` (with a small center dead zone)
// and moves `[data-club-joystick-knob="true"]` smoothly with zero-latency
// pointer capture.

export const DEFAULT_MAX_RADIUS = 30
export const DEFAULT_DEAD_ZONE = 0.14

/**
 * Clamp a `(dx, dy)` offset from the joystick center to a circle of radius
 * `maxRadius` and compute the normalized movement vector `(x, y)` in `[-1, 1]`.
 */
export function computeJoystickVector(
  dx,
  dy,
  maxRadius = DEFAULT_MAX_RADIUS,
  deadZone = DEFAULT_DEAD_ZONE,
) {
  const safeRadius = maxRadius > 0 ? maxRadius : DEFAULT_MAX_RADIUS
  const dist = Math.hypot(dx, dy)
  const clampedDist = Math.min(dist, safeRadius)
  const scale = dist > 0 ? clampedDist / dist : 0
  const knobX = dx * scale
  const knobY = dy * scale
  const nx = knobX / safeRadius
  const ny = knobY / safeRadius
  const mag = Math.hypot(nx, ny)
  if (mag < deadZone) {
    return { x: 0, y: 0, knobX, knobY }
  }
  return { x: nx, y: ny, knobX, knobY }
}

/**
 * Attach delegated pointer listeners to drive `[data-club-joystick="true"]`.
 */
export function setupClubVirtualJoystick({
  doc = typeof document !== 'undefined' ? document : undefined,
  win = typeof window !== 'undefined' ? window : undefined,
  maxRadius = DEFAULT_MAX_RADIUS,
  deadZone = DEFAULT_DEAD_ZONE,
  onVector = () => {},
} = {}) {
  if (!doc || typeof doc.addEventListener !== 'function') {
    return { reset: () => {}, destroy: () => {} }
  }

  let activePointerId = null
  let activePad = null
  let activeKnob = null

  function applyKnobStyle(knob, pad, x, y, active) {
    if (knob && knob.style) {
      knob.style.transition = active ? 'none' : 'transform 120ms cubic-bezier(0.22, 1, 0.36, 1)'
      knob.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      knob.style.background = active ? 'rgba(250, 200, 10, 0.92)' : 'rgba(255, 255, 255, 0.78)'
      knob.style.boxShadow = active
        ? '0 0 0 3px rgba(250, 200, 10, 0.28), 0 6px 16px rgba(0, 0, 0, 0.45)'
        : '0 4px 12px rgba(0, 0, 0, 0.35)'
    }
    if (pad && pad.style) {
      pad.style.borderColor = active ? 'rgba(250, 200, 10, 0.75)' : 'rgba(255, 255, 255, 0.26)'
    }
  }

  function reset() {
    const pad = activePad
    const knob = activeKnob
    const wasActive = activePointerId !== null
    activePointerId = null
    activePad = null
    activeKnob = null
    applyKnobStyle(knob, pad, 0, 0, false)
    if (wasActive) {
      onVector(0, 0)
    }
  }

  function updateFromPointer(event) {
    if (!activePad) return
    if (activePad.isConnected === false) {
      reset()
      return
    }
    const rect = activePad.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const radius = Math.min(maxRadius, Math.max(12, Math.min(rect.width, rect.height) * 0.32))
    const vec = computeJoystickVector(event.clientX - cx, event.clientY - cy, radius, deadZone)
    applyKnobStyle(activeKnob, activePad, vec.knobX, vec.knobY, true)
    onVector(vec.x, vec.y)
  }

  function onPointerDown(event) {
    if (activePointerId !== null) return
    if (event.button !== undefined && event.button !== 0) return
    const target = event.target
    if (!target || typeof target.closest !== 'function') return
    const pad = target.closest('[data-club-joystick="true"]')
    if (!pad) return

    event.preventDefault?.()
    event.stopPropagation?.()

    activePointerId = event.pointerId ?? 0
    activePad = pad
    activeKnob =
      typeof pad.querySelector === 'function'
        ? pad.querySelector('[data-club-joystick-knob="true"]')
        : null
    try {
      pad.setPointerCapture?.(activePointerId)
    } catch {
      // Ignore synthetic/non-capturable pointer events in tests or older browsers.
    }
    updateFromPointer(event)
  }

  function onPointerMove(event) {
    if (activePointerId === null) return
    if (event.pointerId !== undefined && event.pointerId !== activePointerId) return
    event.preventDefault?.()
    updateFromPointer(event)
  }

  function onPointerEnd(event) {
    if (activePointerId === null) return
    if (event.pointerId !== undefined && event.pointerId !== activePointerId) return
    if (activePad && typeof activePad.releasePointerCapture === 'function') {
      try {
        activePad.releasePointerCapture(activePointerId)
      } catch {
        // Ignore if capture was already released.
      }
    }
    reset()
  }

  doc.addEventListener('pointerdown', onPointerDown, { capture: true, passive: false })
  win?.addEventListener?.('pointermove', onPointerMove, { passive: false })
  win?.addEventListener?.('pointerup', onPointerEnd)
  win?.addEventListener?.('pointercancel', onPointerEnd)
  win?.addEventListener?.('blur', reset)
  doc.addEventListener('lostpointercapture', onPointerEnd, true)

  return {
    reset,
    destroy: () => {
      reset()
      doc.removeEventListener('pointerdown', onPointerDown, true)
      win?.removeEventListener?.('pointermove', onPointerMove)
      win?.removeEventListener?.('pointerup', onPointerEnd)
      win?.removeEventListener?.('pointercancel', onPointerEnd)
      win?.removeEventListener?.('blur', reset)
      doc.removeEventListener('lostpointercapture', onPointerEnd, true)
    },
  }
}
