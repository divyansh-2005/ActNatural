// 40 ms frames of 16 kHz, logarithmically compressed mono speech.
// The room's existing WebSocket works through networks that block peer audio.
const RATE=16000, SIZE=640
const decoder=new TextDecoder()
const samples=Float32Array.from({length:256},(_,i)=>{
  const v=(i-128)/127
  return Math.sign(v)*(256**Math.abs(v)-1)/255
})
export class RoomAudio{
  constructor(net){
    this.net=net
    this.ctx=new AudioContext({latencyHint:'interactive'})
    this.next=new Map()
    this.playing=new Map()
    this.data=new Uint8Array(SIZE)
    this.index=this.phase=this.sum=this.n=0
    this.resume=()=>{
      if(this.closed||this.ctx.state==='running')return
      this.ctx.resume().then(()=>{this.blocked=false}).catch(()=>{})
    }
  }
  async start(){
    this.resume()
    document.addEventListener('pointerup',this.resume)
    document.addEventListener('touchend',this.resume)
    document.addEventListener('visibilitychange',this.resume)
    const stream=await navigator.mediaDevices.getUserMedia({
      audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},video:false
    })
    if(this.closed){stream.getTracks().forEach(t=>t.stop());return}
    const ctx=this.ctx
    this.stream=stream
    this.resume()
    const track=stream.getAudioTracks()[0]
    if(!track||track.readyState==='ended')throw new Error('No live microphone')
    track.onended=()=>{
      if(this.closed)return
      this.net.voice(false)
      this.net.handlers.onError?.('Microphone disconnected. Join voice again to reconnect.')
    }
    this.source=ctx.createMediaStreamSource(stream)
    if(ctx.audioWorklet){
      const worker=`class Encoder extends AudioWorkletProcessor{
        constructor(){super();this.buf=new Float32Array(1024);this.i=0}
        process(inputs){
          const a=inputs[0]?.[0]
          if(a)for(const v of a){
            this.buf[this.i++]=v
            if(this.i===1024){this.port.postMessage(this.buf);this.i=0}
          }
          return true
        }
      }
      registerProcessor('voice-capture',Encoder)`
      const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}))
      try{
        await ctx.audioWorklet.addModule(url)
        if(this.closed)return
        this.node=new AudioWorkletNode(ctx,'voice-capture',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]})
        this.node.port.onmessage=e=>this.encode(e.data)
      }catch{ /* Older browsers use the main thread capture path. */ }
      finally{URL.revokeObjectURL(url)}
    }
    if(this.closed)return
    if(!this.node){
      this.node=ctx.createScriptProcessor(1024,1,1)
      this.node.onaudioprocess=e=>this.encode(e.inputBuffer.getChannelData(0))
    }
    // The processor writes only silence locally, never monitor the user's mic.
    this.source.connect(this.node).connect(ctx.destination)
  }
  syncRoster(){
    // Cancel already scheduled audio when a participant leaves or withdraws
    // consent, including buffers waiting for an interrupted phone to resume.
    const {room,id}=this.net
    const active=new Set(room.players.filter(p=>p.voice).map(p=>p.id))
    for(const [sender,sources] of this.playing){
      if(active.has(id)&&active.has(sender))continue
      for(const src of sources)src.stop()
      this.playing.delete(sender)
      this.next.delete(sender)
    }
    if(!active.has(id)||active.size<2)this.index=this.phase=this.sum=this.n=0
  }
  setMuted(muted){
    this.muted=muted
    for(const track of this.stream.getAudioTracks())track.enabled=!muted
    this.index=this.phase=this.sum=this.n=0
  }
  encode(a){
    if(this.muted)return
    const net=this.net,ws=net.socket
    if(this.closed||ws?.readyState!==1||!net.room?.players.some(p=>p.id!==net.id&&p.voice)){
      this.index=0
      return
    }
    for(const v of a){
      this.sum+=v;this.n++
      this.phase+=RATE
      if(this.phase<this.ctx.sampleRate)continue
      this.phase-=this.ctx.sampleRate
      const x=Math.min(1,Math.max(-1,this.sum/this.n))
      this.sum=this.n=0
      this.data[this.index++]=128+Math.round(Math.sign(x)*127*Math.log1p(255*Math.abs(x))/Math.log(256))
      if(this.index===SIZE){
        this.index=0
        if(ws.bufferedAmount<32768)ws.send(this.data)
      }
    }
  }
  receive(frame){
    if(this.closed||frame.byteLength!==36+SIZE||!this.stream)return
    const id=decoder.decode(new Uint8Array(frame,0,36))
    if(!this.net.room?.players.some(p=>p.id===id&&p.voice))return
    const c=this.ctx
    if(c.state!=='running'){
      // Avoid queuing 25 resume requests per second per teammate while a
      // phone requires another user gesture after a call or app switch.
      if(!this.blocked){
        this.blocked=true
        this.resume()
        this.net.handlers.onError?.('Tap the screen to resume voice audio.')
      }
      return
    }
    this.blocked=false
    const next=this.next.get(id)||0
    if(next>c.currentTime+.28)return
    const t=next<c.currentTime+.005?c.currentTime+.085:next
    const buffer=c.createBuffer(1,SIZE,RATE)
    const arr=buffer.getChannelData(0),data=new Uint8Array(frame,36)
    for(let i=0;i<SIZE;i++)arr[i]=samples[data[i]]
    const src=c.createBufferSource(),gain=c.createGain()
    const players=this.net.state?.players||[]
    const a=players.find(p=>p.id===id),b=players.find(p=>p.id===this.net.id)
    const dist=a&&b&&!a.escaped&&!b.escaped?Math.hypot(a.x-b.x,a.z-b.z):0
    gain.gain.value=Math.max(.4,Math.min(1,1.2-dist*.032))
    src.buffer=buffer
    src.connect(gain).connect(c.destination)
    const sources=this.playing.get(id)||new Set()
    this.playing.set(id,sources)
    sources.add(src)
    src.onended=()=>{sources.delete(src);src.disconnect();gain.disconnect()}
    src.start(t)
    this.next.set(id,t+buffer.duration)
  }
  stop(){
    if(this.closed)return
    this.closed=true
    document.removeEventListener('pointerup',this.resume)
    document.removeEventListener('touchend',this.resume)
    document.removeEventListener('visibilitychange',this.resume)
    this.stream?.getTracks().forEach(t=>t.stop())
    this.source?.disconnect()
    this.node?.disconnect()
    this.playing.clear()
    this.ctx.close().catch(()=>{})
  }
}
