import test from 'node:test'
import assert from 'node:assert/strict'
import {
  KICK_COOLDOWN_MS,
  KICK_STORAGE_KEY,
  MAX_CHAT_LENGTH,
  SHARED_CLUB_ROOM,
  applyModerationAction,
  canModerate,
  clubRoomShareHash,
  createClubSyncManager,
  parseClubRoomFromHash,
  pruneStaleVisitors,
  sanitizeChatText,
  validateInvitePayload,
} from './club-sync.js'

function createMemoryStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}

test('SHARED_CLUB_ROOM is KERHOTILA', () => {
  assert.equal(SHARED_CLUB_ROOM, 'KERHOTILA')
})

test('parseClubRoomFromHash handles hash routes and query params', () => {
  assert.equal(parseClubRoomFromHash('#/club/ab12cd'), 'AB12CD')
  assert.equal(parseClubRoomFromHash('https://example.com/#/club/XYZ789'), 'XYZ789')
  assert.equal(parseClubRoomFromHash('?club=k3r8o2'), 'K3R8O2')
  assert.equal(parseClubRoomFromHash('?join=abcd12'), 'ABCD12')
  assert.equal(parseClubRoomFromHash('#/invalid'), '')
})

test('clubRoomShareHash formats uppercase share hash', () => {
  assert.equal(clubRoomShareHash('abc123'), '#/club/ABC123')
  assert.equal(clubRoomShareHash(''), '')
})

test('pruneStaleVisitors drops expired entries only', () => {
  const m = new Map([
    ['fresh', { id: 'fresh', updatedAt: 9500 }],
    ['stale', { id: 'stale', updatedAt: 100 }],
  ])
  const pruned = pruneStaleVisitors(m, 10000, 5000)
  assert.equal(pruned.has('fresh'), true)
  assert.equal(pruned.has('stale'), false)
})

test('sanitizeChatText trims, collapses control chars/newlines, and caps length at 140', () => {
  assert.equal(sanitizeChatText('  Moi\n\nkaikki!\t  kerhoon  '), 'Moi kaikki! kerhoon')
  assert.equal(sanitizeChatText('hello\x00world\x1f!'), 'hello world !')
  assert.equal(sanitizeChatText('   \n\t  '), '')
  const long = 'a'.repeat(200)
  assert.equal(sanitizeChatText(long).length, MAX_CHAT_LENGTH)
  const emoji = '🧱'.repeat(160)
  assert.equal(Array.from(sanitizeChatText(emoji)).length, MAX_CHAT_LENGTH)
})

test('validateInvitePayload accepts valid payloads and rejects malformed ones', () => {
  const valid = validateInvitePayload({
    fromId: 'u1',
    fromName: '  Matti\nR  ',
    stationId: 'brick-play',
    room: 'ARCADE',
    ts: 12345,
  })
  assert.deepEqual(valid, {
    fromId: 'u1',
    fromName: 'Matti R',
    stationId: 'brick-play',
    room: 'arcade',
    ts: 12345,
  })

  assert.equal(validateInvitePayload(null), null)
  assert.equal(validateInvitePayload({ fromId: 'u1', stationId: '' }), null)
  assert.equal(validateInvitePayload({ fromId: 'u1', stationId: '../evil' }), null)
  assert.equal(validateInvitePayload({ fromId: '', stationId: 'brick-play' }), null)
  assert.equal(validateInvitePayload({ fromId: 'u1', stationId: 'brick-play', room: 'bad room!' }), null)
})

test('canModerate enforces member-only moderation of non-member others', () => {
  const memberA = { id: 'm1', isMember: true }
  const memberB = { id: 'm2', isMember: true }
  const guestA = { id: 'g1', isMember: false }
  const guestB = { id: 'g2', isMember: false }

  assert.equal(canModerate(memberA, guestA), true)
  assert.equal(canModerate(memberA, memberB), false)
  assert.equal(canModerate(guestA, guestB), false)
  assert.equal(canModerate(guestA, memberA), false)
  assert.equal(canModerate(memberA, memberA), false)
  assert.equal(canModerate(guestA, guestA), false)
  assert.equal(canModerate(null, guestA), false)
  assert.equal(canModerate(memberA, { id: '', isMember: false }), false)
})

