// Shared CITYX procedural assets. No external images and no per-cell textures.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {cloneCityxMaterial} from './cityx_handoff.js';
import {MOD} from './facade_atlas.js';
export const MALL_NIGHT_CLASSIFY=Object.freeze({detailKind:5,doorColor:Object.freeze(new THREE.Color(0x20363c).toArray()),doorTolerance:.003,soffitNormalY:-.7,soffitColor:Object.freeze(new THREE.Color(0xb6b8ad).toArray())});
export function cityxSurfacePixels(size=512){
  const data=new Uint8Array(size*size*4),cell=size/4;
  const palette=[[148,145,135],[166,133,115],[94,116,73],[138,120,93],[87,91,90],[157,151,138],[179,176,161],[224,218,190]];
  const hash=(x,y)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return (n>>>0)/4294967296;};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const tile=Math.floor(x/cell)+4*Math.floor(y/cell),kind=tile%8,u=x%cell,v=y%cell;
    const p=(y*size+x)*4,base=palette[kind],noise=(hash(x,y)-.5)*12;
    const mortar=kind===1?u%16<1.2||(v+Math.floor(u/16)%2*8)%16<1.2:kind===5?u%32<1.5||v%32<1.5:false;
    const stain=kind===0?(Math.sin(u*.071)*Math.sin(v*.097)+Math.cos((u+v)*.024))*3:kind===2?(hash(u>>3,v>>3)-.5)*16:0;
    for(let k=0;k<3;k++)data[p+k]=Math.max(0,Math.min(255,base[k]+noise+stain-(mortar?23:0)));data[p+3]=255;
  }return data;
}
export function createCityxMaterials(fabric){
  const surfaceTexture=new THREE.DataTexture(cityxSurfacePixels(),512,512,THREE.RGBAFormat);
  surfaceTexture.colorSpace=THREE.SRGBColorSpace;surfaceTexture.minFilter=THREE.LinearMipmapLinearFilter;surfaceTexture.magFilter=THREE.LinearFilter;surfaceTexture.generateMipmaps=true;surfaceTexture.needsUpdate=true;
  const surface=new THREE.MeshLambertMaterial({map:surfaceTexture,vertexColors:true});
  surface.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 aFac; varying float vCityxSurface; varying float vCityxBlend; varying vec2 vCityxSurfaceUV;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCityxSurface=aFac.z;vCityxBlend=aFac.x/255.;vCityxSurfaceUV=uv;');
    s.fragmentShader='varying float vCityxSurface; varying float vCityxBlend; varying vec2 vCityxSurfaceUV;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`float sk=floor(vCityxSurface+.5);
      vec2 surfaceCell=vec2(mod(sk,4.),floor(sk/4.));
      vec2 st=(surfaceCell+.125+.75*fract(vCityxSurfaceUV))/4.;
      vec4 pavement=textureGrad(map,st,dFdx(vCityxSurfaceUV)*.1875,dFdy(vCityxSurfaceUV)*.1875);
      if(sk<.5&&vCityxBlend>.01){
        vec2 grassUV=(vec2(2.,0.)+.125+.75*fract(vCityxSurfaceUV))/4.;
        vec4 grass=textureGrad(map,grassUV,dFdx(vCityxSurfaceUV)*.1875,dFdy(vCityxSurfaceUV)*.1875);
        float coverNoise=.86+.12*sin(vCityxSurfaceUV.x*.33)*sin(vCityxSurfaceUV.y*.27);
        pavement=mix(pavement,grass,vCityxBlend*coverNoise);
      }
      diffuseColor *= pavement;`);
  };
  surface.customProgramCacheKey=()=> 'cityx-surfaces-v2';
  // CITYX facades use the exact core SIGN atlas and shader. Keeping the
  // material clone unmodified preserves the Vietnamese glyphs, 4:1 layout,
  // sizing and placement already validated for the release city.
  const facade=cloneCityxMaterial(fabric),facadeCompile=facade.onBeforeCompile;
  facade.onBeforeCompile=(s,r)=>{
    facadeCompile.call(facade,s,r);
    // S_* uses the same WALL/GLASS/KEEP classes as U_*. Extend the clone's
    // authoritative glass-map path to these cells at BOTH sampling and mask
    // reconstruction. Filtering WALL+KEEP must never synthesize glass.
    const sideMask=Object.entries(MOD).filter(([name])=>name.startsWith('S_')).map(([,id])=>`abs(m - ${id}.0) < 0.5`).join(' || ');
    s.fragmentShader=s.fragmentShader.replace(/if \(([^\n]+)\) \{(?=\s*(?:fabGlass =|\/\/ Upper-floor masks))/g,(_,upper)=>`if (${upper} || ${sideMask}) {`);
  };
  facade.customProgramCacheKey=()=>fabric.customProgramCacheKey()+'-cityx-safe-sides-v3';
  const mall=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0xffffff,emissiveIntensity:0});
  mall.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 aFac; varying float vMallKind; varying float vMallSeed; varying float vMallNormalY; varying vec3 vMallColor; varying vec2 vMallUV;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMallKind=mod(aFac.y,8.);vMallSeed=aFac.x;vMallUV=uv;vMallColor=color;vMallNormalY=normalize(mat3(modelMatrix)*normal).y;');
    const c=MALL_NIGHT_CLASSIFY;
    s.fragmentShader=`varying float vMallKind; varying float vMallSeed; varying float vMallNormalY; varying vec3 vMallColor; varying vec2 vMallUV;
      // Quantize the interpolated building seed before hashing: tiny interpolation
      // errors otherwise turn a single pane into unstable horizontal bands.
      float mallPaneHash(vec3 p){p=floor(p+.5);return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      `+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float mh=mod(vMallUV.y,6.);
      float bay=floor(vMallUV.x+.5),bayU=fract(vMallUV.x+.5);
      float glass=step(.7,mh)*step(mh,4.9)*step(.045,bayU);
      float frame=step(.94,bayU)+step(.92,mh/6.);
      // Three uploads emissive * emissiveIntensity; daylight remains exactly the old shader.
      float mallNight=smoothstep(0.,.15,max(emissive.r,max(emissive.g,emissive.b)));
      vec3 doorDelta=abs(vMallColor-vec3(${c.doorColor.map(v=>v.toFixed(8)).join(',')}));
      bool mallDoor=abs(vMallKind-${c.detailKind}.0)<.5&&max(doorDelta.r,max(doorDelta.g,doorDelta.b))<=${c.doorTolerance};
      vec3 soffitDelta=abs(vMallColor-vec3(${c.soffitColor.map(v=>v.toFixed(8)).join(',')}));
      bool mallSoffit=abs(vMallKind-${c.detailKind}.0)<.5&&vMallNormalY<${c.soffitNormalY}&&max(soffitDelta.r,max(soffitDelta.g,soffitDelta.b))<=${c.doorTolerance};
      if(vMallKind<3.5){
        vec3 glazing=mix(vec3(.12,.22,.25),vec3(.25,.38,.42),smoothstep(0.,18.,vMallUV.y));
        vec3 nightGlazing=mix(vec3(.006,.011,.017),vec3(.017,.030,.045),smoothstep(0.,18.,vMallUV.y));
        glazing=mix(glazing,nightGlazing,mallNight);
        diffuseColor.rgb=mix(vec3(.73,.72,.66),glazing,glass);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.43,.42),frame*.5);
        diffuseColor.rgb*=.96+.04*sin(bay*.43);
      }else if(vMallKind<4.5){
        float seam=step(.975,fract(vMallUV.x*.25));diffuseColor.rgb*=.83+.08*sin(vMallUV.x*.14)*sin(vMallUV.y*.1)-seam*.1;
      }else if(mallDoor){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008,.016,.021),mallNight);}`);
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float floorLevel=floor(vMallUV.y/6.);
      float pane=mallPaneHash(vec3(bay,floorLevel,vMallSeed));
      float tone=mallPaneHash(vec3(bay+7.,floorLevel+2.,vMallSeed));
      vec3 paneTone=tone<.38?vec3(1.,.82,.60):tone<.73?vec3(1.,.95,.82):vec3(.70,.84,1.);
      vec3 upperGlow=paneTone*(.085+.055*mallPaneHash(vec3(bay+13.,floorLevel,vMallSeed+11.)))*step(.33,pane);
      vec3 shopGlow=vec3(.12,.102,.075)*(.88+.18*tone);
      vec3 paneGlow=floorLevel<.5?shopGlow:upperGlow;
      vec3 doorGlow=vec3(.11,.085,.056)*(.82+.18*smoothstep(.05,.65,vMallUV.y))*(.95+.05*sin(floor(vMallUV.x*6.)*1.7));
      vec3 soffitGlow=vec3(.09,.067,.042)*(.85+.35*pow(max(0.,cos(vMallUV.x*18.84956)),8.));
      totalEmissiveRadiance*=vMallKind<3.5?glass*paneGlow:mallDoor?doorGlow:mallSoffit?soffitGlow:vec3(0.);`);
  };
  mall.customProgramCacheKey=()=> 'cityx-retail-v4';
  return {surface,facade,mall,dispose(){surface.dispose();facade.dispose();mall.dispose();surfaceTexture.dispose();}};
}
function colored(g,color,glow=0){
  const n=g.attributes.position.count,c=new THREE.Color(color),rgb=new Float32Array(n*3),mask=new Float32Array(n);
  for(let i=0;i<n;i++){rgb.set([c.r,c.g,c.b],i*3);mask[i]=glow;}
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));g.setAttribute('aCityxGlow',new THREE.BufferAttribute(mask,1));return g;
}
// Same pole height/reach as the core street lamp, in CITYX's local +Z frame.
export const CITYX_LAMP=Object.freeze({height:9.2,reach:2.05,headOffset:.12,groundGap:.02});
export function createCityxPropAssets(){
  const part=(geo,color,x,y,z,glow=0)=>colored(geo.translate(x,y,z),color,glow);
  const box=(w,h,d,color,x,y,z,glow=0)=>part(new THREE.BoxGeometry(w,h,d),color,x,y,z,glow);
  const merge=parts=>{const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());return g;};
  const trunk=merge([part(new THREE.CylinderGeometry(.12,.28,4.6,5),0x716555,0,2.3,0),part(new THREE.CylinderGeometry(.045,.12,2.8,3).rotateZ(.65),0x716555,-.7,4.5,0),part(new THREE.CylinderGeometry(.045,.12,2.6,3).rotateX(.6),0x716555,0,4.5,.65)]);
  // Leaf cards match the porous crowns of the core without spherical foliage.
  // One original procedural cutout is shared by all cells and all trees.
  const leafSize=256,lp=new Uint8Array(leafSize*leafSize*4);
  // Many small leaflets form a lobed cluster, rather than a few oversized leaves.
  // Keep the RGB under transparent texels green too, avoiding black mip fringes.
  for(let p=0;p<lp.length;p+=4)lp.set([104,128,75,0],p);
  const hash=i=>{let h=Math.imul(i+71,374761393);h=Math.imul(h^(h>>>13),1274126177);return(h>>>0)/4294967296;};
  for(let i=0;i<720;i++){
    const a=hash(i*7)*Math.PI*2,r=Math.sqrt(hash(i*7+1))*(86+12*Math.sin(a*3+.4)+8*Math.sin(a*5));
    const cx=128+Math.cos(a)*r,cy=128+Math.sin(a)*r,angle=hash(i*7+2)*Math.PI*2,co=Math.cos(angle),si=Math.sin(angle);
    const long=4+hash(i*7+3)*3,short=1.5+hash(i*7+4)*1.4,extent=Math.ceil(long+1),shade=.85+hash(i*7+5)*.35;
    for(let y=Math.floor(cy)-extent;y<=cy+extent;y++)for(let x=Math.floor(cx)-extent;x<=cx+extent;x++){
      const u=(x-cx)*co+(y-cy)*si,v=-(x-cx)*si+(y-cy)*co;if(u*u/(long*long)+v*v/(short*short)>1)continue;
      const p=(y*leafSize+x)*4,light=shade*(.82+.22*(1-v/short));
      lp[p]=104*light;lp[p+1]=128*light;lp[p+2]=75*light;lp[p+3]=255;
    }
  }
  const leafTexture=new THREE.DataTexture(lp,leafSize,leafSize,THREE.RGBAFormat);leafTexture.colorSpace=THREE.SRGBColorSpace;leafTexture.minFilter=THREE.LinearMipmapLinearFilter;leafTexture.magFilter=THREE.LinearFilter;leafTexture.generateMipmaps=true;leafTexture.needsUpdate=true;
  const cards=[];
  for(let i=0;i<64;i++){
    const a=i*2.399,r=2.65*Math.sqrt((i+.5)/64),y=5.3+Math.sin(i*1.7)*1.2+(1-r/3)*1.4;
    cards.push(part(new THREE.PlaneGeometry(2.2,1.9).rotateX(Math.sin(i*2.1)*.85).rotateY(a),i%3===0?0xe0e5cc:0xffffff,Math.cos(a)*r,y,Math.sin(a)*r));
  }
  const leaf=merge(cards),leafMaterial=new THREE.MeshLambertMaterial({map:leafTexture,vertexColors:true,alphaTest:.42,side:THREE.DoubleSide});
  const poolPixels=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=Math.min(1,Math.hypot(x-31.5,y-31.5)/32),i=(y*64+x)*4;
    poolPixels.set([255,255,255,Math.round(255*Math.pow(1+(r/.55)**2,-1.5)*(1-r**4))],i);
  }
  const poolTexture=new THREE.DataTexture(poolPixels,64,64,THREE.RGBAFormat);poolTexture.magFilter=poolTexture.minFilter=THREE.LinearFilter;poolTexture.needsUpdate=true;
  const poolMaterial=new THREE.MeshBasicMaterial({map:poolTexture,color:0xffc78a,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:true});
  const {height:H,reach,headOffset,groundGap}=CITYX_LAMP,head=reach+headOffset;
  const pool=part(new THREE.PlaneGeometry(12,10).rotateX(-Math.PI/2),0xffffff,0,groundGap,head);
  const arm=part(new THREE.BoxGeometry(.1,.1,Math.hypot(reach,.5)).rotateX(-Math.atan2(.5,reach)),0x7b8382,0,H-.05,reach/2);
  const lamp=merge([part(new THREE.CylinderGeometry(.065,.13,H,6),0x697477,0,H/2,0),arm,
    box(.28,.13,.66,0x89938f,0,H+.2,head,.3),box(.24,.07,.54,0xffdfa0,0,H+.1,head,1),box(.8,.07,.36,0x315e70,0,2.7,.1)]);
  const furniture=merge([
    part(new THREE.CylinderGeometry(.11,.17,6,5),0x98938a,0,3,0),box(.7,.12,.12,0x575b58,0,5.3,0),box(.45,.55,.2,0x777d78,0,1.9,.12),
    box(1.65,.12,.45,0x8e6d48,1.3,.5,0),box(1.65,.65,.1,0x8e6d48,1.3,.82,-.2),box(.12,.5,.38,0x454e4b,.7,.25,0),box(.12,.5,.38,0x454e4b,1.9,.25,0),
    box(.42,.72,.42,0x3c685e,-.85,.36,0),box(.46,.09,.46,0x667b6c,-.85,.77,0),
  ]);
  const night={value:0},material=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0xffffff,emissiveIntensity:1});
  material.onBeforeCompile=s=>{
    s.uniforms.uCityxNight=night;s.vertexShader='attribute float aCityxGlow; varying float vCityxGlow;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCityxGlow=aCityxGlow;');
    s.fragmentShader='uniform float uCityxNight; varying float vCityxGlow;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance=vec3(1.,.76,.42)*vCityxGlow*uCityxNight*1.9;');
  };
  material.customProgramCacheKey=()=> 'cityx-props-v2';
  const geometries=[trunk,leaf,lamp,furniture,pool];
  return {geometries,material,leafMaterial,poolMaterial,night,dispose(){geometries.forEach(g=>g.dispose());material.dispose();leafMaterial.dispose();leafTexture.dispose();poolMaterial.dispose();poolTexture.dispose();}};
}
export function cityxPropCost(records,geometries){
  const n=[records.filter(p=>p[2]===0).length,records.filter(p=>p[2]===1).length,records.filter(p=>p[2]===2).length];
  const cost={triangles:0,bytes:0,calls:0};
  geometries.forEach((g,k)=>{const count=n[k<2?0:k===4?1:k-1];if(!count)return;cost.calls++;cost.triangles+=(g.index?.count||g.attributes.position.count)/3*count;cost.bytes+=count*64+(g.index?.array.byteLength||0);for(const a of Object.values(g.attributes))cost.bytes+=a.array.byteLength;});
  return cost;
}
