import { randomInt, randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocket, WebSocketServer } from 'ws'
import { createGame, stepGame, removePlayer } from './public/game.js'

const base = path.dirname(fileURLToPath(import.meta.url))
const publicRoot = path.join(base, 'public')
const threeRoot = path.join(base, 'node_modules', 'three', 'build')
const mediaTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4', '.webmanifest': 'application/manifest+json',
}

async function serve(req, res) {
  const end = (status, msg) => res.writeHead(status).end(msg)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-cache')
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'Method not allowed')
  let url
  try {
    url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  } catch {
    return end(400, 'Bad URL')
  }
  if (url === '/') url = '/index.html'
  const parts = url.slice(1).split('/')
  const type = mediaTypes[path.extname(url)]
  if (!type || parts.some(p => !/^[a-zA-Z0-9_-][a-zA-Z0-9_. -]*$/.test(p)
    || /[. ]$/.test(p) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p))) {
    return end(404, 'Not found')
  }
  let file = path.join(publicRoot, ...parts)
  if (/^\/vendor\/three\.(module|core)\.js$/.test(url)) file = path.join(threeRoot, parts[1])
  if (url.startsWith('/vendor/three/addons/')) {
    file = path.join(base, 'node_modules', 'three', 'examples', 'jsm', ...parts.slice(3))
  }
  try {
    const bytes = await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': bytes.length })
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch {
    end(404, 'Not found')
  }
}

function lanAddresses(port) {
  const entries = Object.entries(networkInterfaces()).flatMap(([name, nets]) =>
    nets.filter(net => net.family === 'IPv4' && !net.internal).map(net => ({
      url: 'http://' + net.address + ':' + port + '/',
      virtual: /virtual|docker|vethernet|vpn|vmware|tailscale/i.test(name),
    })))
  return entries.sort((a, b) => Number(a.virtual) - Number(b.virtual)).map(net => net.url)
}

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const furniture = new Set(['chair', 'sofa', 'lamp', 'bin', 'cart', 'mirror'])
const difficulties = new Set(['easy', 'normal', 'hard'])

function playerDetails(id, data) {
  const safe = typeof data.name === 'string'
    ? data.name.replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim() : ''
  return {
    id, name: Array.from(safe).slice(0, 18).join('') || 'Guest',
    type: furniture.has(data.type) ? data.type : 'chair', voice: false,
  }
}

function movement(msg) {
  const x = Number.isFinite(msg.x) ? msg.x : 0
  const z = Number.isFinite(msg.z) ? msg.z : 0
  const norm = Math.max(1, Math.hypot(x, z))
  return { x: x / norm, z: z / norm, freeze: msg.freeze === true, ability: msg.ability === true }
}

function send(ws, data, skippable = false) {
  if (ws.readyState !== WebSocket.OPEN) return
  // Skip snapshots for a slow client without ever blocking the rest of the room.
  if (ws.bufferedAmount > 1024 * 1024) return ws.terminate()
  if (skippable && ws.bufferedAmount > 65536) return
  ws.send(typeof data === 'string' ? data : JSON.stringify(data))
}

function snapshot(room) {
  const data = JSON.stringify({ op: 'state', state: room.state })
  for (const ws of room.members.values()) send(ws, data, room.state.phase === 'playing')
}

function roster(room) {
  const players = Array.from(room.members.values(), ws => ws.player)
  for (const ws of room.members.values()) {
    send(ws, { op: room.state ? 'members' : 'lobby', id: ws.id, players, lan: ws.lan,
      code: room.code, hostId: room.hostId, map: room.map, difficulty: room.difficulty })
  }
}

