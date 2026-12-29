import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { createGameServer } from '../server.js'
import { Network } from '../public/network.js'
import * as game from '../public/game.js'

async function setup(t, engine) {
  const server = createGameServer(engine)
  const clients = []
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const host = '127.0.0.1:' + server.address().port
  t.after(async () => {
    for (const client of clients) client.close()
    server.disconnectAll()
    await new Promise(resolve => server.close(resolve))
  })

  function peer() {
    const net = new Network({
      url: 'ws://' + host + '/ws',
      onLobby: room => { net.lobbyResult = room },
      onState: state => { net.snapshot = state },
      onError: message => { net.error = message },
      onClose: reason => { net.reason = reason },
    })
    clients.push(net)
    return net
  }
  return { peer, url: 'http://' + host, server }
}

async function until(predicate, note) {
  const deadline = Date.now() + 4000
  while (!predicate()) {
    assert.ok(Date.now() < deadline, 'Timed out waiting for ' + note)
    await sleep(12)
  }
}

test('serves browser imports and rejects access outside public assets', async t => {
  const { url } = await setup(t)
  for (const file of ['/network.js', '/vendor/three.module.js', '/vendor/three.core.js',
    '/vendor/three/addons/geometries/RoundedBoxGeometry.js']) {
    const res = await fetch(url + file, { method: 'HEAD' })
    assert.equal(res.status, 200, file)
    assert.match(res.headers.get('content-type'), /javascript/)
  }
  for (const file of ['/package.json', '/server.js', '/..%2fserver.js', '/..%5cserver.js',
    '/vendor/three/addons/..%2f..%2fpackage.json']) {
    const res = await fetch(url + file, { method: 'HEAD' })
    assert.equal(res.status, 404, file)
  }
  assert.equal((await fetch(url + '/network.js', { method: 'POST' })).status, 405)
})

test('two peers share movement, enforce authority and transfer host on leave', async t => {
  const { peer, server } = await setup(t)
  const a = peer(), b = peer()
  a.host({ name: 'Host', type: 'chair', difficulty: 'hard', map: 1 })
  await until(() => a.lobbyResult, 'room creation')
  const code = a.room.code
  assert.match(code, /^[A-HJ-NP-Z2-9]{5}$/)
  a.start()
  await until(() => a.error, 'single player start refusal')
  assert.match(a.error, /one friend/)
  b.join({ name: 'Guest', type: 'sofa', code: code.toLowerCase() })
  await until(() => b.id && a.room.players.length === 2, 'two seats')
  assert.equal(b.hostId, a.id)
  b.start()
  await until(() => b.error, 'non-host start refusal')
  assert.match(b.error, /Only the host/)
  a.start()
  await until(() => a.snapshot && b.snapshot, 'first state')
  assert.equal(a.snapshot.map, 1)
  assert.equal(b.snapshot.difficulty, 'hard')
  assert.equal(a.snapshot.phase, 'playing')
  const z = net => net.snapshot.players.find(p => p.id === b.id).z
  const initial = z(a)
  b.input({ x: 0, z: -1, freeze: false, ability: false })
  await until(() => z(a) < initial && z(b) < initial, 'a movement visible to both players')
  const c = peer()
  c.join({ code })
  await until(() => c.error, 'mid-round join refusal')
  assert.match(c.error, /underway/)
  a.close()
  await until(() => b.hostId === b.id && b.snapshot.players.length === 1, 'host migration')
  assert.equal(b.snapshot.players[0].id, b.id)
  server.disconnectAll()
  await until(() => b.reason, 'disconnect notification')
})

test('six seats, room isolation, voice signaling consent, input sanitization', async t => {
  const { peer } = await setup(t)
  const a = peer(), guest = peer()
  a.host({ name: '<Bad/>', type: 'invalid', difficulty: 'invalid', map: -1 })
  await until(() => a.room, 'host')
  assert.equal(a.room.players[0].name, 'Bad')
  assert.equal(a.room.players[0].type, 'chair')
  assert.equal(a.room.map, 0)
  assert.equal(a.room.difficulty, 'normal')
  guest.join({ code: '00000' })
  await until(() => guest.error, 'invalid code')
  assert.match(guest.error, /not found/)
  const code = a.room.code
  const others = Array.from({ length: 5 }, peer)
  for (const p of others) p.join({ code, type: 'lamp', name: 'Lamp' })
  await until(() => a.room.players.length === 6 && others.every(p => p.id), 'six seats')
  guest.error = null
  guest.join({ code })
  await until(() => guest.error, 'full room')
  assert.match(guest.error, /full/)
  guest.host({ name: 'Another room', type: 'bin' })
  await until(() => guest.id, 'isolated room')
  assert.notEqual(guest.room.code, code)
  const b = others[0]
  const signals = []
  b.signal = msg => signals.push(msg)
  const offer = sdp => a.send({ op: 'signal', to: b.id, description: { type: 'offer', sdp } })
  a.send({ op: 'voice', enabled: true })
  offer('without consent')
  await until(() => b.room.players.some(p => p.voice), 'first microphone')
  b.send({ op: 'voice', enabled: true })
  await until(() => a.room.players.filter(p => p.voice).length === 2, 'second microphone')
  guest.send({ op: 'voice', enabled: true })
  guest.send({ op: 'signal', to: b.id, description: { type: 'offer', sdp: 'wrong room' } })
  await until(() => guest.room.players[0].voice, 'separate voice roster')
  offer('consent')
  await until(() => signals.length, 'signal delivered')
  assert.deepEqual(signals.map(s => s.description.sdp), ['consent'])
  a.start()
  await until(() => others.every(p => p.snapshot?.players.length === 6), 'six player match')
  b.input({ x: 0, z: 0, freeze: false, ability: true })
  b.input({ x: 0, z: 0, freeze: true, ability: false })
  await until(() => a.snapshot.players.some(p => p.id === b.id && p.cooldown > 0 && p.frozen),
    'very short ability tap followed by freeze')
  assert.equal(guest.state, null)
  assert.equal(signals.length, 1)
})

test('round end, lobby reset and rematch with the same code and players', async t => {
  const { peer } = await setup(t, {
    ...game, createGame(options) {
      const state = game.createGame(options)
      state.time = 0.04
      return state
    },
  })
  const a = peer(), b = peer()
  a.host({ name: 'One', type: 'mirror' })
  await until(() => a.room, 'room')
  const code = a.room.code
  b.join({ name: 'Two', type: 'cart', code })
  await until(() => b.id, 'join')
  for (let i = 0; i < 2; i++) {
    a.start()
    await until(() => a.state?.phase === 'lost' && b.state?.phase === 'lost', 'round end')
    a.lobby()
    await until(() => !a.state && !b.state, 'reset')
    assert.equal(b.room.code, code)
    assert.equal(a.room.players.length, 2)
  }
})
