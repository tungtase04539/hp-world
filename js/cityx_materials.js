// Shared CITYX procedural assets. No external images and no per-cell textures.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {cloneCityxMaterial} from './cityx_handoff.js';
import {MOD} from './facade_atlas.js';
export const CITYX_SHOP_WORDS=Object.freeze(['CA PHE','TAP HOA','SUA XE','NHA THUOC','BANH MI','DIEN NUOC','QUAN AN','THOI TRANG']);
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
  // ASCII-only text is the sole new canvas lettering. The original core atlas
  // stays shared; its sign glyphs are replaced only in CITYX's cloned shader.
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,512,256);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 27px sans-serif';
  CITYX_SHOP_WORDS.forEach((word,i)=>ctx.fillText(word,256,i*32+16,480));
  const signs=new THREE.CanvasTexture(canvas);signs.colorSpace=THREE.NoColorSpace;
  const facade=cloneCityxMaterial(fabric),original=facade.onBeforeCompile;
  facade.onBeforeCompile=(s,r)=>{
    original.call(facade,s,r);s.uniforms.uCityxSigns={value:signs};s.fragmentShader='uniform sampler2D uCityxSigns;\n'+s.fragmentShader;
    // Reuse the wall/roof atlas while omitting its painted Vietnamese wall ads
    // and large text panels. CITYX signs use only the ASCII texture below.
    s.fragmentShader=s.fragmentShader.replace('vec4 tx = fabSample(m',`if(abs(m-${MOD.S_ADS}.0)<.5||abs(m-${MOD.S_EXP2}.0)<.5)m=${MOD.S_PLAIN1}.0;
      if(pnl>.5){m=${MOD.U_SLIDE0}.0;f=vec2(fu,fract((hh-3.9)/3.3));dq.y*=2.;pnl=0.;}
      vec4 tx = fabSample(m`);
    const marker='float a2 = t2.a;';
    s.fragmentShader=s.fragmentShader.replace(marker,marker+`\nfloat cityxWord=mod(floor(vFac.x+.5),8.);
      float cityxGlyph=texture2D(uCityxSigns,vec2(su,1.-(cityxWord+1.-fvS)/8.)).r;`);
    const target='float ss = sW + tW;';
    s.fragmentShader=s.fragmentShader.replace(target,'sc=mix(signCol*.82,textCol,cityxGlyph);\n'+target);
  };
  facade.customProgramCacheKey=()=>fabric.customProgramCacheKey()+'-cityx-ascii-v3';
  const mall=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0xffffff,emissiveIntensity:0});
  mall.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 aFac; varying float vMallKind; varying vec2 vMallUV;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMallKind=mod(aFac.y,8.);vMallUV=uv;');
    s.fragmentShader='varying float vMallKind; varying vec2 vMallUV;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float mh=mod(vMallUV.y,6.);
      float glass=step(.7,mh)*step(mh,4.9)*step(.045,fract(vMallUV.x));
      float frame=step(.94,fract(vMallUV.x));
      if(vMallKind<3.5){
        vec3 glazing=mix(vec3(.12,.22,.25),vec3(.25,.38,.42),smoothstep(0.,18.,vMallUV.y));
        diffuseColor.rgb=mix(vec3(.73,.72,.66),glazing,glass);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.43,.42),frame*.5);
        diffuseColor.rgb*=.92+.08*sin(vMallUV.x*.43);
      }else if(vMallKind<4.5){
        float seam=step(.975,fract(vMallUV.x*.25));diffuseColor.rgb*=.83+.08*sin(vMallUV.x*.14)*sin(vMallUV.y*.1)-seam*.1;
      }`);
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float unit=fract(sin(dot(floor(vMallUV*vec2(1.,.167)),vec2(12.98,78.23)))*43758.54);
      totalEmissiveRadiance*=vMallKind<3.5?glass*mix(vec3(.08,.12,.13),vec3(.30,.23,.13),step(.45,unit)):vec3(0.);`);
  };
  mall.customProgramCacheKey=()=> 'cityx-retail-v2';
  return {surface,facade,mall,dispose(){surface.dispose();facade.dispose();mall.dispose();surfaceTexture.dispose();signs.dispose();}};
}
function colored(g,color,glow=0){
  const n=g.attributes.position.count,c=new THREE.Color(color),rgb=new Float32Array(n*3),mask=new Float32Array(n);
  for(let i=0;i<n;i++){rgb.set([c.r,c.g,c.b],i*3);mask[i]=glow;}
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));g.setAttribute('aCityxGlow',new THREE.BufferAttribute(mask,1));return g;
}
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
  for(let i=0;i<32;i++){
    const a=i*2.399,r=2.65*Math.sqrt((i+.5)/32),y=5.3+Math.sin(i*1.7)*1.2+(1-r/3)*1.4;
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
  const pool=part(new THREE.PlaneGeometry(12,10).rotateX(-Math.PI/2),0xffffff,0,.14,1.1);
  const lamp=merge([part(new THREE.CylinderGeometry(.065,.13,6.8,6),0x697477,0,3.4,0),box(.1,.1,1.4,0x7b8382,0,6.75,.6),box(.42,.12,.72,0x89938f,0,6.7,1.1,.3),box(.32,.035,.59,0xffdfa0,0,6.62,1.1,1),box(.8,.07,.36,0x315e70,0,2.7,.1)]);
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
