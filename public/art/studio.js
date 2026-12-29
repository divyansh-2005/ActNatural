import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Geometry and materials shared across the level. Static parts batch down to
// two meshes (lit and unlit vertex colors), regardless of the palette size.
export class Studio {
  constructor(touch=false) {
    this.touch=touch;
    this.geos = new Map();
    this.lit = new T.MeshPhongMaterial({vertexColors:true, shininess:23,specular:0x17171e});
    this.glow = new T.MeshBasicMaterial({vertexColors:true});
    this.rect = new T.PlaneGeometry();
    this.blobMap = this.canvas(128,128,c=>{
      const g = c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#fff');g.addColorStop(.38,'#fff8');g.addColorStop(1,'#fff0');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    });
  }
  canvas(w,h,draw) {
    const canvas = document.createElement('canvas');
    const scale=this.touch?(w>1024?2/3:w>=512?.5:1):1;
    canvas.width=w*scale;canvas.height=h*scale;
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);
    draw(ctx,w,h);
    const tex=new T.CanvasTexture(canvas);
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=this.touch?2:4;
    return tex;
  }
  geometry(key,make) {
    if (!this.geos.has(key)) this.geos.set(key,make());
    return this.geos.get(key);
  }
  group(p,x=0,y=0,z=0) {
    const g=new T.Group();
    g.position.set(x,y,z);p.add(g);return g;
  }
  solid(p,geo,color,x,y,z,w=1,h=1,d=1) {
    const mesh=new T.Mesh(geo,color[0]==='!'?this.glow:this.lit);
    mesh.userData.tint=new T.Color(color[0]==='!'?color.slice(1):color);
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);p.add(mesh);return mesh;
  }
  box(p,col,x,y,z,w,h,d,r=0,n=1) {
    return r ? this.solid(p,this.geometry([w,h,d,r,n].join('_'),()=>new RoundedBoxGeometry(w,h,d,n,r)),col,x,y,z)
             : this.solid(p,this.geometry('box',()=>new T.BoxGeometry()),col,x,y,z,w,h,d);
  }
  oval(p,col,x,y,z,w,h,d,n=16) {
    return this.solid(p,this.geometry('oval'+n,()=>new T.SphereGeometry(.5,n,Math.ceil(n*.7))),col,x,y,z,w,h,d);
  }
  cyl(p,col,x,y,z,r,h,rt=r,n=16) {
    return this.solid(p,this.geometry('cyl'+n+':'+(rt/r),()=>new T.CylinderGeometry(rt/r,1,1,n)),col,x,y,z,r,h,r);
  }
  ring(p,col,x,y,z,r,tube,n=32) {
    return this.solid(p,this.geometry('ring'+n+':'+(tube/r),()=>new T.TorusGeometry(1,tube/r,8,n)),col,x,y,z,r,r,r);
  }
  plane(p,map,x,y,z,w,h,color='#fff',opacity=1) {
    const mat=new T.MeshBasicMaterial({map,color,transparent:true,opacity,depthWrite:false});
    const mesh=new T.Mesh(this.rect,mat);
    mesh.scale.set(w,h,1);mesh.position.set(x,y,z);p.add(mesh);return mesh;
  }
  shadow(p,x,z,w,d,opacity=.55,y=.014) {
    const m=this.plane(p,this.blobMap,x,y,z,w,d,'#111331',opacity);m.rotation.x=-Math.PI/2;return m;
  }
  batch(root,shadows=true) {
    root.updateWorldMatrix(true,true);
    const inv=new T.Matrix4().copy(root.matrixWorld).invert();
    const matrix=new T.Matrix4(), normal=new T.Matrix3(), v=new T.Vector3();
    const groups = new Map([[this.lit,[]],[this.glow,[]]]);
    root.traverse(obj=>{if(obj.userData.tint) groups.get(obj.material).push(obj)});
    for (const [material,objects] of groups) {
      if(!objects.length)continue;
      let count=0,total=0;
      for(const {geometry:g} of objects) {
        count+=g.attributes.position.count;
        total+=g.index ? g.index.count:g.attributes.position.count;
      }
      const pos=new Float32Array(count*3),norm=new Float32Array(count*3),color=new Float32Array(count*3);
      const ix=count>65535 ? new Uint32Array(total):new Uint16Array(total);
      let base=0,k=0;
      for(const m of objects) {
        matrix.multiplyMatrices(inv,m.matrixWorld);
        normal.getNormalMatrix(matrix);
        const {index,attributes:{position:a,normal:b}}=m.geometry;
        for(let i=0;i<a.count;i++) {
          const j=(base+i)*3;
          v.fromBufferAttribute(a,i).applyMatrix4(matrix).toArray(pos,j);
          v.fromBufferAttribute(b,i).applyNormalMatrix(normal).toArray(norm,j);
          m.userData.tint.toArray(color,j);
        }
        if(index)for(let i=0;i<index.count;i++)ix[k++]=index.getX(i)+base;
        else for(let i=0;i<a.count;i++)ix[k++]=i+base;
        base+=a.count;
        m.removeFromParent();
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.BufferAttribute(norm,3));
      geo.setAttribute('color',new T.BufferAttribute(color,3));
      geo.setIndex(new T.BufferAttribute(ix,1));
      const mesh=new T.Mesh(geo,material);
      mesh.castShadow=shadows && material===this.lit;mesh.receiveShadow=material===this.lit;
      root.add(mesh);
    }
    return root;
  }
  recycle(root) {
    root.traverse(m=>{
      if(!m.material)return;
      if(m.geometry!==this.rect && m.geometry)m.geometry.dispose();
      if(m.material===this.lit||m.material===this.glow)return;
      if(m.material.map!==this.blobMap)m.material.map?.dispose();
      m.material.dispose();
    });
    root.removeFromParent();
  }
  dispose() {
    this.geos.forEach(g=>g.dispose());this.rect.dispose();this.blobMap.dispose();
    this.lit.dispose();this.glow.dispose();
  }
}
