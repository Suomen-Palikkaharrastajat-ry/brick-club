import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CLUB_DEVICE_ORIENTATION_TYPE,
  CLUB_TILT_POLICY,
  createClubTiltRelay,
  isAllowedRelayOrigin,
} from './club-tilt-relay.js'

function createMockDom({ withPermission = false, iframeSrc = null } = {}) {
  const winListeners = new Map()
  const docListeners = new Map()
  const posted = []
  let currentIframeSrc = iframeSrc

  const iframe = {
    get src() {
      return currentIframeSrc
    },
    getAttribute: (name) => (name === 'src' ? currentIframeSrc : null),
    contentWindow: {
      postMessage(msg, targetOrigin) {
        posted.push({ msg, targetOrigin })
      },
    },
  }

  function DeviceOrientationEvent() {}
  let permissionCalls = 0
  let permissionResult = 'granted'
  if (withPermission) {
    DeviceOrientationEvent.requestPermission = () => {
      permissionCalls += 1
      return Promise.resolve(permissionResult)
    }
  }

  const win = {
    location: { href: 'https://kerhotila.palikkaharrastajat.fi/' },
    DeviceOrientationEvent,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, [])
      winListeners.get(type).push(fn)
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type) ?? []
      winListeners.set(
        type,
        list.filter((h) => h !== fn),
      )
    },
  }

  const doc = {
    querySelector(sel) {
      if (sel === 'iframe[data-station-iframe="true"]' && currentIframeSrc) {
        return iframe
      }
      return null
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, [])
      docListeners.get(type).push(fn)
    },
    removeEventListener(type, fn) {
      const list = docListeners.get(type) ?? []
      docListeners.set(
        type,
        list.filter((h) => h !== fn),
      )
    },
  }

  return {
    win,
    doc,
    posted,
    setIframeSrc: (src) => {
      currentIframeSrc = src
    },
    setPermissionResult: (res) => {
      permissionResult = res
    },
    getPermissionCalls: () => permissionCalls,
    emitOrientation: (ev) => {
      for (const h of winListeners.get('deviceorientation') ?? []) h(ev)
    },
    emitClick: (matchesTrigger) => {
      const target = {
        closest: (sel) => (matchesTrigger && sel === '[data-tilt-permission-trigger="true"]' ? {} : null),
      }
      for (const h of docListeners.get('click') ?? []) h({ target })
    },
  }
}

test('CLUB_TILT_POLICY grants motion sensors, gamepad, and camera', () => {
  for (const directive of ['accelerometer', 'gyroscope', 'magnetometer', 'gamepad', 'camera']) {
    assert.ok(CLUB_TILT_POLICY.includes(directive), `missing ${directive}`)
  }
})

test('isAllowedRelayOrigin permits palikkaharrastajat.fi HTTPS and localhost HTTP only', () => {
  assert.equal(isAllowedRelayOrigin('https://pienajot.palikkaharrastajat.fi'), true)
  assert.equal(isAllowedRelayOrigin('https://ohoi.palikkaharrastajat.fi'), true)
  assert.equal(isAllowedRelayOrigin('http://localhost:5176'), true)
  assert.equal(isAllowedRelayOrigin('http://127.0.0.1:4176'), true)
  assert.equal(isAllowedRelayOrigin('https://evil.example.com'), false)
  assert.equal(isAllowedRelayOrigin('http://pienajot.palikkaharrastajat.fi'), false)
})

test('relays orientation samples to allowed embedded game iframe and ignores untrusted or absent iframes', () => {
  const env = createMockDom({ withPermission: false, iframeSrc: null })
  const relay = createClubTiltRelay({ win: env.win, doc: env.doc })
  assert.equal(relay.getState(), 'not-needed')

  // No iframe mounted -> no postMessage
  env.emitOrientation({ beta: 50, gamma: 10 })
  assert.equal(env.posted.length, 0)

  // Untrusted iframe -> no postMessage
  env.setIframeSrc('https://evil.example.com/game')
  env.emitOrientation({ beta: 50, gamma: 10 })
  assert.equal(env.posted.length, 0)

  // Trusted game iframe -> relayed with exact targetOrigin
  env.setIframeSrc('https://pienajot.palikkaharrastajat.fi/#b/abc')
  env.emitOrientation({ beta: 52.5, gamma: -14.2 })
  assert.equal(env.posted.length, 1)
  assert.deepEqual(env.posted[0], {
    msg: {
      type: CLUB_DEVICE_ORIENTATION_TYPE,
      beta: 52.5,
      gamma: -14.2,
    },
    targetOrigin: 'https://pienajot.palikkaharrastajat.fi',
  })
  relay.destroy()
})

test('iOS relay requests permission only on trigger click, transitions to granted, and streams orientation', async () => {
  const env = createMockDom({
    withPermission: true,
    iframeSrc: 'https://ohoi.palikkaharrastajat.fi/',
  })
  const states = []
  const relay = createClubTiltRelay({
    win: env.win,
    doc: env.doc,
    onStateChange: (s) => states.push(s),
  })

  assert.equal(relay.getState(), 'prompt')

  // Unrelated click does NOT trigger iOS permission prompt
  env.emitClick(false)
  assert.equal(env.getPermissionCalls(), 0)

  // Trigger click requests permission synchronously
  env.emitClick(true)
  assert.equal(env.getPermissionCalls(), 1)
  await new Promise((r) => setTimeout(r, 10))

  assert.equal(relay.getState(), 'granted')
  assert.deepEqual(states, ['granted'])

  env.emitOrientation({ beta: 60, gamma: 8 })
  assert.equal(env.posted.length, 1)
  assert.equal(env.posted[0].targetOrigin, 'https://ohoi.palikkaharrastajat.fi')
  relay.destroy()
})

test('iOS relay transitions to denied when user declines motion permission', async () => {
  const env = createMockDom({
    withPermission: true,
    iframeSrc: 'https://pienajot.palikkaharrastajat.fi/',
  })
  env.setPermissionResult('denied')
  const states = []
  const relay = createClubTiltRelay({
    win: env.win,
    doc: env.doc,
    onStateChange: (s) => states.push(s),
  })

  env.emitClick(true)
  await new Promise((r) => setTimeout(r, 10))

  assert.equal(relay.getState(), 'denied')
  assert.deepEqual(states, ['denied'])
  env.emitOrientation({ beta: 60, gamma: 8 })
  assert.equal(env.posted.length, 0)
  relay.destroy()
})
