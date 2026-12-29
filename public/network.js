// One WebSocket for room, state and signaling. Microphone audio travels directly
// between opted-in players on the same network, never through the game server.
export class Network {
  constructor({ onLobby, onState, onError, onClose, onVoice, url } = {}) {
    this.handlers = { onLobby, onState, onError, onClose, onVoice }
    this.url = url
    this.peers = new Map()
    this.voiceRequest = 0
    this.nextInput = 0
  }

  host({ name, type, map, difficulty }) {
    this.connect({ op: 'host', name, type, map, difficulty })
  }

  join({ code, name, type }) {
    this.connect({ op: 'join', code, name, type })
  }

  connect(request) {
    this.close()
    let ws
    try {
      if (!this.url && !/^https?:$/.test(location.protocol)) throw new Error()
      ws = new WebSocket(this.url || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/ws')
    } catch {
      return this.handlers.onError?.('Launch the game through the local server to play with friends.')
    }
    this.socket = ws
    this.timeout = setTimeout(() => {
      if (this.socket !== ws || this.id) return
      this.close()
      this.handlers.onError?.('The game server did not respond. Check your connection.')
    }, 8000)
    ws.onopen = () => { if (this.socket === ws) this.send(request) }
    ws.onmessage = event => {
      if (this.socket !== ws) return
      let msg
      try { msg = JSON.parse(event.data) }
      catch { return }
      switch (msg.op) {
        case 'lobby':
        case 'members':
          clearTimeout(this.timeout)
          this.id = msg.id
          this.hostId = msg.hostId
          this.room = msg
          this.syncPeers()
          if (msg.op === 'lobby') {
            this.state = null
            this.updateVolumes()
            this.handlers.onLobby?.(msg)
          }
          break
        case 'state':
          this.state = msg.state
          this.updateVolumes()
          this.handlers.onState?.(msg.state)
          break
        case 'signal':
          this.signal(msg)
          break
        case 'error':
          if (!this.id) this.close()
          this.handlers.onError?.(msg.message)
          break
      }
    }
    ws.onclose = event => {
      if (this.socket !== ws) return
      const joined = !!this.id
      this.close()
      if (joined) this.handlers.onClose?.(event.reason || 'Disconnected from the room.')
      else this.handlers.onError?.('Unable to connect. Check that the game server is running.')
    }
  }

  send(msg) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(msg))
  }

  start() { this.send({ op: 'start' }) }
  lobby() { this.send({ op: 'lobby' }) }

  input({ x, z, freeze, ability }) {
    if (this.state?.phase !== 'playing') return
    const now = performance.now()
    if (now < this.nextInput && this.lastAbility === ability && this.lastFreeze === freeze) return
    this.nextInput = now + 30
    this.lastAbility = ability
    this.lastFreeze = freeze
    this.send({ op: 'input', x, z, freeze, ability })
  }

  close() {
    clearTimeout(this.timeout)
    const socket = this.socket
    this.socket = null
    socket?.close()
    this.id = this.hostId = this.room = this.state = null
    this.voice(false)
  }

  async voice(enabled) {
    const request = ++this.voiceRequest
    if (!enabled) {
      for (const id of this.peers.keys()) this.dropPeer(id)
      if (this.stream) {
        this.stream.getTracks().forEach(track => track.stop())
        this.stream = null
        this.send({ op: 'voice', enabled: false })
        this.handlers.onVoice?.(false)
      }
      return
    }
    if (this.stream || !this.id) return
    if (!globalThis.RTCPeerConnection || !globalThis.navigator?.mediaDevices?.getUserMedia) {
      this.handlers.onVoice?.(false)
      return this.handlers.onError?.('Voice chat needs HTTPS or localhost in a supported browser.')
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true }, video: false,
      })
      if (this.voiceRequest !== request || !this.id) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      this.stream = stream
      for (const track of stream.getAudioTracks()) track.onended = () => this.voice(false)
      this.send({ op: 'voice', enabled: true })
      this.handlers.onVoice?.(true)
    } catch {
      if (this.voiceRequest !== request) return
      this.handlers.onVoice?.(false)
      this.handlers.onError?.('Microphone unavailable. Check your browser permissions.')
    }
  }

  dropPeer(id) {
    const peer = this.peers.get(id)
    if (!peer) return
    this.peers.delete(id)
    peer.audio.pause()
    peer.audio.srcObject = null
    peer.pc.close()
  }

  syncPeers() {
    const active = this.room.players.filter(p => p.voice).map(p => p.id)
    if (!this.stream || !active.includes(this.id)) return
    for (const id of this.peers.keys()) if (!active.includes(id)) this.dropPeer(id)
    for (const id of active) {
      if (id === this.id || this.peers.has(id)) continue
      const pc = new RTCPeerConnection({ iceServers: [] })
      const audio = new Audio()
      const peer = { pc, audio, queue: Promise.resolve(), candidates: [] }
      this.peers.set(id, peer)
      pc.ontrack = event => {
        audio.srcObject = event.streams[0]
        this.updateVolumes()
        audio.play().catch(() => {
          if (this.peers.get(id) === peer) this.handlers.onError?.('Enable audio playback in this browser to hear friends.')
        })
      }
      pc.onicecandidate = event => {
        if (event.candidate && this.peers.get(id) === peer)
          this.send({ op: 'signal', to: id, candidate: event.candidate })
      }
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' && this.peers.get(id) === peer) this.voiceFailed(id)
      }
      for (const track of this.stream.getAudioTracks()) pc.addTrack(track, this.stream)
      // Exactly one end of the pair initiates, preventing simultaneous offers.
      if (this.id < id) this.signal({ from: id })
    }
  }

  voiceFailed(id) {
    this.dropPeer(id)
    this.handlers.onError?.('Could not reach a teammate’s microphone. Toggle voice to retry.')
  }

  signal({ from, description, candidate }) {
    const peer = this.peers.get(from)
    if (!peer) return
    const { pc } = peer
    peer.queue = peer.queue.then(async () => {
      if (this.peers.get(from) !== peer) return
      if (candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(candidate)
        else peer.candidates.push(candidate)
        return
      }
      if (description) {
        await pc.setRemoteDescription(description)
        for (const ice of peer.candidates.splice(0)) await pc.addIceCandidate(ice)
        if (description.type === 'answer') return
      }
      await pc.setLocalDescription()
      if (this.peers.get(from) === peer)
        this.send({ op: 'signal', to: from, description: pc.localDescription })
    }).catch(() => { if (this.peers.get(from) === peer) this.voiceFailed(from) })
  }

  updateVolumes() {
    if (!this.peers.size) return
    const players = this.state?.phase === 'playing' && this.state.players
    const me = players && players.find(p => p.id === this.id)
    for (const [id, { audio }] of this.peers) {
      const p = players && players.find(p => p.id === id)
      const d = me && p ? Math.hypot(me.x - p.x, me.z - p.z) : 0
      audio.volume = Math.min(1, Math.max(0, (17 - d) / 13))
    }
  }
}
