import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, stepGame, removePlayer, rayDistance, TYPES } from '../public/game.js'
import { MAPS } from '../public/maps.js'

const roster=Object.keys(TYPES).map((type,i)=>({id:'p'+i, name:type, type}))
const run=(s,seconds,inputs={})=>{
  for(let n=0;n<Math.round(seconds*60);n++) stepGame(s,inputs,1/60)
}
const still={p1:{freeze:true}}
const close=(p,q,epsilon=0.1)=>Math.hypot(p.x-q.x,p.z-q.z)<epsilon
function guardEncounter(type='chair') {
  const s=createGame({players:[{id:'p1',name:'Uma',type}]})
  const p=s.players[0]
  const g=s.guards[0]
  s.guards=[g]
  Object.assign(g,{x:0,z:10,yaw:Math.PI})
  return {s,p,g}
}

test('clock, capture limit, score and finished states',()=>{
  const s=createGame()
  s.time=.05
  run(s,1,still)
  assert.equal(s.phase,'lost')
  assert.equal(s.time,0)
  const {s:a,p,g}=guardEncounter()
  a.strikes=1
  Object.assign(g,{x:p.x,z:p.z-1,target:p.id})
  stepGame(a)
  assert.equal(a.phase,'lost')
  assert.equal(a.captures,1)
  assert.equal(a.strikes,0)
  const copy=structuredClone(a)
  run(a,3)
  assert.deepEqual(a,copy)
})

test('movement is normalized, collision blocks walls, disguise stops momentum',()=>{
  const s=createGame()
  s.guards=[]
  const p=s.players[0]
  run(s,.6,{p1:{x:1,z:-1}})
  assert.ok(p.speed<=4.51)
  run(s,.5,still)
  assert.equal(p.frozen,true)
  assert.equal(p.speed,0)
  Object.assign(p,{x:0,z:16})
  run(s,4,{p1:{z:-1}})
  assert.ok(p.z>=6.3 && p.z<6.45)
  run(s,5,{p1:{z:1}})
  assert.ok(p.z<19 && p.z>=18.3)
  const {x,z}=MAPS[0].zones[0]
  Object.assign(p,{x,z,vx:4})
  stepGame(s,still)
  assert.ok(p.inZone && p.frozen)
})

test('soft collisions separate teammates without trapping them at a doorway',()=>{
  const s=createGame({players:roster.slice(0,2)})
  const [a,b]=s.players
  const x=b.x,z=b.z
  a.x=-1
  run(s,.6)
  assert.ok(Math.abs(a.x-b.x)>1.4)
  Object.assign(b,{x,z})
  a.x=1
  run(s,3,{p0:{x:-1},p1:{freeze:true}})
  assert.ok(a.x<b.x-1.45)
  assert.ok(b.x===x && b.z===z)
})

test('low frame rate cannot carry a turbo chair through a bench',()=>{
  const s=createGame()
  stepGame(s,{p1:{ability:true,z:-1}},2)
  assert.ok(s.players[0].z>=6.3 && s.players[0].z<6.45)
})

test('sight cone, occlusion, alert escalation and breaking a chase',()=>{
  const {s,p,g}=guardEncounter()
  assert.equal(rayDistance(0,0,10,0,20),4.3)
  run(s,.1,still)
  assert.ok(p.seen && p.frozen && !p.alert)
  Object.assign(g,{x:0,z:2,yaw:Math.PI})
  Object.assign(p,{z:8})
  run(s,.1)
  assert.ok(!p.seen && !p.alert)
  Object.assign(g,{x:0,z:10,yaw:Math.PI})
  Object.assign(p,{z:16,alert:.99})
  stepGame(s)
  assert.ok(p.chased)
  assert.equal(g.target,p.id)
  Object.assign(g,{x:0,z:2,yaw:Math.PI})
  Object.assign(p,{z:8})
  run(s,1.3,still)
  assert.ok(!p.chased && !p.alert)
})

test('ability input is edge-triggered and all six abilities affect play',()=>{
  for(const type of Object.keys(TYPES)) {
    const {s,p,g}=guardEncounter(type)
    if(type==='sofa') g.z=15
    stepGame(s,{p1:{ability:true,z:-1}})
    assert.ok(p.cooldown>0 && p.active>0)
    switch(type) {
      case 'sofa': case 'lamp': case 'mirror': assert.ok(g.stun>0);break
      case 'bin': assert.ok(!p.seen); break
      case 'chair': run(s,.5,{p1:{z:-1,ability:true}});assert.ok(p.speed>8);break
      case 'cart': assert.ok(p.boost>0);break
    }
    s.guards=[]
    run(s,20,{p1:{ability:true}})
    assert.equal(p.cooldown,0)
    stepGame(s,{})
    stepGame(s,{p1:{ability:true}})
    assert.ok(p.cooldown>0)
  }
})

