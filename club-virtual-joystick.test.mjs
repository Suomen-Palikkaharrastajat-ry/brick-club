import assert from 'node:assert/strict'
import test from 'node:test'
import { computeJoystickVector, setupClubVirtualJoystick } from './club-virtual-joystick.js'

test('computeJoystickVector zeroes small movement inside the dead zone', () => {
  const res = computeJoystickVector(2, -1, 30, 0.14)
  assert.equal(res.x, 0)
  assert.equal(res.y, 0)
  assert.equal(res.knobX, 2)
  assert.equal(res.knobY, -1)
})

test('computeJoystickVector clamps diagonal drag to a circle of maxRadius', () => {
  const res = computeJoystickVector(60, 60, 30, 0.14)
  const expected = Math.SQRT1_2
  assert.ok(Math.abs(res.x - expected) < 1e-6)
  assert.ok(Math.abs(res.y - expected) < 1e-6)
  assert.ok(Math.abs(Math.hypot(res.knobX, res.knobY) - 30) < 1e-6)
})

test('computeJoystickVector preserves free-axis angle at intermediate radius', () => {
  const res = computeJoystickVector(-15, 0, 30, 0.14)
  assert.equal(res.x, -0.5)
  assert.equal(res.y, 0)
  assert.equal(res.knobX, -15)
  assert.equal(res.knobY, 0)
})

test('setupClubVirtualJoystick tracks pointer drag, updates knob, and resets to zero on release', () => {
  const docListeners = new Map()
  const winListeners = new Map()
  const addTo = (map) => (type, fn) => {
    if (!map.has(type)) map.set(type, [])
    map.get(type).push(fn)
  }

  const knob = { style: {} }
  let capturedId = null
  const pad = {
    isConnected: true,
    style: {},
    getBoundingClientRect: () => ({ left: 100, top: 200, width: 96, height: 96 }),
    querySelector: (sel) => (sel === '[data-club-joystick-knob="true"]' ? knob : null),
    setPointerCapture: (id) => {
      capturedId = id
    },
    releasePointerCapture: () => {
      capturedId = null
    },
    closest: (sel) => (sel === '[data-club-joystick="true"]' ? pad : null),
  }

  const doc = {
    addEventListener: addTo(docListeners),
    removeEventListener: () => {},
  }
  const win = {
    addEventListener: addTo(winListeners),
    removeEventListener: () => {},
  }

  const vectors = []
  const ctrl = setupClubVirtualJoystick({
    doc,
    win,
    onVector: (x, y) => vectors.push({ x, y }),
  })

  let stopped = false
  let prevented = false
  // Pad center is (148, 248); drag right by 30px -> (1, 0)
  for (const h of docListeners.get('pointerdown') ?? []) {
    h({
      pointerId: 7,
      button: 0,
      clientX: 178,
      clientY: 248,
      target: pad,
      stopPropagation: () => {
        stopped = true
      },
      preventDefault: () => {
        prevented = true
      },
    })
  }
  assert.equal(stopped, true)
  assert.equal(prevented, true)
  assert.equal(capturedId, 7)
  assert.equal(vectors.length, 1)
  assert.ok(vectors[0].x > 0.99)
  assert.equal(vectors[0].y, 0)
  assert.ok(knob.style.transform.startsWith('translate3d('))

  // Drag straight up far outside the ring -> clamped to (0, -1)
  for (const h of winListeners.get('pointermove') ?? []) {
    h({ pointerId: 7, clientX: 148, clientY: 100, preventDefault: () => {} })
  }
  assert.equal(vectors.length, 2)
  assert.equal(vectors[1].x, 0)
  assert.ok(vectors[1].y < -0.99)

  // Release -> resets knob and emits (0, 0)
  for (const h of winListeners.get('pointerup') ?? []) {
    h({ pointerId: 7 })
  }
  assert.deepEqual(vectors[vectors.length - 1], { x: 0, y: 0 })
  assert.equal(knob.style.transform, 'translate3d(0.0px, 0.0px, 0)')

  ctrl.destroy()
})