test('applyModerationAction handles mute/unmute immutably and enforces authorization', () => {
  const member = { id: 'm1', isMember: true }
  const guest = { id: 'g1', isMember: false }
  const initial = new Set(['existing'])

  const muted = applyModerationAction(initial, member, guest, 'mute')
  assert.equal(initial.has('g1'), false)
  assert.equal(muted.has('g1'), true)
  assert.equal(muted.has('existing'), true)

  const unmuted = applyModerationAction(muted, member, guest, 'unmute')
  assert.equal(muted.has('g1'), true)
  assert.equal(unmuted.has('g1'), false)
  assert.equal(unmuted.has('existing'), true)

  const unauthorized = applyModerationAction(initial, guest, { id: 'g2', isMember: false }, 'mute')
  assert.equal(unauthorized.has('g2'), false)
  assert.equal(unauthorized.has('existing'), true)
})

test('createClubSyncManager works in solo mode for chat', () => {
  const chats = []
  const manager = createClubSyncManager({
    storage: createMemoryStorage(),
    onChatMessage: (m) => chats.push(m),
  })
  manager.pushLocalState({ name: 'Testaaja', room: 'main-hall', isMember: false })
  const entry = manager.sendChat('Moikka!')
  assert.ok(entry)
  assert.equal(chats.length, 1)
  assert.equal(chats[0].text, 'Moikka!')
  assert.equal(chats[0].name, 'Testaaja')
  assert.equal(chats[0].isMember, false)
})

test('createClubSyncManager uses share.js Broadcaster API and enforces mute/kick', async () => {
  let activeBroadcaster = null
  const sentToPeer = []
  const broadcasted = []
  const droppedPeers = []
  const chats = []
  const invites = []

  class FakeBroadcaster {
    constructor(opts) {
      this.opts = opts
      activeBroadcaster = this
    }
    async start() {
      assert.equal(this.opts.roomId, SHARED_CLUB_ROOM)
      assert.equal(this.opts.takeover, true)
      assert.equal(this.opts.reconnect, true)
      assert.equal(this.opts.closeOnUnload, true)
      this.opts.onStatus('live')
    }
    broadcast(msg) {
      broadcasted.push(msg)
    }
    sendTo(peerId, msg) {
      sentToPeer.push({ peerId, msg })
      return true
    }
    dropViewer(peerId) {
      droppedPeers.push(peerId)
    }
    stop() {}
  }

  class FakeViewer {
    constructor() {
      throw new Error('Should not create Viewer when Broadcaster succeeds')
    }
  }

  const manager = createClubSyncManager({
    storage: createMemoryStorage(),
    BroadcasterClass: FakeBroadcaster,
    ViewerClass: FakeViewer,
    onChatMessage: (m) => chats.push(m),
    onInvite: (inv) => invites.push(inv),
    nowFn: () => 1_000_000,
  })

  manager.pushLocalState({ name: 'Isäntä', room: 'main-hall', isMember: true })
  const role = await manager.joinSharedClub()
  assert.equal(role, 'host')

  // Register a guest viewer via onParticipantMessage
  activeBroadcaster.opts.onParticipantMessage('peer-g', {
    type: 'club_state',
    state: { id: 'guest-1', name: 'Vieras', room: 'main-hall', isMember: false },
  })

  // Unmuted guest chat is accepted and relayed
  activeBroadcaster.opts.onParticipantMessage('peer-g', {
    type: 'club_chat',
    id: 'c1',
    text: 'Hei!',
  })
  assert.equal(chats.length, 1)
  assert.equal(chats[0].text, 'Hei!')

  // Member host mutes guest
  assert.equal(manager.moderateVisitor('guest-1', 'mute'), true)
  assert.ok(sentToPeer.some((x) => x.peerId === 'peer-g' && x.msg.type === 'club_mod_notice' && x.msg.muted === true))

  // Muted guest chat & invite are dropped
  activeBroadcaster.opts.onParticipantMessage('peer-g', {
    type: 'club_chat',
    id: 'c2',
    text: 'Tämä estyy',
  })
  activeBroadcaster.opts.onParticipantMessage('peer-g', {
    type: 'club_invite',
    stationId: 'brick-play',
  })
  assert.equal(chats.length, 1)
  assert.equal(invites.length, 0)

  // Unmute guest then kick
  assert.equal(manager.moderateVisitor('guest-1', 'unmute'), true)
  assert.equal(manager.moderateVisitor('guest-1', 'kick'), true)
  assert.ok(sentToPeer.some((x) => x.peerId === 'peer-g' && x.msg.type === 'club_kicked'))

  // Clean up timers
  manager.leaveRoom()
  assert.ok(broadcasted.some((m) => m.type === 'club_visitors' && Array.isArray(m.mutedIds)))
  assert.ok(broadcasted.some((m) => m.type === 'club_closed_no_members'))
  assert.equal(droppedPeers.length, 0) // delayed drop cancelled on leaveRoom
})

