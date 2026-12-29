// Short synthesized feedback for controls and gameplay events.
let ctx, master
export function audioOn(on){
  if(!window.AudioContext)return
  if(!ctx && on){
    ctx=new AudioContext()
    master=ctx.createGain()
    master.connect(ctx.destination)
  }
  if(!ctx)return
  if(on && ctx.state==='suspended')ctx.resume().catch(()=>{})
  master.gain.setTargetAtTime(on?.38:0,ctx.currentTime,.01)
}
const effects={
 click:[480,220,.065,.2,'sine'], pickup:[750,1800,.25,.25,'sine'], freeze:[310,75,.14,.18,'triangle'],
 ability:[170,850,.36,.19,'triangle'], alert:[430,740,.2,.13,'square'], chase:[220,540,.36,.16,'sawtooth'],
 down:[460,60,.55,.3,'triangle'], open:[445,1580,.42,.3,'sine'], win:[260,1450,.65,.25,'triangle'],
 lost:[240,35,.8,.34,'triangle'], tick:[950,680,.08,.23,'sine'],roll:[110,73,.09,.08,'triangle']
}
export function sound(event){
  if(!ctx||ctx.state!=='running')return
  const [a,b,d,v,w]=effects[event],o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
  o.type=w
  o.frequency.setValueAtTime(a,t)
  o.frequency.exponentialRampToValueAtTime(b,t+d)
  g.gain.setValueAtTime(.0001,t)
  g.gain.exponentialRampToValueAtTime(v,t+.011)
  g.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(g).connect(master)
  o.start(t);o.stop(t+d+.01)
}
