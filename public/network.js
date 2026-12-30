import { RoomAudio } from './voice.js'
export class Network {
  constructor({ onLobby, onState, onError, onClose, onVoice, onLeft, url } = {}) {
    this.handlers = { onLobby, onState, onError, onClose, onVoice, onLeft }
    this.url = url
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
    ws.binaryType = "arraybuffer"
    this.socket = ws
    this.timeout = setTimeout(() => {
      if (this.socket !== ws || this.id) return
      this.close()
      this.handlers.onError?.('The game server did not respond. Check your connection.')
    }, 8000)
    ws.onopen = () => { if (this.socket === ws) this.send(request) }
    ws.onmessage = event => {
      if (this.socket !== ws) return
      if(typeof event.data!=='string'){this.audio?.receive(event.data);return}
      let msg
      try { msg = JSON.parse(event.data) }
      catch { return }
      switch (msg.op) {
        case 'lobby':
        case 'members':
          clearTimeout(this.timeout)
          this.id = msg.id
          this.hostId = msg.hostId
          for(const p of this.room?.players||[]){
            if(!msg.players.some(q=>q.id===p.id))this.handlers.onLeft?.(p.name)
          }
          this.room = msg
          this.audio?.syncRoster?.()
          if (msg.op === 'lobby') {
            this.state = null
            this.handlers.onLobby?.(msg)
          }
          break
        case 'state':
          this.state = msg.state
          this.handlers.onState?.(msg.state)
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
    if(enabled && (this.audio || !this.id))return
    const request = ++this.voiceRequest
    if (!enabled) {
      this.send({op:'voice',enabled:false})
      this.audio?.stop()
      this.audio=null
      this.handlers.onVoice?.(false)
      return
    }
    if (!globalThis.navigator?.mediaDevices?.getUserMedia || !globalThis.AudioContext) {
      this.handlers.onError?.('Voice requires HTTPS. Open the public game link in Chrome or Safari.')
      return
    }
    try {
      const roomAudio = this.audio = new RoomAudio(this)
      await roomAudio.start()
      if (request!==this.voiceRequest || !this.id) {roomAudio.stop();return}
      this.send({op:'voice',enabled:true})
      this.handlers.onVoice?.(true)
    } catch (error) {
      if(request!==this.voiceRequest)return
      this.voice(false)
      this.handlers.onError?.({
        NotAllowedError:'Allow microphone access in browser and phone settings, then join voice again.',
        NotReadableError:'Microphone busy. Close other calling apps and rejoin voice.',
      }[error.name] || 'No working microphone. Check your input device and rejoin voice.')
    }
  }
}