test('non-member guest never starts Broadcaster and disconnects to no-member when no member is online', async () => {
  let broadcasterCreated = false
  let viewerStopped = false
  const presences = []

  class ForbiddenBroadcaster {
    constructor() {
      broadcasterCreated = true
      throw new Error('Guest must never create Broadcaster')
    }
  }

  class SilentViewer {
    async start() {
      // No broadcaster in room -> never receives an offer or goes live
    }
    stop() {
      viewerStopped = true
    }
  }

  const manager = createClubSyncManager({
    storage: createMemoryStorage(),
    initialIsMember: false,
    memberConnectTimeoutMs: 25,
    BroadcasterClass: ForbiddenBroadcaster,
    ViewerClass: SilentViewer,
    onPresence: (p) => presences.push(p),
  })

  await manager.joinSharedClub()
  await new Promise((r) => setTimeout(r, 60))

  assert.equal(broadcasterCreated, false)
  assert.equal(viewerStopped, true)
  assert.equal(manager.getState().role, 'solo')
  const last = presences[presences.length - 1]
  assert.equal(last.status, 'no-member')
  assert.equal(last.detail, 'no-member-online')
})

test('guest disconnects immediately when last member leaves or club_visitors has zero members', async () => {
  let viewerOpts = null
  let viewerStopped = false
  const presences = []

  class LiveViewer {
    constructor(opts) {
      viewerOpts = opts
    }
    async start() {
      viewerOpts.onStatus('live')
    }
    sendMessage() {
      return true
    }
    stop() {
      viewerStopped = true
    }
  }

  const manager = createClubSyncManager({
    storage: createMemoryStorage(),
    initialIsMember: false,
    memberConnectTimeoutMs: 50,
    memberHandoffGraceMs: 30,
    ViewerClass: LiveViewer,
    onPresence: (p) => presences.push(p),
  })

  const role = await manager.joinSharedClub()
  assert.equal(role, 'viewer')

  // Host announces last member left -> instant disconnect
  viewerOpts.onSnapshot({ type: 'club_closed_no_members' })
  assert.equal(viewerStopped, true)
  assert.equal(manager.getState().role, 'solo')
  assert.equal(presences[presences.length - 1].status, 'no-member')
  assert.equal(presences[presences.length - 1].detail, 'last-member-left')

  // Rejoin and simulate abrupt channel close with no remaining member taking over
  viewerStopped = false
  await manager.joinSharedClub()
  viewerOpts.onStatus('closed')
  await new Promise((r) => setTimeout(r, 60))
  assert.equal(viewerStopped, true)
  assert.equal(manager.getState().role, 'solo')
  assert.equal(presences[presences.length - 1].status, 'no-member')

  // Rejoin and receive visitor snapshot containing zero members -> instant disconnect
  viewerStopped = false
  await manager.joinSharedClub()
  viewerOpts.onSnapshot({
    type: 'club_visitors',
    visitors: [{ id: 'other-guest', name: 'Vieras', room: 'main-hall', isMember: false }],
  })
  assert.equal(viewerStopped, true)
  assert.equal(manager.getState().role, 'solo')
})

