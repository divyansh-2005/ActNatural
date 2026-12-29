import * as T from 'three';
const themes=[
  ['#254969','#38889b','#fab16c','#7197ad','#426588','HOME GOODS','NIGHT SALE'],
  ['#381e46','#924463','#fbc979','#b35265','#672832','SUITES','LOBBY'],
  ['#24324e','#456193','#f4be43','#758eaa','#475575','DEPARTURES','GATE 09'],
  ['#2b6276','#27b0ad','#b9fcdd','#b6dadd','#78a9c5','RECEPTION','RADIOLOGY'],
  ['#2c2641','#693578','#da9a55','#735369','#3f324e','LIBRARY','BALLROOM']
];
const warm='!#ffdd9e',navy='#162238',white='#eaf4f5',gold='#ec9850',sides=[-1,1];
export function textMap(s,text,tint='#ffd985',bg='#122542'){
  return s.canvas(512,128,(c,w,h)=>{
    c.fillStyle=bg;c.beginPath();
    if(c.roundRect)c.roundRect(0,0,w,h,16);
    else c.rect(0,0,w,h);
    c.fill();
    c.font='900 72px Arial';c.fillStyle=tint;c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,w/2,h/2+3,w-48);
  });
}
export function room(s,scene,map,index,menu) {
 const B=s.box.bind(s),O=s.oval.bind(s),C=s.cyl.bind(s),G=s.group.bind(s);
 const [base,trim,accent,tile,line,a,b]=themes[index];
 const W=menu?22:map.width,D=menu?16:map.depth;
 const floor=s.canvas(1536,1536,(c,w,h)=>{
   c.fillStyle=line;c.fillRect(0,0,w,h);
   const tw=w/(W/2),th=h/(D/2);
   for(let i=0;i<W/2;i++)for(let j=0;j<D/2;j++){
     c.fillStyle=tile;c.fillRect(i*tw+1,j*th+1,tw-2,th-2);
     if((i+j)%2===0){c.fillStyle='#19234214';c.fillRect(i*tw,j*th,tw,th);}
     c.fillStyle='#ffffff22';c.fillRect(i*tw+1,j*th+1,tw-2,1.8);
   }
   for(const side of sides){
     c.fillStyle=accent;c.fillRect(w/2+side*tw*1.95,0,tw*.035,h);
     c.fillRect(w/2+side*tw*1.85,0,tw*.015,h);
   }
   for(let x=tw;x<w;x+=tw*3)for(let y=th;y<h;y+=th*3){
     const g=c.createRadialGradient(x,y,0,x,y,tw*1.75);
     g.addColorStop(0,'#ffb67455');g.addColorStop(1,'#ff924000');c.fillStyle=g;c.fillRect(x-tw*2,y-th*2,tw*4,th*4);
   }
   if(!menu)for(const z of map.zones){
     const x=w*(.5+z.x/W),y=h*(.5+z.z/D);
     c.fillStyle='#39ffe024';c.strokeStyle='#7dffeb';c.lineWidth=3;
     c.beginPath();c.ellipse(x,y,tw,th,0,0,Math.PI*2);c.fill();c.stroke();
     c.fillStyle='#21395f';c.font='900 24px Arial';c.textAlign='center';
     c.fillText(z.type.toUpperCase(),x,y+8);
   }
 });
 const ground=new T.Mesh(new T.PlaneGeometry(W,D),new T.MeshLambertMaterial({map:floor}));
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
 if(!menu){
   // A shallow foundation keeps the play boundary clear when the camera
   // cuts through an exterior wall, especially below the phone thumbstick.
   const foundation=G(scene);
   B(foundation,navy,0,-.704,0,W+.54,1.36,D+.54);
   B(foundation,trim,0,-.133,0,W+.578,.169,D+.578);
   B(foundation,accent,0,-.254,0,W+.592,.053,D+.592);
   s.batch(foundation,false);
 }
 const cover=[];
 for(let i=0;i<4;i++){
   const w=i%2?D:W,d=i%2?W:D,wall=G(scene);
   wall.rotation.y=i*Math.PI/2;
   const facade=G(wall,0,0,-d/2);
   B(facade,base,0,4,-.23,w,8,.35);
   B(facade,trim,0,.37,0,w,.74,.3);
   B(facade,accent,0,.75,0,w,.064,.35);
   B(facade,trim,0,5.25,0,w,.91,.57);B(facade,warm,0,4.81,0,w,.066,.619);
   const count=menu?5:9,span=w/count;
   for(let j=0;j<count;j++){
     const x=(j-(count-1)/2)*span;
     B(facade,'#173356',x,2.77,0,span-.37,3.8,.18);
     B(facade,trim,x-span/2,2.7,.135,.38,4.15,.42);
     B(facade,accent,x-span/2,4.588,.135,.5,.21,.56);
     B(facade,'!#73b3dd',x,4.185,.144,span-.41,.037,.042);
     if(j%2===0 && (i!==0||j!==Math.floor(count/2))) {
       s.plane(facade,textMap(s,(j+i)%4===0?a:b,'#fff6ce',base),x,3.78,.207,span*.81,span*.19);
       for(let k=0;k<6;k++){
         const box=G(facade,x+span*(k-2.5)/7,.88,.148);
         B(box,k%3?trim:gold,0,.38+Math.sin(k*8)*.16,0,span/8,.808+Math.sin(k*8)*.32,.19);
       }
     }else {
       for(let k=0;k<7;k++){
         const h=1.5+Math.sin(k*13.4+j)*.68,u=x+span*(k-3)/8;
         B(facade,'#263f67',u,.83+h/2,.132,span/8,h,.059);
         for(let q=0;q<4;q++)if((q+k+j)%3)B(facade,q%2?warm:'!#78cfe2',u,.94+h*q/4,.179,.119,.122,.034);
       }
     }
   }
   s.batch(wall,false);cover.push({obj:wall,side:i,depth:d/2});
 }
 const things=menu?[
   {kind:'shelf',x:-4.8,z:-4.5,w:6.5,d:1.55,h:2.1},
   {kind:'plant',x:-1.6,z:-3.88,w:1.6,d:1.6,h:1.8},
   {kind:'shelf',x:6.8,z:-5.5,w:5,d:1.55,h:2.1},
   {kind:'plant',x:4.7,z:-3.55,w:1.5,d:1.5,h:1.8},
 ]:map.obstacles;
 for(const [idx,o] of things.entries()){
   const {x,z,kind,h}=o,w=Math.max(o.w,o.d),d=Math.min(o.w,o.d);
   const g=G(scene,x,0,z);if(o.w<o.d)g.rotation.y=Math.PI/2;
   const color=idx%2?trim:accent;
   s.shadow(g,0,0,w*1.68,d*1.91,.54);
   if(kind==='plant'){
     C(g,accent,0,.354,0,d*.249,.708,d*.31,10);C(g,base,0,.701,0,d*.325,.119,d*.325,10);
     for(let j=0;j<12;j++){
       const leaf=G(g,0,.697,0);leaf.rotation.y=j*2.39;leaf.rotation.z=.991*Math.sin(j);
       O(leaf,j%2?'#218c7b':'#56c985',0,.647,0,.279,1.228,.18,7);
     }
   }else if(kind==='shelf'){
     B(g,navy,0,h/2,0,w,h,.195);
     for(const side of sides)B(g,base,side*w*.487,h/2,0,.153,h,d);
     const n=Math.floor(w/(index===4?.26:.832));
     for(let y=0;y<3;y++){
       B(g,accent,0,.152+y*.638,0,w,.116,d);
       for(let j=0;j<n;j++){
         const size=.41+.099*Math.sin(j*34+y*2);
         B(g,[trim,gold,'#e65d46','#517bb7','#41bc9b','#ffc158'][(j+y*2)%6],w*.938*((j+.5)/n-.5),.213+size/2+y*.638,0,w*.883/n,size,d*.876);
         if(index!==4)B(g,white,w*.938*((j+.5)/n-.5),.34+y*.638,0,w*.393/n,.121,d*.899);
       }
     }
     B(g,base,0,h-.093,0,w,.167,d);
     B(g,warm,0,h-.149,0,w,.028,d+.034);
   }else if(kind==='wall'||kind==='column'){
     B(g,base,0,h*.5,0,w,h,d);
     B(g,trim,0,h*.63,0,w+.022,h*.57,d+.022);
     for(const y of [.29,h*.31,h*.925]) B(g,accent,0,y,0,w+.044,.081,d+.044);
     if(kind==='wall'){
       for(let j=0;j<w/2;j++)B(g,base,-w*.44+j*1.89,1.975,0,.059,1.678,d+.043);
       B(g,warm,0,h*.794,0,1.666,.126,d+.124);
       if(index===3){
         B(g,white,0,1.876,0,.797,.797,d+.074);
         for(const a of sides)B(g,'#128d8b',0,1.876,0,a===1?.604:.196,a===1?.196:.604,d+.09);
       }
     }
   }else if(kind==='kiosk'){
     B(g,trim,0,.614,0,w,1.228,d);B(g,base,0,1.238,0,w+.05,.129,d+.05);
     for(const side of sides)for(const side2 of sides)B(g,accent,side*w*.461,1.785,side2*d*.441,.141,1.16,.145);
     B(g,base,0,2.315,0,w,.385,d);B(g,warm,0,2.14,0,w+.03,.062,d+.03);
     for(let j=0;j<8;j++)B(g,j%2?white:'#e35842',w*(j-3.5)/8,2.39,0,w/8,.238,d+.07);
     B(g,navy,0,1.539,0,.812,.5,.297);
   }else if(kind==='sofa'||kind==='bed'||kind==='bench'){
     B(g,base,0,.327,0,w,.553,d,.128);
     B(g,kind==='bed'?white:color,0,.662,0,w,.257,d,.111);
     if(kind==='bed'){
       B(g,trim,0,.811,d*.175,w,.154,d*.631,.071);
       for(const side of sides)B(g,white,side*w*.241,.923,-d*.29,w*.444,.333,d*.243,.147);
     }else{
       const n=Math.round(w/1.26);
       for(let j=0;j<n;j++)B(g,color,w*((j+.5)/n-.5),h*.779,-d*.371,w/n-.044,h*.565,d*.247,.131);
       for(const side of sides)B(g,base,side*(w*.5-.146),.757,0,.273,.532,d,.111);
     }
   }else if(kind==='crate'||kind==='cart'){
     B(g,kind==='cart'?trim:gold,0,h*.543,0,w,h*.854,d,.064);
     for(const side of sides)B(g,base,side*w*.371,h*.536,0,.107,h*.926,d+.02);
     B(g,white,0,h*.634,0,w*.332,.234,d+.03);
     if(kind==='cart')for(const side of sides)for(const side2 of sides)C(g,navy,w*.411*side,.143,d*.41*side2,.144,.186).rotation.z=Math.PI/2;
   }else{
     B(g,kind==='desk'?trim:base,0,h*.45,0,w*.919,h*.91,d*.866);
     B(g,accent,0,h*.93,0,w,.14,d,.065);
     B(g,base,0,h*.199,0,w*.941,.126,d*.889);
     if(index===4) {
       B(g,'#812f50',0,h+.016,0,w+.011,.059,d*.43);
       for(const side of sides){
         const x=side*w*.32;
         C(g,gold,x,h+.13,0,.223,.261,.051);
         C(g,white,x,h+.413,0,.078,.37);
         O(g,'!#ffde87',x,h+.727,0,.15,.273,.15);
       }
     }
     if(kind==='desk')for(let j=0;j<Math.ceil(w/4);j++){
       const x=w*((j+.5)/Math.ceil(w/4)-.5);
       B(g,navy,x,h+.206,0,.718,.425,.228);B(g,'!#95eafa',x,h+.206,0,.61,.298,.24);
       if(index===3){
         B(g,white,x,.801,0,.764,.201,d*.95);
         B(g,white,x,.801,0,.208,.711,d*.95);
       } else if(index===2){
         B(g,navy,x,.79,0,1.68,.463,d*.944);
         s.plane(g,textMap(s,'GATE 0'+(j+1),'#ffbd6d',navy),x,.79,d*.474,1.65,.422);
       }
     }
   }
   s.batch(g);cover.push({obj:g,o});
 }
 const exit=G(scene,map.exit.x,0,-D/2+.423);
 B(exit,navy,0,1.997,0,4.367,3.994,.279);
 for(const side of sides){
   B(exit,'#286474',side*.944,1.61,.146,1.837,3.146,.146);
   B(exit,'!#69f4c2',side*2.05,1.94,.138,.119,3.88,.159);
   B(exit,white,side*.298,1.416,.274,.14,.95,.15);
 }
 s.plane(exit,textMap(s,'EXIT','#effffd','#099574'),0,3.588,.199,2.932,.748);
 s.batch(exit,false);exit.visible=!menu;
 if(menu) {
   const fixtures=G(scene);
   for(const x of [-5,-1.45,3.7,7]){
     const z=-3.93+Math.sin(x);
     C(fixtures,navy,x,5.141,z,.025,3.8);
     C(fixtures,'#e26434',x,3.313,z,.504,.494,.127,24);
     C(fixtures,warm,x,3.054,z,.51,.046,.51,24);
     O(fixtures,'!#fff5bf',x,3.038,z,.316,.242,.316);
     const light=s.plane(fixtures,s.blobMap,x,2.964,z+.552,3.8,3.8,'#ffb25a',.789);
     light.material.blending=T.AdditiveBlending;light.material.fog=false;
   }
   for(let j=0;j<28;j++){
     const x=-8+j*.59,y=3.423-.484*Math.cos(x+.48);
     O(fixtures,'!#ffeca4',x,y,-6.838,.114,.137,.114,8);
     const star=s.plane(fixtures,s.blobMap,x,y,-6.734,.554,.554,j%2?'#ff8b38':'#ffd788',.653);
     star.material.blending=T.AdditiveBlending;star.material.fog=false;
   }
   s.batch(fixtures);
   const rug=G(scene,.21,.024,-.524);
   C(rug,'#224568',0,0,0,3.19,.022,3.19,64);C(rug,'#ed9966',0,.012,0,2.99,.022,2.99,64);
   C(rug,'#275275',0,.023,0,2.937,.022,2.937,64);
   s.batch(rug,false);
 }
 return {cover,exit};
}