test('capture, teammate rescue, missed rescue, respawn and last player leaving',()=>{
  const s=createGame({players:roster.slice(0,2)})
  const [p,q]=s.players, g=s.guards[0]
  q.x=5
  Object.assign(g,{x:p.x,z:p.z-1,target:p.id})
  stepGame(s)
  assert.ok(p.down && p.awaitRescue)
  q.x=1
  stepGame(s)
  assert.ok(!p.down && p.shield>0)
  assert.equal(s.captures,0)
  q.x=6
  p.shield=g.stun=0
  Object.assign(g,{x:p.x,z:p.z-1,target:p.id})
  stepGame(s)
  s.guards=[]
  run(s,8.1)
  assert.equal(s.captures,1)
  assert.ok(p.shield>0 && close(p,MAPS[0].spawn))
  Object.assign(p,MAPS[0].exit)
  stepGame(s)
  assert.ok(!p.escaped)
  for(const c of s.cards) {Object.assign(p,c); stepGame(s)}
  Object.assign(p,MAPS[0].exit)
  stepGame(s)
  assert.ok(p.escaped && s.phase==='playing')
  removePlayer(s,q.id)
  assert.equal(s.phase,'won')
  assert.equal(s.score,1300+Math.ceil(s.time))
})

// Plan a route independently on a one-metre grid. The bot must actually walk
// the route with ordinary controls, including cards, escape and guard evasion.
function route(map,start,goal) {
  const blocked=(x,z)=>Math.abs(x)>map.width/2-1 || Math.abs(z)>map.depth/2-1 ||
    map.obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.77 && Math.abs(z-o.z)<o.d/2+.77)
  const queue=[{x:Math.round(start.x),z:Math.round(start.z)}]
  const visited=new Set()
  for(const at of queue){
    if(close(at,goal)) {
      const path=[]
      for(let point=at;point.prev;point=point.prev) path.push(point)
      return path.reverse()
    }
    for (const [dx,dz] of [[-1,0],[1,0],[0,1],[0,-1]]) {
      const x=at.x+dx,z=at.z+dz,k=x+','+z
      if(visited.has(k)||blocked(x,z)) continue
      visited.add(k)
      queue.push({x,z,prev:at})
    }
  }
  assert.fail('No route to '+JSON.stringify(goal))
}

for(const [map,m] of MAPS.entries()) {
  test(m.name+' supports a full round with normal guards',()=>{
    const s=createGame({map,players:[{id:'p1',type:'bin',name:'Rita'}]})
    const p=s.players[0]
    let pause=0
    for(const goal of [...s.cards,m.exit]) {
      const path=route(m,p,goal)
      for(const q of path) {
        for(let n=0;n<900 && !close(p,q,.22) && s.phase==='playing';n++) {
          if(p.alert>.35 && !p.chased && pause===0) pause=55
          stepGame(s,{p1:{x:(q.x-p.x)*3,z:(q.z-p.z)*3,
            freeze:pause>0 && !p.chased,ability:p.chased && !p.cooldown}})
          if(pause) pause--
          assert.ok(!p.down,'Bot caught on '+m.name+' at '+p.x+','+p.z)
        }
        if(s.phase==='won') break
        assert.ok(close(p,q,.22),'Bot blocked on '+m.name+' at '+p.x+','+p.z)
      }
    }
    assert.equal(s.phase,'won')
    assert.equal(s.score,1400+Math.ceil(s.time))
  })
  test(m.name+' has four navigable hard patrols and safe spawns',()=>{
    const s=createGame({map,difficulty:'hard',players:roster})
    for(const p of [...s.players,...m.patrols.flat(),...m.cards,...m.zones])
      for(const o of m.obstacles)
        assert.ok(Math.abs(p.x-o.x)>=o.w/2+.61 || Math.abs(p.z-o.z)>=o.d/2+.61)
    const counts=s.guards.map(()=>0)
    const prev=s.guards.map(g=>g.next)
    const inputs=Object.fromEntries(roster.map(p=>[p.id,{freeze:true}]))
    for(let n=0;n<90*30;n++){
      stepGame(s,inputs,1/30)
      s.guards.forEach((g,i)=>{
        if(prev[i]!==g.next) {counts[i]++;prev[i]=g.next}
      })
    }
    counts.forEach((n,i)=>assert.ok(n>=m.patrols[i].length,'Guard '+i+' stalled'))
    assert.equal(s.captures,0)
  })
}