test('signing out as the last member host broadcasts club_closed_no_members and disconnects', async () => {
  const broadcasted = []
  const presences = []
  let stoppedWithNotify = false

  class FakeBroadcaster {
    constructor(opts) {
      this.opts = opts
    }
    async start() {
      this.opts.onStatus('live')
    }
    broadcast(msg) {
      broadcasted.push(msg)
    }
    stop(opts) {
      stoppedWithNotify = Boolean(opts?.notifyRoom)
    }
  }

  const manager = createClubSyncManager({
    storage: createMemoryStorage(),
    initialIsMember: true,
    BroadcasterClass: FakeBroadcaster,
    onPresence: (p) => presences.push(p),
  })

  assert.equal(await manager.joinSharedClub(), 'host')
  manager.setMemberStatus(false)

  assert.equal(stoppedWithNotify, true)
  assert.ok(broadcasted.some((m) => m.type === 'club_closed_no_members'))
  assert.equal(manager.getState().role, 'solo')
  assert.equal(presences[presences.length - 1].status, 'no-member')
})

test('leaving host does NOT close room for guests when another logged-in member is online', async () => {
  let activeBroadcaster = null
  const broadcasted = []

  class FakeBroadcaster {
    constructor(opts) {
      this.opts = opts
      activeBroadcaster = this
    }
    async start() {
      this.opts.onStatus('live')
    }
    broadcast(msg) {
      broadcasted.push(msg)
    }
    stop() {}
  }

  const manager = createClubSyncManager({
    storage: createMemoryStorage(),
    initialIsMember: true,
    BroadcasterClass: FakeBroadcaster,
    nowFn: () => 100_000,
  })

  assert.equal(await manager.joinSharedClub(), 'host')
  activeBroadcaster.opts.onParticipantMessage('peer-m2', {
    type: 'club_state',
    state: { id: 'member-2', name: 'Toinen jäsen', room: 'main-hall', isMember: true },
  })

  manager.leaveRoom()
  assert.equal(
    broadcasted.some((m) => m.type === 'club_closed_no_members'),
    false,
  )
})

test('createClubSyncManager falls back to Viewer when Broadcaster rejects and persists kick cooldown', async () => {
  const storage = createMemoryStorage()
  let viewerOpts = null
  const sentMessages = []
  const chats = []
  const kickedEvents = []
  let fakeNow = 50_000

  class FailingBroadcaster {
    async start() {
      throw new Error('Broadcaster already connected')
    }
    stop() {}
  }

  class FakeViewer {
    constructor(opts) {
      viewerOpts = opts
    }
    async start() {
      assert.equal(viewerOpts.roomId, SHARED_CLUB_ROOM)
      assert.equal(viewerOpts.reconnectOnClosed, true)
      viewerOpts.onStatus('live')
    }
    sendMessage(msg) {
      sentMessages.push(msg)
      return true
    }
    stop() {}
  }

  const manager = createClubSyncManager({
    storage,
    BroadcasterClass: FailingBroadcaster,
    ViewerClass: FakeViewer,
    onChatMessage: (m) => chats.push(m),
    onKicked: (ev) => kickedEvents.push(ev),
    nowFn: () => fakeNow,
  })

  manager.pushLocalState({ name: 'Kävijä', room: 'arcade', isMember: false })
  const role = await manager.joinSharedClub()
  assert.equal(role, 'viewer')

  // Sends chat via viewer.sendMessage (not viewer.send)
  manager.sendChat('Moi vieweristä!')
  assert.ok(sentMessages.some((m) => m.type === 'club_chat' && m.text === 'Moi vieweristä!'))

  // Receives broadcaster messages via onSnapshot
  viewerOpts.onSnapshot({
    type: 'club_chat',
    id: 'srv-1',
    senderId: 'host-1',
    name: 'Isäntä',
    isMember: true,
    room: 'main-hall',
    text: 'Tervetuloa!',
    ts: fakeNow,
  })
  assert.equal(chats.length, 2)
  assert.equal(chats[1].name, 'Isäntä')
  assert.equal(chats[1].isMember, true)

  // Receives kick notice -> sets 5-minute cooldown in localStorage
  viewerOpts.onSnapshot({ type: 'club_kicked', byName: 'Isäntä' })
  assert.equal(kickedEvents.length, 1)
  assert.equal(Number(storage.getItem(KICK_STORAGE_KEY)), fakeNow + KICK_COOLDOWN_MS)
  assert.equal(await manager.joinSharedClub(), 'kicked')

  // After cooldown expires, rejoin is permitted again
  fakeNow += KICK_COOLDOWN_MS + 100
  const rejoined = await manager.joinSharedClub()
  assert.equal(rejoined, 'viewer')
  manager.leaveRoom()
})


