import * as T from 'three';
import { Studio } from './art/studio.js';
import { actor } from './art/actors.js';
import { room, textMap } from './art/level.js';
import { MAPS } from './maps.js';
import { rayDistance } from './game.js';

// Move character meshes toward authoritative positions without mutating
// the simulation. Snap to large discontinuities (respawn, spectator switch).
function place(a,p,dt) {
  const pos=a.root.position,dx=p.x-pos.x,dz=p.z-pos.z;
  const blend=!a.placed||dx*dx+dz*dz>2.25?1:1-Math.exp(-28*dt);
  pos.x+=dx*blend;pos.z+=dz*blend;
  const turn=p.yaw+Math.PI-a.root.rotation.y;
  a.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(a.placed?1-Math.exp(-19*dt):1);
  a.placed=true;
}
function sight(scene,samples) {
  const geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(3*(samples+2)),3);
  const index=[];
  for(let i=1;i<=samples;i++)index.push(0,i,i+1);
  geo.setAttribute('position',pos);geo.setIndex(index);
  const fan=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.43,depthWrite:false}));
  fan.frustumCulled=false;
  scene.add(fan);
  const border=new T.Line(geo.clone().setIndex([0,...Array.from({length:samples+1},(_,i)=>i+1),0]).setAttribute('position',pos),
    new T.LineBasicMaterial({transparent:true,opacity:.86,depthWrite:false}));
  border.frustumCulled=false;scene.add(border);
  return (g,map)=>{
    border.visible=fan.visible=!g.stun;
    if(g.stun)return;
    const c=g.target?'#ff3e43':'#ffb537';
    fan.material.color.set(c);border.material.color.set(c);
    pos.setXYZ(0,g.x,.04,g.z);
    for(let i=0;i<=samples;i++){
      const a=g.yaw+g.fov*(i/samples-.5),r=rayDistance(map,g.x,g.z,a,g.range);
      pos.setXYZ(i+1,g.x-r*Math.sin(a),.04,g.z-r*Math.cos(a));
    }
    pos.needsUpdate=true;
  };
}

function label(s,parent,text,color,width=1.85) {
  const m=new T.SpriteMaterial({map:textMap(s,text,color),depthWrite:false});
  const sprite=new T.Sprite(m);
  sprite.scale.set(width,width*.25,1);
  parent.add(sprite);return sprite;
}
function pickup(s,scene) {
  const root=s.group(scene),card=s.group(root);
  s.box(card,'!#ffc145',0,0,0,.996,.637,.122,.057);
  s.box(card,'#713c22',0,.131,0,.988,.104,.129);
  s.box(card,'!#ffffed',-.228,-.085,0,.251,.161,.135,.034);
  for(let i=0;i<3;i++)s.box(card,'#c77022',.075+.115*i,-.102,0,.056,.117,.148);
  s.ring(root,'!#ffd455',0,.051,0,.79,.032).rotation.x=Math.PI/2;
  s.batch(card,false);s.batch(root,false);
  const shine=s.plane(root,s.blobMap,0,1.3,0,3.8,3.8,'#ffb336',.65);
  shine.material.blending=T.AdditiveBlending;
  return {root,card,shine};
}

