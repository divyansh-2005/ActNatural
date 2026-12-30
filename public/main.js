import { World } from './world.js'
import { Network } from './network.js'
import { MAPS } from './maps.js'
import { TYPES,createGame,stepGame } from './game.js'
import { icon,portrait } from './icons.js'
import { audioOn,sound } from './effects.js'
import { setupHud,updateHud,fmt,esc } from './hud.js'

const $=id=>document.getElementById(id)
const ui=$('ui'),overlay=$('overlay'),canvas=$('world'),tools=$('tools')
const mobile=()=>matchMedia('(pointer:coarse), (max-width:820px)').matches
const defaults={name:'',type:'chair',map:0,difficulty:'normal',quality:mobile()?'low':'high',audio:true,bests:{},sensitivity:45}
const phone=()=>matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<650
const rotateNeeded=()=>mode==='playing'&&prefs.landscape&&phone()&&innerHeight>innerWidth
const orientationPicker=()=>phone()?'<div class="seg orientation">'+btn('auto','Auto rotate',!prefs.landscape?'selected':'')+btn('wide','Landscape',prefs.landscape?'selected':'')+'</div>':''
let landscapeSession
function releaseLandscape(){
  const session=landscapeSession
  landscapeSession=null
  if(!session)return
  if(session.lockRequested)try{screen.orientation?.unlock?.()}catch{}
  // Keep fullscreen when the player chose it from the main menu.
  if(session.autoFullscreen && document.fullscreenElement)document.exitFullscreen().catch(()=>{})
}
async function landscape(retry=false){
  if(!phone()||!prefs.landscape)return
  const session=landscapeSession ??= {}
  if(!document.fullscreenElement && document.fullscreenEnabled){
    try{
      await document.documentElement.requestFullscreen({navigationUI:'hide'})
      if(session!==landscapeSession){
        if(!landscapeSession && document.fullscreenElement)await document.exitFullscreen()
        return
      }
      session.autoFullscreen=true
    }catch{}
  }
  if(session!==landscapeSession)return
  try{
    if(screen.orientation?.lock){
      session.lockRequested=true
      await screen.orientation.lock('landscape')
      return
    }
  }catch{}
  if(retry && rotateNeeded())notify('Turn off rotation lock, then turn your phone sideways.')
}
let prefs={...defaults}
prefs.landscape=false
let departureTimer
function updateMic(){
  const active=voice&&!net?.audio?.muted
  $('liveMic').textContent=!voice?'Join voice':active?'● Mic on':'Mic off'
  $('liveMic').setAttribute('aria-pressed',String(active))
  $('liveMic').title=!voice?'Join room voice chat':active?'Mute microphone':'Unmute microphone'
}
try{Object.assign(prefs,JSON.parse(localStorage.getItem('act-natural-v1')))}catch{}
if(!Number.isFinite(prefs.sensitivity))prefs.sensitivity=defaults.sensitivity
prefs.sensitivity=Math.max(15,Math.min(100,Math.round(prefs.sensitivity/5)*5))
const save=()=>{try{localStorage.setItem('act-natural-v1',JSON.stringify(prefs))}catch{}}
let world,state,id,net,room,mode='home',modal='',code='',noticeTimer,voice=false,newBest=false
const view={menu:true,yaw:0,pitch:.48}
const types=Object.keys(TYPES),levels=['easy','normal','hard']
const diffInfo={easy:'10 min  •  2 guards  •  5 lives',normal:'6 min  •  3 guards  •  3 lives',hard:'4 min  •  4 guards  •  2 lives'}
const key=(map,difficulty)=>map+'-'+difficulty
const btn=(a,t,c='btn',attr='')=>`<button data-act="${a}" class="${c}" ${attr}>${t}</button>`
const circle=(a,i,title,c='round')=>btn(a,icon(i),c,`title="${title}" aria-label="${title}"`)
const header=(title,a='back')=>`<div class="bar"><h2>${title}</h2>${circle(a,'close','Close','mini')}</div>`
const back=()=>btn('back',icon('back')+' Back','link')
function notify(t){
  clearTimeout(noticeTimer);$('notice').textContent=t
  noticeTimer=setTimeout(()=>$('notice').textContent='',2900)
}
function updateTools(){
  tools.innerHTML=mode==='home'?circle('audio',prefs.audio?'volume':'mute','Toggle sound')+circle('settings','settings','Settings')+circle('fullscreen','expand','Full screen'):''
}
function selectType(){
  const t=TYPES[prefs.type]
  return `<div class="pick"><div class="kicker">Choose your disguise</div>
    <div class="selection">${types.map(v=>btn('type-'+v,portrait(v),v===prefs.type?'selected':'',`title="${TYPES[v].name}" aria-label="${TYPES[v].name}"`)).join('')}</div>
    <div class="details"><h3>${t.name} <span class="gold">· ${t.ability}</span></h3><small>${t.description}</small></div></div>`
}
function locationPicker(){
  const best=prefs.bests[key(prefs.map,prefs.difficulty)]
  return `<div class="bar inset">${circle('prev','prev','Previous location','mini')}<div class="center">
  <small class="kicker">Location ${prefs.map+1} / 5</small><h3>${MAPS[prefs.map].name}</h3>
  ${best?'<small class="gold">Solo best · '+best+'</small>':''}</div>${circle('next','next','Next location','mini')}</div>
  <div class="pick"><div class="seg">${levels.map(l=>btn('level-'+l,l[0].toUpperCase()+l.slice(1),prefs.difficulty===l?'selected':'')).join('')}</div>
  <small class="center">${diffInfo[prefs.difficulty]}${mode==='host'?' + 1 per friend':''}</small></div>`
}
function show(next){
  const scroll=mode===next?ui.scrollTop:0
  mode=next
  ui.dataset.screen=mode
  updateTools()
  ui.className=mode==='home'?'':'scrim'
  $('shade').hidden=mode!=='home'
  $('hud').hidden=true
  $('roomActions').hidden=true
  let body=''
  if(mode==='home'){
    releaseLandscape()
    ui.innerHTML=`<section class="home"><h1 class="logo" aria-label="Act Natural!"><span class="act">ACT</span><span>NATURAL!</span></h1>
    <nav class="menu">${btn('solo',icon('play')+'Play solo'+icon('next'),'btn primary')}
    ${btn('friends',icon('group')+'Multiplayer'+icon('next'))}
    ${btn('how',icon('book')+'How to play','link')}</nav></section>`
    return
  }
  if(mode==='solo'||mode==='host'||mode==='join'){
    body=header({solo:'Solo escape',host:'Create room',join:'Join room'}[mode])
    if(mode!=='solo')body+='<input id="name" maxlength="16" autocomplete="off" placeholder="Your nickname" aria-label="Nickname" value="'+esc(prefs.name)+'">'
    body+=selectType()
    if(mode!=='join')body+=locationPicker()
    else body+='<input id="code" maxlength="5" autocomplete="off" placeholder="Room code" aria-label="Room code" value="'+esc(code)+'">'
    body+=orientationPicker()
    body+=`<div class="pair">${back()}${btn('confirm',icon('play')+({solo:'Start escape',host:'Create room',join:'Join room'}[mode]),'btn primary')}</div>`
  }else if(mode==='friends'){
    body=header('Multiplayer')+(location.protocol==='file:'?
      '<p>Open <b>Play Act Natural.cmd</b> from the game folder to host or join a room. Friends on your Wi-Fi can use the LAN address shown in the host window.</p>'+back():
      (location.protocol==='https:'?'<p class="muted">Share this page and the room code with up to five friends. Online rooms are temporary and can disconnect after five minutes. For longer sessions use the LAN edition.</p>':'<p class="muted">Play with 2–6 people on the same network. Everyone opens the host’s LAN address and enters the room code.</p>')+btn('host',icon('group')+'Create a room','btn primary')+btn('join',icon('play')+'Join with code')+back())
  }else if(mode==='lobby'){
    const host=room.id===room.hostId
    const address=room.lan||location.origin+'/'
    body=header('Escape crew','leave')+`<div class="inset center"><div class="kicker">Room code</div>
    ${btn('copy','<h2 class="gold">'+esc(room.code)+'</h2>'+icon('copy'),'link')}<br><small>${esc(address)}</small></div>
    <div class="bar"><h3>${MAPS[room.map].name}</h3><span class="kicker">${room.difficulty}</span></div>
    <div class="pick">${room.players.map(p=>`<div class="row">${portrait(p.type)} ${esc(p.name)} ${p.id===id?'(you)':''} ${p.voice?icon('mic'):''}<small style="margin-left:auto">${p.id===room.hostId?'Host':TYPES[p.type].name}</small></div>`).join('')}</div>
    <small class="center">${host?'Share the address and room code with friends.':'Waiting for the host to start…'}</small>
    <small class="center">Both players must join voice to talk. The room server relays live mic audio to joined players without saving it.</small>
    <div class="pair">${micButton()}${host?btn('start',room.players.length<2?'Need 2 players':'Start escape','btn primary',room.players.length<2?'disabled':''):btn('leave','Leave room')}</div>`
  }else if(mode==='result'){
    const won=state.phase==='won',ishost=net&&net.hostId===id
    body=`<div class="center"><div class="kicker">${MAPS[state.map].name} · ${state.difficulty}</div>
    <h2 class="${won?'gold':''}" style="margin:12px 0">${won?'You escaped!':state.time<=0?'Out of time!':'Busted!'}</h2>
    <p>${won?'The night shift never saw that coming.':'Break sight behind furniture, then freeze.'}</p></div>
    <div class="inset center"><div class="kicker">${newBest?'New personal best':'Final score'}</div><h2>${state.score}</h2></div>
    <div class="bar"><span>Cards　${state.cards.filter(c=>c.taken).length}/3</span><span>Lives lost　${state.captures}</span><span>Time　${fmt(state.duration-state.time)}</span></div>`
    body+=net?(ishost?btn('lobby',icon('group')+'Return to lobby','btn primary'):'<small class="center">Waiting for the host to return to the lobby…</small>'):
      (won?btn('advance','Next location '+icon('next'),'btn primary'):'')+btn('retry','Play again',won?'btn':'btn primary')
    if(net&&voice)body+=micButton()
    body+=btn('leave','Main menu','link')
  }
  ui.innerHTML='<section class="panel">'+body+'</section>'
  ui.scrollTop=scroll
}
function micButton(){return btn('mic',icon('mic')+(voice?'Leave voice':'Join voice'),voice?'btn aqua':'btn')}
function dialog(name){
  modal=name
  overlay.hidden=!name
  resetInput()
  if(!name){overlay.innerHTML='';return}
  let body=''
  if(name==='askLeave'){
    body='<h2>Leave this room?</h2><p>Your teammates can keep playing. You can rejoin when they return to the lobby.</p>'+btn('leave','Leave room','btn primary')+btn('dismiss','Keep playing')
  }else if(name==='how'){
    body=header('How to play','dismiss')+`<div class="instructions pick">
    <div class="row">${icon('card')}<p><b>Find 3 keycards.</b> Touch the gold diamonds on your map, then get everyone to the green exit at the top.</p></div>
    <div class="row">${icon('eye')}<p><b>Act natural.</b> Hold ${mobile()?'the freeze button':'Space'} before the alert bar fills. A matching floor spot stops you instantly. Already chased? Get behind cover, then freeze.</p></div>
    <div class="row">${icon('heart')}<p><b>Stick together.</b> Touch a caught friend within 8 seconds to save a team life.</p></div></div>
    ${mobile()?'<div class="inset touch-guide">Move with the left stick and swipe the scene to look around. Tap the compass to face north. Tap the lightning button to use your ability.</div>':`<div class="inset legend"><span><kbd>WASD</kbd> Move</span> <span><kbd>Drag</kbd> Look around</span><br>
    <span><kbd>Space</kbd> Freeze</span> <span><kbd>E</kbd> Ability</span> <span><kbd>Esc</kbd> Menu</span></div>
    <small>On touchscreens use the joystick, swipe to look, and hold the freeze button to hide.</small>`}`+btn('dismiss','Got it','btn primary')
  }else if(name==='settings'){
    body=header('Settings','dismiss')+`<div class="bar"><h3>Sound effects</h3>${btn('audio',icon(prefs.audio?'volume':'mute')+(prefs.audio?'On':'Off'))}</div>
    <div class="bar"><h3>Graphics</h3>${btn('quality',prefs.quality==='high'?'High':'Low')}</div>
    <small>Low reduces resolution and turns off shadows for smoother play.</small>
    <label class="bar" for="sensitivity"><h3>Look sensitivity</h3><span id="amount">${prefs.sensitivity}%</span></label>
    <input id="sensitivity" type="range" min="15" max="100" step="5" value="${prefs.sensitivity}">`+orientationPicker()+btn('dismiss','Done','btn primary')
  }else if(name==='pause'){
    body=header(net?'Room menu':'Paused','dismiss')+(net?'<small>The match continues. Stay hidden!</small>':'')+btn('dismiss',icon('play')+'Resume','btn primary')+
      '<div class="pair">'+btn('how','Controls')+btn('settings','Settings')+'</div>'+(net?micButton()+'<small>Join to send live mic audio through the server to other voice participants in your room.</small>':btn('retry','Restart round'))+btn('leave',net?'Leave room':'Main menu','link')
  }
  overlay.innerHTML='<section class="panel">'+body+'</section>'
  overlay.scrollTop=0
}
function dismiss(){
  if(modal==='pause'||modal==='askLeave')dialog('')
  else if(modal)dialog(state&&mode==='playing'?'pause':'')
  else if(mode==='playing')dialog('pause')
  else if(['solo','friends','host','join'].includes(mode)){
    net?.close();net=null
    releaseLandscape()
    show(mode==='host'||mode==='join'?'friends':'home')
  }
}
function leave(){
  $('departure').hidden=true
  net?.close();net=room=state=null;code='';voice=false;id=null
  dialog('');show('home')
}
function connect(){
  const name=prefs.name.trim()||TYPES[prefs.type].name
  net?.close()
  net=new Network({
    onLobby:r=>{room=r;id=r.id;state=null;dialog('');show('lobby')},
    onState:s=>{
      if(!state){state=s;begin()}
      else {state=s;if(mode==='result')show('result')}
      if(s.phase!=='playing'&&mode==='playing')finish()
    },
    onClose:reason=>{leave();notify(reason)},
    onError:notify,
    onLeft:name=>{
      clearTimeout(departureTimer)
      $('departure').textContent=name+' left the room'
      $('departure').hidden=false
      departureTimer=setTimeout(()=>$('departure').hidden=true,3500)
    },
    onVoice:enabled=>{voice=enabled;updateMic();if(mode==='lobby'||mode==='result')show(mode);if(modal==='pause')dialog('pause')
      if(enabled)notify('Mic on · Friends must join voice too')}
  })
  if(mode==='host')net.host({...prefs,name})
  else net.join({name,type:prefs.type,code:code.toUpperCase()})
}
function solo(){
  if(net){net.close();net=null}
  id='local'
  state=createGame({...prefs,players:[{id,name:'You',type:prefs.type}]})
  begin()
}
const me=()=>state.players.find(p=>p.id===id)
function begin(){
  dialog('')
  notify('')
  mode='playing';ui.className='';ui.innerHTML='';tools.innerHTML='';$('shade').hidden=true
  setupHud(state,me())
  updateMic()
  view.yaw=0;view.pitch=.48;acc=0;last=performance.now()
}
function finish(){
  newBest=false
  if(!net&&state.phase==='won'){
    const k=key(state.map,state.difficulty)
    if(state.score>(prefs.bests[k]||0)){prefs.bests[k]=state.score;newBest=true;save()}
  }
  sound(state.phase==='won'?'win':'lost')
  dialog('');notify('');show('result')
}
document.addEventListener('input',e=>{
  if(e.target.id==='sensitivity'){prefs.sensitivity=Number(e.target.value);$('amount').textContent=prefs.sensitivity+'%';save()}
  if(e.target.id==='name'){prefs.name=e.target.value;save()}
  if(e.target.id==='code')code=e.target.value.trim()
})
document.addEventListener('click',async e=>{
  const a=e.target.closest('button')?.dataset.act
  if(!a)return
  audioOn(prefs.audio);sound('click')
  if(a==='confirm'||a==='start'||a==='retry'||a==='rotate')landscape(a==='rotate')
  if(['friends','solo','host','join'].includes(a))show(a)
  if(['how','settings','pause','askLeave'].includes(a))dialog(a)
  if(a==='auto'||a==='wide'){
    prefs.landscape=a==='wide';save()
    if(!prefs.landscape)releaseLandscape()
    else if(mode==='playing')landscape()
    if(modal)dialog(modal)
    else if(mode!=='playing')show(mode)
  }
  if(['dismiss','back'].includes(a))dismiss()
  if(a==='leave')leave()
  if(a==='recenter')recenter()
  if(a==='confirm')mode==='solo'?solo():connect()
  if(a==='start')net.start()
  if(a==='lobby')net.lobby()
  if(a==='retry')solo()
  if(a==='advance'){state=null;prefs.map=(prefs.map+1)%MAPS.length;save();show('solo')}
  if(a==='toggleMic'&&net){
    if(voice){
      net.audio.setMuted(!net.audio.muted)
      updateMic()
    }else{
      $('liveMic').disabled=true
      await net.voice(true)
      $('liveMic').disabled=false
      updateMic()
    }
  }
  if(a==='mic'){
    const button=e.target.closest('button')
    if(!voice){button.textContent='Connecting…';button.disabled=true}
    await net?.voice(!voice)
    button.disabled=false
    if(button.isConnected)button.innerHTML=icon('mic')+(voice?'Leave voice':'Join voice')
  }
  if(a==='copy'){
    try{await navigator.clipboard.writeText(room.code);notify('Room code copied')}
    catch{notify('Room code  '+room.code)}
  }
  if(a==='fullscreen'){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{notify('Use your browser’s full-screen control.')}
  }
  if(a==='quality'||a==='audio'){
    if(a==='quality')prefs.quality=prefs.quality==='high'?'low':'high'
    else {prefs.audio=!prefs.audio;audioOn(prefs.audio)}
    save();updateTools();if(modal)dialog(modal)
  }
  if(a.startsWith('type-')||a.startsWith('level-')||a==='next'||a==='prev'){
    if(a.startsWith('type-'))prefs.type=a.slice(5)
    else if(a.startsWith('level-'))prefs.difficulty=a.slice(6)
    else prefs.map=(prefs.map+(a==='next'?1:MAPS.length-1))%MAPS.length
    save();show(mode)
  }
})

