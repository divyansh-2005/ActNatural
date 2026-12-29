import { MAPS } from './maps.js'

// Shared by the browser and the room server. Only the map and navigation
// caches are static, so the state is safe to snapshot or send over the wire.
export const TYPES = {
  chair: {name:'Office Chair', ability:'Turbo Wheels', description:'Race away at double speed for 2.5 seconds.', cooldown:10},
  sofa: {name:'Sofa', ability:'Bulldozer', description:'Charge through guards to knock them out for 4 seconds.', cooldown:14},
  lamp: {name:'Lamp', ability:'Flash', description:'Blind visible guards within 10 metres for 5 seconds.', cooldown:15},
  bin: {name:'Dustbin', ability:'Lid Down', description:'Move unseen for 5 seconds, even during a chase.', cooldown:18},
  cart: {name:'Shopping Cart', ability:'Express Lane', description:'Give the whole team a 55% speed boost for 4 seconds.', cooldown:16},
  mirror: {name:'Mirror', ability:'Reflection', description:'For 4 seconds, stun any guard who looks your way.', cooldown:16}
}
const settings = {
  easy:   {duration:600, strikes:5, count:2, speed:4.7, range:9.5, notice:0.65},
  normal: {duration:360, strikes:3, count:3, speed:5.7, range:11, notice:0.95},
  hard:   {duration:240, strikes:2, count:4, speed:6.7, range:12.5, notice:1.28}
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const dist = (a,b) => Math.hypot(a.x-b.x, a.z-b.z)
const facing = (a,b) => Math.atan2(a.x-b.x, a.z-b.z)
const tick = (v,dt) => Math.max(0, v-dt)
const HERO = .61, GUARD = .48

function cast(m, x, z, dx, dz, range, pad=0) {
  const ix = 1/(Math.abs(dx)<1e-9 ? 1e-9 : dx)
  const iz = 1/(Math.abs(dz)<1e-9 ? 1e-9 : dz)
  let d = Math.min(range,
    ((ix>0 ? 1 : -1)*(m.width/2-pad)-x)*ix,
    ((iz>0 ? 1 : -1)*(m.depth/2-pad)-z)*iz)
  for (const o of m.obstacles) {
    const tx=(o.x-x)*ix, tz=(o.z-z)*iz
    const rx=(o.w/2+pad)*Math.abs(ix), rz=(o.d/2+pad)*Math.abs(iz)
    const from = Math.max(0, tx-rx, tz-rz)
    if (from<d && from<=Math.min(tx+rx,tz+rz)) d=from
  }
  return d
}
export function rayDistance(mapIndex, x, z, yaw, range) {
  return cast(MAPS[mapIndex],x,z,-Math.sin(yaw),-Math.cos(yaw),range)
}
function clear(m,a,b,pad=0) {
  const d=dist(a,b)
  return d<.001 || cast(m,a.x,a.z,(b.x-a.x)/d,(b.z-a.z)/d,d,pad) >= d-.0001
}
function open(m, x, z, r) {
  return Math.abs(x)<=m.width/2-r && Math.abs(z)<=m.depth/2-r &&
    !m.obstacles.some(o => Math.abs(x-o.x)<o.w/2+r && Math.abs(z-o.z)<o.d/2+r)
}
function move(m,p,vx,vz,r) {
  if(open(m,p.x+vx,p.z,r)) p.x+=vx
  if(open(m,p.x,p.z+vz,r)) p.z+=vz
}

// Permanent visibility graph around obstacle corners. Re-route guards
// through the shortest visible corner when a chase goes around a wall.
const graphs = new WeakMap()
function navigation(m) {
  if (graphs.has(m)) return graphs.get(m)
  const pts=[]
  for(const o of m.obstacles) for(const sx of [-1,1]) for(const sz of [-1,1]) {
    const x=o.x+sx*(o.w/2+GUARD+.12), z=o.z+sz*(o.d/2+GUARD+.12)
    if(open(m,x,z,GUARD+.05)) pts.push({x,z})
  }
  const d=pts.map((a,i)=>pts.map((b,j)=>
    i===j ? 0 : clear(m,a,b,GUARD) ? dist(a,b) : Infinity))
  for(let k=0;k<pts.length;k++) for(let i=0;i<pts.length;i++) {
    if(d[i][k]===Infinity) continue
    for(let j=0;j<pts.length;j++) d[i][j]=Math.min(d[i][j],d[i][k]+d[k][j])
  }
  const graph={pts,d}
  graphs.set(m,graph)
  return graph
}
function nextCorner(m,a,b) {
  const {pts,d}=navigation(m)
  const ends=[]
  for(let j=0;j<pts.length;j++) if(clear(m,pts[j],b,GUARD)) ends.push([j,dist(pts[j],b)])
  let best=Infinity, point=b
  for(let i=0;i<pts.length;i++) {
    const from=dist(a,pts[i])
    if(from<.025 || !clear(m,a,pts[i],GUARD)) continue
    for(const [j,end] of ends) {
      const length=from+d[i][j]+end
      if(length<best) {best=length; point=pts[i]}
    }
  }
  return point
}

function spawn(m, i) {
  return {x:m.spawn.x + [0,-1.7,1.7,-3.4,3.4,0][i%6],
    z:m.spawn.z+(i===5?1.5:0), yaw:0, speed:0, vx:0, vz:0,
    alert:0, chased:false, seen:false, inZone:false, down:0, frozen:false,
    active:0, boost:0, shield:0}
}
export function createGame({map=0,difficulty='normal',players=[{id:'p1',name:'Player',type:'chair'}]}={}) {
  const m=MAPS[map], cfg=settings[difficulty]
  return {
    map,difficulty,phase:'playing',duration:cfg.duration,time:cfg.duration,
    score:0,strikes:cfg.strikes+players.length-1,captures:0,
    players:players.map(({id,name,type},i)=>({
      id,name,type,...spawn(m,i),cooldown:0,escaped:false,pressed:false
    })),
    cards:m.cards.map(p=>({...p,taken:false})),
    guards:m.patrols.slice(0,cfg.count).map(route=>({
      ...route[0], yaw:facing(route[0],route[1]), next:1, speed:0, stun:0,
      target:null, range:cfg.range, fov:Math.PI*.48, lost:0, corner:null
    }))
  }
}

function finish(s) {
  if (s.strikes<=0 || s.time<=0 || !s.players.length) s.phase='lost'
  else if (s.players.every(p=>p.escaped)) {
    s.phase='won'
    s.score+=Math.ceil(s.time)
  }
}
function release(g,stun=0) {
  g.target=null
  g.lost=0
  g.corner=null
  g.stun=Math.max(stun,g.stun)
  if(g.stun) g.speed=0
}
function clearPursuit(s,id) {
  for(const g of s.guards) if(g.target===id) release(g)
}
export function removePlayer(s,id) {
  s.players=s.players.filter(p=>p.id!==id)
  clearPursuit(s,id)
  if(s.phase==='playing') finish(s)
}

function activate(s,p) {
  p.cooldown=TYPES[p.type].cooldown
  switch(p.type) {
    case 'chair': p.active=2.5; break
    case 'sofa': p.active=3.5; break
    case 'lamp':
      p.active=.55
      for(const g of s.guards) if(dist(g,p)<=10 && clear(MAPS[s.map],g,p)) release(g,5)
      break
    case 'bin':
      p.active=5
      clearPursuit(s,p.id)
      p.alert=0
      break
    case 'cart':
      p.active=4
      for(const q of s.players) q.boost=4
      break
    case 'mirror': p.active=4; break
  }
}
function advancePlayer(s,m,p,input,dt) {
  const tap=!!input.ability && !p.pressed
  p.pressed=!!input.ability
  p.seen=p.chased=false
  for(const key of ['cooldown','active','shield','boost']) p[key]=tick(p[key],dt)
  if(p.escaped || p.down) return
  if(tap && !p.cooldown) activate(s,p)
  p.inZone=m.zones.some(zone=>zone.type===p.type && dist(p,zone)<=zone.r)
  const freezing=!!input.freeze
  let x=Number.isFinite(input.x)?input.x:0, z=Number.isFinite(input.z)?input.z:0
  const length=Math.max(1,Math.hypot(x,z))
  const speed=4.5*Math.max(p.boost?1.55:1, p.active && p.type==='chair'?2:1, p.active && p.type==='sofa'?1.45:1)
  const factor=freezing?0:speed/length
  const drag=freezing && p.inZone ? 1 : 1-Math.exp(-dt*(freezing?17:p.type==='chair'?8:12))
  p.vx+=(x*factor-p.vx)*drag
  p.vz+=(z*factor-p.vz)*drag
  p.speed=Math.hypot(p.vx,p.vz)
  p.frozen=freezing && p.speed<.35
  if(p.frozen) p.vx=p.vz=p.speed=0
  else if(p.speed>.2) p.yaw=Math.atan2(-p.vx,-p.vz)
  move(m,p,p.vx*dt,p.vz*dt,HERO)
  for(const card of s.cards) if(!card.taken && dist(card,p)<1.5 && clear(m,p,card)) {
    card.taken=true
    s.score+=300
  }
  if(dist(m.exit,p)<2.1 && s.cards.every(c=>c.taken)) {
    p.escaped=true
    p.speed=p.alert=0
    clearPursuit(s,p.id)
    s.score+=500
  }
}

function chargeStrike(s) {
  s.captures++
  s.strikes=Math.max(0,s.strikes-1)
  s.score-=100
}
// A compliant collision keeps groups readable without letting a parked player
// barricade a passage. Keep the push below walking speed, even at full overlap.
function bump(m,a,b,dt) {
  if(a.escaped || b.escaped || a.down || b.down || (a.frozen && b.frozen)) return
  const d=dist(a,b)
  if(d>=1.48) return
  const nx=d>.001?(b.x-a.x)/d:1, nz=d>.001?(b.z-a.z)/d:0
  const push=Math.min(1.7,(1.48-d)*8)*dt
  const impulse=clamp(((a.vx-b.vx)*nx+(a.vz-b.vz)*nz)*.12,0,.65)
  if(!a.frozen) {
    move(m,a,-nx*push,-nz*push,HERO)
    a.vx-=nx*impulse
    a.vz-=nz*impulse
  }
  if(!b.frozen) {
    move(m,b,nx*push,nz*push,HERO)
    b.vx+=nx*impulse
    b.vz+=nz*impulse
  }
}
function capture(s,p,g) {
  p.down=s.players.filter(q=>!q.escaped).length===1?2:8
  if(p.down===2) chargeStrike(s)
  p.awaitRescue=p.down===8
  p.chased=p.seen=p.frozen=false
  p.vx=p.vz=p.speed=p.active=p.boost=p.alert=0
  clearPursuit(s,p.id)
  release(g,2)
}
function rescue(s,m,p,i,dt) {
  if (p.awaitRescue && s.players.some(q=>!q.down && !q.escaped && dist(q,p)<1.65 && clear(m,q,p))) {
    p.down=0
    p.shield=3
    p.awaitRescue=false
    return
  }
  p.down=tick(p.down,dt)
  if(p.down===0) {
    if(p.awaitRescue) chargeStrike(s)
    Object.assign(p,spawn(m,i),{shield:3,awaitRescue:false})
  }
}

function sees(m,g,p) {
  const d=dist(g,p)
  if(d>g.range) return false
  const dot=(g.x-p.x)*Math.sin(g.yaw)+(g.z-p.z)*Math.cos(g.yaw)
  return (d<1.3 || dot>d*Math.cos(g.fov/2)) && clear(m,g,p)
}
function patrol(s,m,g,i,dt,cfg) {
  g.stun=tick(g.stun,dt)
  if(g.stun) return
  let target=s.players.find(p=>p.id===g.target)
  if(target) {
    if(dist(target,g)<g.range*1.35 && clear(m,g,target)) g.lost=0
    else g.lost+=dt
    if(g.lost>(target.frozen ? .28 : 1.1)) {release(g);target=null}
  }
  for(const p of s.players) {
    if(p.escaped || p.down || p.shield || p.type==='bin' && p.active) continue
    const d=dist(p,g)
    if(p.active && p.type==='sofa' && d<2.1 && clear(m,g,p)) {release(g,4);return}
    if(!sees(m,g,p) && !(p===target && !g.lost)) continue
    if(p.active && p.type==='mirror') {release(g,4);return}
    p.seen=true
    if(!p.frozen && !target) {
      p.alert=Math.min(1,p.alert+dt*cfg.notice*(1.55-.9*d/g.range))
      if(p.alert===1) {
        target=p
        g.target=p.id
        g.corner=null
      }
    }
  }
  const route=m.patrols[i]
  if(target && dist(g,target)<1.25 && clear(m,g,target)) {
    capture(s,target,g)
    return
  }
  if(!target && dist(g,route[g.next])<.15) {
    g.next=(g.next+1)%route.length
    g.corner=null
  }
  const goal=target || route[g.next]
  if(clear(m,g,goal,GUARD)) g.corner=null
  else if(!g.corner || dist(g,g.corner)<.025) g.corner=nextCorner(m,g,goal)
  const toward=g.corner || goal
  const d=dist(g,toward)
  const angle=facing(g,toward)-g.yaw
  const turn=(target?8:3.3)*dt
  g.yaw+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-turn,turn)
  g.speed=target?cfg.speed:(1.75+s.map*.12)*(s.cards.every(c=>c.taken)?1.35:1)
  if(d>.001) {
    const t=Math.min(1,dt*g.speed/d)
    move(m,g,(toward.x-g.x)*t,(toward.z-g.z)*t,GUARD)
  }
}

export function stepGame(s,inputsById={},dt=1/60) {
  if(s.phase!=='playing' || !(dt>0) || !Number.isFinite(dt)) return
  // Avoid a collision tunneling through a narrow wall on a slow client.
  if(dt>1/30) {
    const substeps=Math.ceil(dt*60)
    for(let i=0;i<substeps && s.phase==='playing';i++) stepGame(s,inputsById,dt/substeps)
    return
  }
  const m=MAPS[s.map], cfg=settings[s.difficulty]
  s.time=tick(s.time,dt)
  for(const p of s.players) advancePlayer(s,m,p,inputsById[p.id]||{},dt)
  for(let i=1;i<s.players.length;i++) for(let j=0;j<i;j++) bump(m,s.players[i],s.players[j],dt)
  s.players.forEach((p,i)=>{if(p.down) rescue(s,m,p,i,dt)})
  s.guards.forEach((g,i)=>patrol(s,m,g,i,dt,cfg))
  for(const p of s.players) {
    p.chased=s.guards.some(g=>g.target===p.id)
    if(p.chased) p.alert=1
    else if(p.frozen || !p.seen || p.alert===1) p.alert=tick(p.alert,dt*(p.inZone && p.frozen?5:1.2))
  }
  finish(s)
}