export class World {
  constructor(canvas) {
    this.canvas=canvas;
    this.touch=window.matchMedia('(pointer: coarse)').matches;
    this.renderer=new T.WebGLRenderer({canvas,antialias:!this.touch,alpha:false,powerPreference:'high-performance'});
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.camera=new T.PerspectiveCamera(54,1,.055,100);
    this.clock=0;
    this.studio=new Studio(this.touch);
    this.focus=new T.Vector3();
    this.ray=new T.Ray();this.box=new T.Box3();this.hit=new T.Vector3();
  }
  clear() {
    if(!this.scene)return;
    for(const entry of this.cover||[])for(const part of entry.parts||[]){
      part.mesh.material=part.original;
      part.faded.dispose();
    }
    this.light.shadow.dispose();
    this.studio.recycle(this.scene);
    this.heroes=null;
    this.guards=this.players=this.cards=this.motes=null;
  }
  castMenu(type) {
    // Keep the showroom, textures and unchanged characters on the GPU as
    // the player browses the roster.
    const members=[type,type==='sofa'?'chair':'sofa',type==='lamp'?'mirror':'lamp'];
    const previous=this.heroes||[];
    for(const g of previous)if(!members.includes(g.type))this.studio.recycle(g.root);
    this.heroes=members.map(name=>previous.find(g=>g.type===name)||actor(this.studio,this.scene,name,true));
    const [hero,sofa,lamp]=this.heroes;
    hero.root.position.set(.03,.065,.63);
    sofa.root.position.set(-1.441,.067,-.603);
    lamp.root.position.set(1.48,.067,-.462);
    sofa.root.rotation.y=.424;lamp.root.rotation.y=-.379;
    hero.root.rotation.y=-.212;
  }
  build(menu,state,view) {
    this.clear();
    const scene=this.scene=new T.Scene(),s=this.studio;
    const index=menu?0:state.map,map=MAPS[index];
    const sky=['#263960','#392443','#345174','#39758a','#252034'][index];
    scene.background=new T.Color(sky);
    scene.fog=new T.Fog(sky,menu?4.8:12,menu?16:46);
    scene.add(new T.HemisphereLight(menu?0xffefe3:0xf9f8ff,0xa0b2f6,menu?1.54:1.75));
    const key=this.light=new T.DirectionalLight(0xffdfb5,menu?2.16:1.45);
    key.position.set(-5,9,4);
    key.castShadow=true;
    const bounds=menu?6:23;
    Object.assign(key.shadow.camera,{left:-bounds,right:bounds,top:bounds,bottom:-bounds,near:.1,far:88});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.setScalar(this.touch?768:1536);
    key.shadow.bias=-.00031;key.shadow.normalBias=.026;
    scene.add(key,key.target);
    const fill=new T.DirectionalLight(0x9de8ff,menu?2.17:1);
    fill.position.set(6,5,-4);scene.add(fill);
    const {cover,exit}=room(s,scene,map,index,menu);
    this.cover=cover;this.exit=exit;
    if(menu) {
      this.castMenu(view.type||'chair');
      const warm=new T.PointLight(0xff9f4f,22,6);
      warm.position.set(-2.342,2.733,-1.082);scene.add(warm);
      const rim=new T.PointLight(0x80eaff,25,7);
      rim.position.set(1.215,2.563,-2.16);scene.add(rim);
      const beam=new T.PointLight(0xffaa43,4,3);
      beam.position.set(1.725,1.198,.287);scene.add(beam);
      const dots=new Float32Array(360);
      for(let j=0;j<dots.length;j+=3){dots[j]=8*Math.sin(j*23);dots[j+1]=2.661+2.67*Math.cos(j);dots[j+2]=Math.sin(j*2.9)*3-2.6;}
      this.motes=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dots,3)),
        new T.PointsMaterial({color:0xffe6ac,size:.041,transparent:true,opacity:.72,depthWrite:false}));
      scene.add(this.motes);
    } else {
      this.players=new Map();
      this.guards=state.guards.map(()=>{
        const g=actor(s,scene,'guard');
        const icon=label(s,g.root,'!','#ff6737',1.45);icon.position.y=2.987;
        const stun=label(s,g.root,'Z z z','#85f6ff',1.46);stun.position.y=2.987;
        return {...g,icon,stun,sight:sight(scene,this.touch?48:72)};
      });
      this.cards=state.cards.map(()=>pickup(s,scene));
      this.door=label(s,exit,'LOCKED','#ffc548',2.57);this.door.position.set(0,2.186,.43);
      this.newLevel=true;
    }
  }
  menu(t,w,h) {
    const cam=this.camera,aspect=w/h;
    // Keep the camera inside the showroom (front wall at z=8). Widen the
    // lens on narrow landscapes so the characters fit beside the controls.
    const portrait=aspect<=1;
    const dist=5.98;
    const compact=1-T.MathUtils.smoothstep(aspect,1.15,1.78);
    const halfHeight=portrait?Math.max(.79,.41/aspect):Math.max(Math.tan(Math.PI/10),(.575+.08*compact)/aspect);
    cam.fov=T.MathUtils.radToDeg(2*Math.atan(halfHeight));
    const offset=portrait?0:.175+.037*compact;
    cam.setViewOffset(w,h,-w*offset,portrait?h*.07:0,w,h);
    cam.position.set(.24*Math.sin(t*.395),2.245+.048*Math.sin(t*.552),dist);
    cam.lookAt(portrait?-.121:-.044,1.241,0);
    this.heroes.forEach((g,i)=>g.pose(t+i*1.117,i===0?.73:.45,false,false));
    this.heroes[0].root.rotation.y=-.205+.137*Math.sin(t*.785);
    this.motes.rotation.y=t*.045;
    this.motes.position.y=Math.sin(t*.52)*.139;
  }
  play(state,id,t,dt,view) {
    const cam=this.camera,s=this.studio,scene=this.scene;
    const narrow=T.MathUtils.clamp((1-cam.aspect)*1.85,0,1);
    cam.fov=56+20*narrow;cam.clearViewOffset();
    const follow=state.players.find(p=>p.id===id&&!p.escaped)||state.players.find(p=>!p.escaped)||state.players[0];
    if(!follow)return;
    const yaw=view.yaw||0,pitch=T.MathUtils.clamp((view.pitch??.45)+.17*narrow,.115,1.19);
    const aim=new T.Vector3(follow.x,1.181,follow.z);
    if(this.newLevel||aim.distanceTo(this.focus)>5)this.focus.copy(aim);
    this.newLevel=false;
    this.focus.lerp(aim,1-Math.exp(-19*dt));
    const r=6.37+1.65*narrow,dx=Math.sin(yaw),dz=Math.cos(yaw);
    cam.position.set(dx*r*Math.cos(pitch),r*Math.sin(pitch),dz*r*Math.cos(pitch)).add(this.focus);
    cam.lookAt(this.focus.x-dx*1.32,this.focus.y,this.focus.z-dz*1.32);
    this.light.position.copy(this.focus).add(new T.Vector3(-12,26,8));
    this.light.target.position.copy(this.focus);
    // Keep each obstacle at full height. Only fade meshes between the camera
    // and the player, with separate materials so other props stay opaque.
    this.ray.origin.copy(cam.position);
    this.ray.direction.copy(aim).sub(cam.position).normalize();
    const length=aim.distanceTo(cam.position);
    for(const entry of this.cover) {
      const {obj,o,side,depth}=entry;
      if(!o){
        obj.visible=[-cam.position.z,-cam.position.x,cam.position.z,cam.position.x][side]<depth-.48;
        if(!side)this.exit.visible=obj.visible;
        continue;
      }
      this.box.min.set(o.x-o.w/2-.23,0,o.z-o.d/2-.23);
      this.box.max.set(o.x+o.w/2+.23,o.h+.695,o.z+o.d/2+.23);
      const cut=this.ray.intersectBox(this.box,this.hit) && this.hit.distanceTo(cam.position)<length-.35;
      if(cut&&!entry.parts){
        entry.parts=[];
        obj.traverse(mesh=>{
          if(!mesh.isMesh)return;
          const original=mesh.material,faded=original.clone();
          faded.transparent=true;faded.depthWrite=false;faded.opacity=.2;
          entry.parts.push({mesh,original,faded});
        });
      }
      if(entry.parts)for(const part of entry.parts)part.mesh.material=cut?part.faded:part.original;
    }
    for(const p of state.players){
      let a=this.players.get(p.id);
      if(!a||a.type!==p.type) {
        if(a)s.recycle(a.root);
        a=actor(s,scene,p.type);
        a.name=label(s,a.root,p.name,'#ffffff',2.13);
        a.name.position.y=a.tall+.489;
        this.players.set(p.id,a);
        a.root.rotation.y=p.yaw+Math.PI;
      }
      a.name.visible=p.id!==follow.id;
      a.root.visible=!p.escaped;
      place(a,p,dt);
      a.pose(t,p.speed,p.frozen||p.type==='bin'&&p.active,p.active||p.shield||p.boost||p.frozen,p.down);
    }
    for(const [key,a] of this.players)if(!state.players.some(p=>p.id===key)){
      s.recycle(a.root);this.players.delete(key);
    }
    state.guards.forEach((g,i)=>{
      const a=this.guards[i];
      a.pose(t+i,g.speed,false,false,g.stun);
      place(a,g,dt);
      a.icon.visible=!!g.target&&!g.stun;a.stun.visible=!!g.stun;
      a.sight(g,state.map);
    });
    state.cards.forEach((c,i)=>{
      const {root,card,shine}=this.cards[i];
      root.position.set(c.x,0,c.z);root.visible=!c.taken;
      card.rotation.y=t*1.922;card.rotation.z=.162;
      card.position.y=1.294+.149*Math.cos(t*2.883);
      shine.quaternion.copy(cam.quaternion);shine.position.y=card.position.y;
    });
    this.door.visible=state.cards.some(c=>!c.taken);
  }
  render(state,localId,dt,view={}) {
    const menu=!!view.menu||!state;
    const key=menu?'menu'+(view.type||'chair'):state.map+':'+state.guards.length;
    const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight;
    const low=view.quality==='low';
    const dpr=window.devicePixelRatio||1;
    const ratio=this.touch
      ?Math.min(dpr,low?1:1.5,Math.sqrt((low?420000:820000)/(w*h)))
      :low?.77:Math.min(dpr,1.65,Math.sqrt(2350000/(w*h)));
    const size=w+'x'+h+'x'+ratio+'x'+low;
    this.clock+=Math.min(.1,dt||0);
    // Save battery on idle menus. Never throttle gameplay or orientation changes.
    if(this.touch&&menu&&this.key===key&&this.size===size&&this.clock-this.lastPaint<.032)return;
    this.lastPaint=this.clock;
    if(size!==this.size) {
      this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);
      this.renderer.shadowMap.enabled=!low;
      this.size=size;
    }
    if(this.key!==key){
      if(menu&&this.heroes)this.castMenu(view.type||'chair');
      else this.build(menu,state,view);
      this.key=key;
    }
    this.camera.aspect=w/h;
    if(menu)this.menu(this.clock,w,h);
    else this.play(state,localId,this.clock,Math.max(.001,dt),view);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene,this.camera);
  }
  dispose() {
    this.clear();this.studio.dispose();this.renderer.dispose();
  }
}