const keys=new Set(),gestures=new Map()
let stickX=0,stickZ=0,trigger=false
function recenter(){view.yaw=0;view.pitch=.48}
function resetInput(){
  for(const [pointerId,g] of gestures){
    if(g.element.hasPointerCapture(pointerId))g.element.releasePointerCapture(pointerId)
  }
  keys.clear();gestures.clear();stickX=stickZ=0;trigger=false
  if($('stick'))$('stick').firstChild.style.transform=''
}
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!e.repeat){dismiss();return}
  if(e.target.tagName==='INPUT'){
    if(e.code==='Enter')document.querySelector('[data-act=confirm]')?.click()
    return
  }
  if(mode!=='playing'||modal)return
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
  if(e.code==='KeyR')recenter()
  if(e.code==='KeyE'&&!e.repeat)trigger=true
  keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function suspend(){
  resetInput()
  if(mode!=='playing')return
  if(net)net.input({x:0,z:0,freeze:true,ability:false})
  else if(!modal)dialog('pause')
}
window.addEventListener('blur',suspend)
window.addEventListener('pagehide',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
window.addEventListener('orientationchange',resetInput)
document.addEventListener('contextmenu',e=>{if(mode==='playing'&&!modal)e.preventDefault()})
function moveGesture(e){
  const g=gestures.get(e.pointerId)
  if(!g)return
  if(g.id==='world'){
    const factor=e.pointerType==='touch'?prefs.sensitivity/100:prefs.sensitivity/45
    view.yaw-=(e.clientX-g.x)*(e.pointerType==='touch'?.009:.006)*factor
    view.pitch=Math.min(1.19,Math.max(.115,view.pitch+(e.clientY-g.y)*.005*factor))
    g.x=e.clientX;g.y=e.clientY
  }else if(g.id==='stick'){
    const dx=e.clientX-g.x,dz=e.clientY-g.y,d=Math.hypot(dx,dz)
    const amount=Math.min(1,Math.max(0,(d/g.radius-.2)/1.08))**1.5
    stickX=amount*dx/(d||1);stickZ=amount*dz/(d||1)
    const travel=Math.min(1,g.radius/(d||1))
    $('stick').firstChild.style.transform='translate('+dx*travel+'px,'+dz*travel+'px)'
  }
}
document.addEventListener('pointerdown',e=>{
  if(mode!=='playing'||modal)return
  // A multi-finger gesture can suppress the compatibility click on touch devices.
  if(e.target.closest('#recenter') && e.button===0){
    recenter()
    return
  }
  const el=e.target.closest('#stick,#freeze,#power,#world')
  if(!el || e.button!==0 || [...gestures.values()].some(g=>g.id===el.id))return
  e.preventDefault()
  el.setPointerCapture(e.pointerId)
  const r=el.getBoundingClientRect(),joy=el.id==='stick'
  gestures.set(e.pointerId,{id:el.id,element:el,radius:r.width*.28,x:joy?r.left+r.width/2:e.clientX,y:joy?r.top+r.height/2:e.clientY})
  if(el.id==='power')trigger=true
  moveGesture(e)
})
window.addEventListener('pointermove',moveGesture)
for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,e=>{
  const g=gestures.get(e.pointerId)
  if(!g)return
  if(g.id==='power'&&name!=='pointerup')trigger=false
  if(gestures.get(e.pointerId)?.id==='stick'){
    stickX=stickZ=0;$('stick').firstChild.style.transform=''
  }
  gestures.delete(e.pointerId)
})
function input(dt){
  if(modal||document.hidden||rotateNeeded())return {x:0,z:0,freeze:true,ability:false}
  const k=(...names)=>+names.some(n=>keys.has(n))
  view.yaw+=(k('KeyQ')-k('KeyF'))*dt*2.7
  const x=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+stickX,z=k('KeyS','ArrowDown')-k('KeyW','ArrowUp')+stickZ
  const a=Math.sin(view.yaw),b=Math.cos(view.yaw),m=Math.max(1,Math.hypot(x,z))
  return {x:(x*b+z*a)/m,z:(z*b-x*a)/m,freeze:keys.has('Space')||[...gestures.values()].some(g=>g.id==='freeze'),ability:trigger||keys.has('KeyE')}
}
let last=performance.now(),acc=0
function frame(now){
  const dt=Math.max(0,Math.min(.2,(now-last)/1000));last=now
  const rotate=rotateNeeded()
  if($('rotate').hidden===rotate){resetInput();$('rotate').hidden=!rotate}
  $('roomActions').hidden=!(net&&mode==='playing'&&!modal&&!rotate)
  if(mode==='playing'){
    const command=input(dt)
    if(net){net.input(command);trigger=false}
    else if(!modal&&!rotate){
      acc+=dt
      while(acc>=1/60){
        stepGame(state,{[id]:command},1/60)
        trigger=false;acc-=1/60
      }
    }
    if(state.phase!=='playing')finish()
    else updateHud(state,me(),view,notify)
  }
  view.menu=!state
  view.type=mode==='home'?'chair':prefs.type
  view.quality=prefs.quality
  world.render(state,id,dt,view)
  requestAnimationFrame(frame)
}
try{
  world=new World(canvas)
  show('home')
  frame(performance.now())
}catch(e){
  ui.innerHTML='<section class="panel"><h2>3D is unavailable</h2><p>Enable hardware acceleration in Chrome or Edge and reopen the game.</p></section>'
  console.error(e)
}
