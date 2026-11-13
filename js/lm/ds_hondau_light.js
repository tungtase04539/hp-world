// D9: game characteristic, one white flash every 10 s from any bearing.
// design: a 20 s rotation, two opposite 120 m cones, tilt -0.06 radians.
// All resources are allocated inside the factory; importing this module is inert.
import * as Three from 'three';

function glowMap(T) {
  // design: self-drawn radial glow, no canvas, lettering or external image.
  const size=32,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,d=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1);
    data[i]=255;data[i+1]=244;data[i+2]=221;data[i+3]=Math.round(255*Math.pow(Math.max(0,1-d),2));
  }
  const map=new T.DataTexture(data,size,size,T.RGBAFormat);map.needsUpdate=true;return map;
}
function cones(T,segments) {
  // design: both cones share ONE index/position buffer and ONE material draw.
  const p=[],index=[],color=[];
  for(const direction of [-1,1]){
    const base=p.length/3;p.push(0,0,0);color.push(1,1,1);
    for(let j=0;j<segments;j++){
      const a=j/segments*Math.PI*2,r=7,up=Math.cos(a)*r;
      p.push(direction*(120*Math.cos(.06)+Math.sin(.06)*up),-120*Math.sin(.06)+Math.cos(.06)*up,Math.sin(a)*r);
      color.push(.15,.15,.15);
    }
    for(let j=0;j<segments;j++)index.push(base,base+1+j,base+1+(j+1)%segments);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(index);g.computeVertexNormals();return g;
}
export function createHonDauLight({THREE=Three,tier,mobile=false,at}) {
  const T=THREE;
  if(!Number.isInteger(tier)||tier<0||tier>3)throw new RangeError('tier must be 0..3');
  if(!Array.isArray(at)||at.length!==3||!at.every(Number.isFinite))throw new TypeError('at must be [x,y,z]');
  const group=new T.Group();group.name='hondau_light';group.position.set(...at);group.userData.dyn=true;
  const geometries=new Set(),materials=new Set(),textures=new Set();
  // D9: approximately 4200 K. Numeric emissiveIntensity is the daynight API.
  const lamp=new T.MeshStandardMaterial({color:0xfff1d6,emissive:0xffecd0,emissiveIntensity:.2,roughness:.3});
  const coreGeo=new T.SphereGeometry(.32,tier>=2?10:6,tier>=2?6:4);
  geometries.add(coreGeo);materials.add(lamp);group.add(new T.Mesh(coreGeo,lamp));
  const pivot=new T.Group();pivot.name='hondau_sweep';pivot.userData.dyn=true;group.add(pivot);
  const mat=new T.MeshBasicMaterial({color:0xfff1dc,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide,vertexColors:tier>=2,toneMapped:false});
  materials.add(mat);
  if(tier>=2){
    // design: a faint axial fade preserves writable opacity without a solid fan.
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHondauBeam;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHondauBeam=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHondauBeam;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= 0.18 * pow(max(0.0, 1.0 - abs(vHondauBeam.x) / 120.5), 1.4);');
    };
    mat.customProgramCacheKey=()=> 'hondau-beam-fade-v1';
    const geometry=cones(T,tier===2&&mobile?10:tier===2?16:24);geometries.add(geometry);
    pivot.add(new T.Mesh(geometry,mat));
  }else if(tier===1){
    // D9/design: one world-space sweeping sprite card with two faded lobes.
    const map=glowMap(T);textures.add(map);mat.map=map;
    const geometry=new T.PlaneGeometry(240,12,2,1);geometry.rotateX(-Math.PI/2);
    const p=geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,-Math.abs(p.getX(i))*Math.tan(.06));
    p.needsUpdate=true;geometry.computeVertexNormals();geometries.add(geometry);pivot.add(new T.Mesh(geometry,mat));
  }else{
    const map=glowMap(T);textures.add(map);
    const m=new T.SpriteMaterial({map,color:0xfff1dc,transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false});
    materials.add(m);const glow=new T.Sprite(m);glow.geometry=glow.geometry.clone();geometries.add(glow.geometry);glow.scale.set(3.2,3.2,1);group.add(glow);
  }
  if(tier===3){
    const map=glowMap(T);textures.add(map);
    const m=new T.SpriteMaterial({map,color:0xffefd4,transparent:true,opacity:.22,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false});
    materials.add(m);const halo=new T.Sprite(m);halo.geometry=halo.geometry.clone();geometries.add(halo.geometry);halo.scale.set(5.5,5.5,1);group.add(halo);
  }
  let disposed=false,time=0;
  return {group,lamp,beam:{pivot,mat},
    update(dt,absoluteTime) {
      if(disposed)return;
      if(Number.isFinite(absoluteTime))time=absoluteTime;else if(Number.isFinite(dt))time+=dt;
      pivot.rotation.y=((time%20)+20)%20*Math.PI/10;
      // The externally assigned daynight values remain writable and authoritative.
      // D9/design: T0 keeps the ten-second characteristic with a global glow pulse.
      const pulse=tier===0?.08+.92*Math.exp(-Math.pow(Math.sin(Math.PI*time/10)/.08,2)):1;
      for(const o of group.children)if(o.isSprite)o.material.opacity=mat.opacity*(tier===0?1.4:.8)*pulse;
    },
    dispose() {
      if(disposed)return;disposed=true;
      for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();
      group.removeFromParent();group.clear();
    },
  };
}