test('host enforces server-verified member status from onParticipantJoin and carries live session invites', async () => {
  let activeBroadcaster = null
  const broadcasted = []
  let lastPresence = null

  class FakeBroadcaster {
    constructor(opts) {
      this.opts = opts
      activeBroadcaster = this
    }
    async start() {
      this.opts.onStatus('live')
    }
    broadcast(msg) {
      broadcasted.push(msg)
    }
    sendTo() {
      return true
    }
    dropViewer() {}
    stop() {}
  }

  const manager = createClubSyncManager({
    storage: createMemoryStorage(),
    initialIsMember: true,
    initialAuthToken: 'pb-member-jwt',
    BroadcasterClass: FakeBroadcaster,
    onPresence: (p) => {
      lastPresence = p
    },
  })

  manager.pushLocalState({ name: 'Jäsen', room: 'arcade', isMember: true })
  assert.equal(await manager.joinSharedClub(), 'host')
  assert.equal(activeBroadcaster.opts.authToken, 'pb-member-jwt')

  // Signaling worker reports peer-1 is NOT a verified member; peer tries to spoof isMember: true.
  activeBroadcaster.opts.onParticipantJoin('peer-1', { verifiedMember: false })
  activeBroadcaster.opts.onParticipantMessage('peer-1', {
    type: 'club_state',
    state: {
      id: 'v-spoof',
      name: 'Huijari',
      room: 'arcade',
      isMember: true,
      carriedBuild: { game: 'racer', title: 'Auto', hash: '#b/CAR77' },
      activeSession: {
        stationId: 'brick-racer',
        game: 'racer',
        kind: 'room',
        code: 'RACE99',
        hash: '#room=RACE99',
      },
    },
  })

  // Host attaches its own live session and invites everyone to it.
  manager.setActiveSession({
    stationId: 'brick-sails',
    game: 'sails',
    kind: 'room',
    code: 'SAIL42',
    hash: '#room=SAIL42',
  })
  assert.equal(manager.sendInvite('brick-sails'), true)

  const spoofVisitor = lastPresence.visitors.find((v) => v.id === 'v-spoof')
  assert.ok(spoofVisitor)
  assert.equal(spoofVisitor.isMember, false)
  assert.deepEqual(spoofVisitor.carriedBuild, { game: 'racer', title: 'Auto', hash: '#b/CAR77' })
  assert.deepEqual(spoofVisitor.activeSession, {
    stationId: 'brick-racer',
    game: 'racer',
    kind: 'room',
    code: 'RACE99',
    hash: '#room=RACE99',
  })

  const sentInvite = broadcasted.find((m) => m.type === 'club_invite')
  assert.equal(sentInvite.stationId, 'brick-sails')
  assert.equal(sentInvite.sessionCode, 'SAIL42')
  assert.equal(sentInvite.sessionHash, '#room=SAIL42')
  manager.leaveRoom()
})
