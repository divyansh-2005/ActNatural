import { icon } from './icons.js'
import { TYPES,rayDistance } from './game.js'
import { MAPS } from './maps.js'
import { sound } from './effects.js'
export const fmt=t=>Math.floor(Math.ceil(t)/60)+':'+String(Math.ceil(t)%60).padStart(2,'0')
export const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const $=id=>document.getElementById(id)
const hud=$('hud')
let last,walk=0
export function setupHud(s,p){
  last={}
  hud.hidden=false
  hud.innerHTML=`
    <div class="mission glass"><div class="kicker">${MAPS[s.map].name}</div>
    <h3 id="objective"></h3><div class="hearts" id="hearts"></div></div>
    <div class="row timer glass">${icon('clock')} <span id="time"></span></div>
    <canvas class="glass radar" width="480" height="420" id="radar" aria-label="Map"></canvas>
    <button id="pause" data-act="pause" class="round" title="Pause (Esc)" aria-label="Pause menu">${icon('pause')}</button>
    <button id="recenter" data-act="recenter" class="round" title="Recenter camera" aria-label="Recenter camera">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.7" fill="none" stroke="#90abc9" stroke-width="1.4"/><path fill="#63f5d6" d="M12 2 7 12h10Z"/><path fill="white" d="M12 22 7 12h10Z"/></svg>
    </button>
    <div id="crew" class="glass crew" hidden></div>
    <div id="status" class="status glass" hidden><span id="phrase"></span><div class="track"><div id="meter"></div></div></div>
    <div id="stick" role="group" aria-label="Movement joystick"><div></div></div>
    <div class="actions"><button id="freeze" class="glass"><kbd>Space</kbd> Hold to freeze</button>
    <button id="power" class="glass gold"><kbd>E</kbd>${icon('bolt')}<span id="ability">${TYPES[p.type].ability}</span></button></div>
    <div class="glass hint"><kbd>W A S D</kbd> Move　 <kbd>Drag</kbd> Look　 <kbd>R</kbd> Recenter</div>`
}
function radar(s,me,yaw,open){
  const c=$('radar'),ctx=c.getContext('2d'),m=MAPS[s.map]
  ctx.resetTransform()
  ctx.clearRect(0,0,c.width,c.height)
  let k=Math.min(452/m.width,392/m.depth)
  ctx.translate(240,210);ctx.scale(k,k)
  ctx.fillStyle='#192e4a';ctx.fillRect(-m.width/2,-m.depth/2,m.width,m.depth)
  ctx.fillStyle='#536885'
  for(const o of m.obstacles)ctx.fillRect(o.x-o.w/2,o.z-o.d/2,o.w,o.d)
  for(const g of s.guards){
    if(!g.stun){
      ctx.beginPath();ctx.moveTo(g.x,g.z)
      for(let i=0;i<=18;i++){
        const a=g.yaw+g.fov*(i/18-.5),d=rayDistance(s.map,g.x,g.z,a,g.range)
        ctx.lineTo(g.x-Math.sin(a)*d,g.z-Math.cos(a)*d)
      }
      ctx.fillStyle=g.target?'#fc445188':'#ff96704d';ctx.fill()
    }
    ctx.fillStyle=g.stun?'#aab2ff':'#ff6064'
    ctx.beginPath();ctx.arc(g.x,g.z,.84,0,Math.PI*2);ctx.fill()
  }
  ctx.fillStyle=open?'#62ffd3':'#95b9c9';ctx.fillRect(m.exit.x-2,m.exit.z-1,4,1.3)
  for(const q of s.cards)if(!q.taken){
    ctx.save();ctx.translate(q.x,q.z);ctx.rotate(.785)
    ctx.fillStyle='#ffde48';ctx.fillRect(-.98,-.98,1.96,1.96);ctx.restore()
  }
  for(const q of s.players)if(!q.escaped){
    ctx.save();ctx.translate(q.x,q.z)
    if(q.down){
      ctx.fillStyle='#ff8383';ctx.fillRect(-1.5,-.5,3,1);ctx.fillRect(-.5,-1.5,1,3)
    }else if(q.id===me.id){
      ctx.rotate(-yaw);ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(1.45,1.35);ctx.lineTo(0,.8);ctx.lineTo(-1.45,1.35);ctx.closePath()
      ctx.strokeStyle='#082341';ctx.lineWidth=.6;ctx.stroke();ctx.fillStyle='white';ctx.fill()
    }else {ctx.beginPath();ctx.arc(0,0,.94,0,Math.PI*2);ctx.fillStyle='#55ffe2';ctx.fill()}
    ctx.restore()
  }
}
export function updateHud(s,p,view,notify){
  if(last.yaw!==view.yaw)$('recenter').firstElementChild.style.transform='rotate('+view.yaw+'rad)'
  const count=s.cards.filter(c=>c.taken).length,open=count===s.cards.length
  if(last.count!==count){
    $('objective').innerHTML=open?'<span class="aqua">'+icon('exit')+' Get to the exit!</span>':'<span class="gold">'+icon('card')+'</span> Keycards　'+count+' / '+s.cards.length
    if(count){sound(open?'open':'pickup');notify(open?'Exit unlocked! Head to the green door.':'Keycard collected  +300')}
  }
  if(s.strikes!==last.strikes)$('hearts').innerHTML=icon('heart').repeat(s.strikes)
  if(Math.ceil(s.time)!==last.time){
    $('time').textContent=fmt(s.time)
    $('time').parentNode.classList.toggle('red',s.time<=30)
    if(s.time<=10)sound('tick')
  }
  const ability=TYPES[p.type].ability
  $('ability').textContent=p.active?ability+'!':p.cooldown?Math.ceil(p.cooldown)+'s':ability
  $('power').classList.toggle('active',!!p.active)
  $('power').style.opacity=p.cooldown&&!p.active?.65:1
  $('freeze').classList.toggle('active',p.frozen)
  let message='',style=''
  if(p.escaped)message='You escaped! Watching your team'
  else if(p.down)message=(p.awaitRescue?'Waiting for rescue':'Caught! Returning in')+' · '+Math.ceil(p.down)+'s'
  else if(p.chased)message='Run! Get behind cover'
  else if(p.frozen)message=p.seen?'Blending in… Stay still!':'Disguised'
  else if(p.seen)message='Freeze now!'
  else if(p.shield)message='Safe for '+Math.ceil(p.shield)+'s'
  else if(p.inZone)message='Matching spot · Instant freeze'
  else if(p.boost)message='Team speed boost!'
  if(p.chased||p.seen&&!p.frozen||p.down)style='danger'
  else if(message)style='safe'
  $('status').hidden=!message
  $('status').className='status glass '+style
  $('phrase').textContent=message
  $('meter').parentNode.hidden=!p.alert
  $('meter').style.width=p.alert*100+'%'
  const crew=s.players.filter(q=>q.id!==p.id).map(q=>esc(q.name)+(q.escaped?' ✓':q.down?' • Rescue '+Math.ceil(q.down)+'s':q.chased?' • Chased!':'')).join('<br>')
  if(last.crew!==crew){$('crew').hidden=!crew;$('crew').innerHTML=crew}
  if(!last.down&&p.down)sound('down')
  if(!last.chased&&p.chased)sound('chase')
  else if(!last.seen&&p.seen&&!p.frozen)sound('alert')
  if(!last.frozen&&p.frozen)sound('freeze')
  if(!last.active&&p.active)sound('ability')
  if(p.speed>1&&performance.now()>walk&&!p.down){sound('roll');walk=performance.now()+1e3/Math.min(7,p.speed)}
  last={count,crew,strikes:s.strikes,time:Math.ceil(s.time),down:p.down,chased:p.chased,seen:p.seen,active:p.active,frozen:p.frozen,yaw:view.yaw}
  radar(s,p,view.yaw,open)
}