export function createGameServer(engine = { createGame, stepGame, removePlayer }) {
  const server = createServer(serve)
  const rooms = new Map()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16384, perMessageDeflate: false })
  server.on('upgrade', (req, socket, head) => {
    if (!['/ws','/api/ws'].includes(req.url.split('?')[0]) || wss.clients.size >= 192) return socket.destroy()
    // Allow same-host browsers and direct connections from non-browser clients.
    const origin = req.headers.origin
    if (origin && origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host) {
      return socket.destroy()
    }
    wss.handleUpgrade(req, socket, head, ws => {
      if (['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(socket.remoteAddress)
          && /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/i.test(req.headers.host)) {
        ws.lan = lanAddresses(server.address().port)[0]
      }
      wss.emit('connection', ws)
    })
  })

  function handle(ws, msg) {
    const fail = message => send(ws, { op: 'error', message })
    if (!msg || typeof msg !== 'object') return
    if (!ws.room) {
      let room
      if (msg.op === 'host') {
        if (rooms.size >= 64) return fail('Server full. Try again in a minute.')
        let code
        do {
          code = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('')
        } while (rooms.has(code))
        room = {
          code, hostId: ws.id, members: new Map(), state: null, inputs: {}, frame: 0,
          map: Number.isInteger(msg.map) && msg.map >= 0 && msg.map < 5 ? msg.map : 0,
          difficulty: difficulties.has(msg.difficulty) ? msg.difficulty : 'normal',
        }
        rooms.set(code, room)
      } else if (msg.op === 'join') {
        room = typeof msg.code === 'string' && rooms.get(msg.code.trim().toUpperCase())
        if (!room) return fail('Room not found. Check the code and server address.')
        if (room.state) return fail('Round already underway. Wait for the next lobby.')
        if (room.members.size >= 6) return fail('Room full. Up to six players can join.')
      } else return
      ws.room = room
      ws.player = playerDetails(ws.id, msg)
      room.members.set(ws.id, ws)
      roster(room)
      return
    }

    const room = ws.room
    switch (msg.op) {
      case 'start': {
        if (ws.id !== room.hostId) return fail('Only the host can start the round.')
        if (room.state) return
        if (room.members.size < 2) return fail('Invite at least one friend to start.')
        const players = Array.from(room.members.values(), p => ({
          id: p.id, name: p.player.name, type: p.player.type,
        }))
        room.inputs = {}
        room.frame = 0
        room.state = engine.createGame({ map: room.map, difficulty: room.difficulty, players })
        snapshot(room)
        break
      }
      case 'lobby':
        if (ws.id !== room.hostId) return fail('Only the host can reopen the lobby.')
        if (room.state?.phase === 'playing') return fail('Finish this round first.')
        room.state = null
        roster(room)
        break
      case 'input':
        if (room.state?.phase === 'playing') {
          ws.lastInput = performance.now()
          // A press and release can arrive together between two simulation ticks.
          ws.pendingAbility ||= msg.ability === true && !room.inputs[ws.id]?.ability
          room.inputs[ws.id] = movement(msg)
        }
        break
      case 'voice':
        if (ws.player.voice !== (msg.enabled === true)) {
          ws.player.voice = msg.enabled === true
          roster(room)
        }
        break
      case 'signal': {
        const other = room.members.get(msg.to)
        if (!ws.player.voice || !other?.player.voice || other === ws) return
        if (['answer', 'offer'].includes(msg.description?.type) && typeof msg.description.sdp === 'string') {
          send(other, { op: 'signal', from: ws.id,
            description: { type: msg.description.type, sdp: msg.description.sdp } })
        } else if (typeof msg.candidate?.candidate === 'string') {
          send(other, { op: 'signal', from: ws.id, candidate: msg.candidate })
        }
        break
      }
    }
  }

  wss.on('connection', ws => {
    ws.id = randomUUID()
    ws.created = performance.now()
    ws.alive = true
    ws.on('pong', () => { ws.alive = true })
    ws.on('error', () => ws.terminate())
    let tokens = 150
    let last = performance.now()
    ws.on('message', (data, binary) => {
      if (binary) return ws.close(1003, 'Text only')
      const now = performance.now()
      tokens = Math.min(150, tokens + (now - last) * 0.075) - 1
      last = now
      if (tokens < 0) return ws.close(1008, 'Too many requests')
      let msg
      try { msg = JSON.parse(data.toString()) }
      catch { return ws.close(1007, 'Invalid JSON') }
      handle(ws, msg)
    })
    ws.on('close', () => {
      const room = ws.room
      if (!room) return
      room.members.delete(ws.id)
      delete room.inputs[ws.id]
      if (!room.members.size) return void rooms.delete(room.code)
      if (room.hostId === ws.id) room.hostId = room.members.keys().next().value
      if (room.state?.phase === 'playing') engine.removePlayer(room.state, ws.id)
      roster(room)
      if (room.state) snapshot(room)
    })
  })

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive || (!ws.room && performance.now() - ws.created > 15000)) ws.terminate()
      else { ws.alive = false; ws.ping() }
    }
  }, 15000)

  // Fixed 60 Hz simulation, 20 Hz snapshots. Cap catch-up after a suspended host.
  const step = 1000 / 60
  let prev = performance.now()
  let debt = 0
  const timer = setInterval(() => {
    const now = performance.now()
    debt += Math.min(150, now - prev)
    prev = now
    for (; debt >= step; debt -= step) {
      for (const room of rooms.values()) {
        if (room.state?.phase !== 'playing') continue
        const inputs = {}
        for (const ws of room.members.values()) {
          const input = room.inputs[ws.id]
          if (input && now - ws.lastInput < 650) {
            inputs[ws.id] = ws.pendingAbility ? { ...input, ability: true } : input
          }
          ws.pendingAbility = false
        }
        engine.stepGame(room.state, inputs, 1 / 60)
        if (++room.frame % 3 === 0 || room.state.phase !== 'playing') snapshot(room)
      }
    }
  }, 8)

  server.once('close', () => {
    clearInterval(heartbeat)
    clearInterval(timer)
    wss.close()
  })
  server.disconnectAll = () => { for (const ws of wss.clients) ws.terminate() }
  return server
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173)
  const server = createGameServer()
  server.on('error', err => {
    console.error(err.code === 'EADDRINUSE'
      ? 'Port ' + port + ' is already in use. Try opening http://localhost:' + port + '/'
      : err.message)
    process.exit(1)
  })
  server.listen(port, '0.0.0.0', () => {
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', 'http://localhost:' + port + '/'], { windowsHide: true, stdio: 'ignore' })
      browser.on('error', () => console.log('Open the local link below in a browser.'))
      browser.unref()
    }
    console.log('\n  Act Natural   http://localhost:' + port + '/')
    for (const url of lanAddresses(port)) console.log('  LAN friends   ' + url)
    console.log('\n  Keep this window open while playing. Press Ctrl+C to stop.\n')
  })
}
