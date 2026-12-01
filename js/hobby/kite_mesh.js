import * as THREE from 'three';
import {KITE_DESIGNS} from './kite_design.js';

// Original skins: Claude Design, Phố Cảng, self-made (activities3d, 2026-10-31).
async function skin(id,tier,itemColor){
  // Catalog additions reuse the approved star outline until dedicated art is available.
  const itemId=id;
  if(!KITE_DESIGNS[id])id='life2_kite_sao';
  const design=KITE_DESIGNS[id],size=tier>=2?512:256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const c=canvas.getContext('2d');
  if(id==='life2_kite_sao'){
    // Only catalog additions need the seller palette; original skins keep their existing dependency path.
    const color=itemId===id?'#F3BC55':itemColor||'#F3BC55';
    c.fillStyle=color;c.strokeStyle='#FFF6E6';c.lineWidth=size*.012;c.beginPath();
    for(let i=0;i<design.outline.length;i++){const p=design.outline[i];if(i)c.lineTo(p[0]*size/512,p[1]*size/512);else c.moveTo(p[0]*size/512,p[1]*size/512);}
    c.closePath();c.fill();c.stroke();c.strokeStyle='#9B602E';c.lineWidth=size*.0025;
    for(let i=0;i<10;i+=2){c.beginPath();c.moveTo(size/2,size/2);c.lineTo(design.outline[i][0]*size/512,design.outline[i][1]*size/512);c.stroke();}
  }else if(design.paint){
    const {paintKiteSkin}=await import('./kite_paint.js');paintKiteSkin(c,size,design);
  }else{
    const image=new Image();image.src=new URL('../../assets/uikit/activities/kite-'+design.name+'-'+size+'.png',import.meta.url).href;
    await image.decode();c.drawImage(image,0,0,size,size);
  }
  // The lower-right swatch is outside all sail outlines: spars/ribbon use vertex colours in the same draw.
  c.fillStyle='#FFFFFF';c.fillRect(size-4,size-4,4,4);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=2;
  return map;
}
export function kiteMaterial(map,tier=1){
  const night={value:0},glowScale={value:1},paperScale={value:1},tailAnchor={value:0};
  const material=new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide,transparent:true,alphaTest:.12,forceSinglePass:true,
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,premultipliedAlpha:true});
  material.defines={KITE_TIER:tier,KITE_CORE_SCALE:1.6};
  material.onBeforeCompile=shader=>{
    shader.uniforms.uKiteNight=night;shader.uniforms.uKiteGlowScale=glowScale;shader.uniforms.uKitePaperScale=paperScale;shader.uniforms.uKiteTailAnchor=tailAnchor;
    shader.vertexShader='uniform float uKiteGlowScale; uniform float uKitePaperScale; uniform float uKiteTailAnchor; attribute float kiteGlow; varying float vKiteGlow; varying vec2 vKiteUV;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvKiteGlow=kiteGlow; vKiteUV=uv;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nif(kiteGlow < 0.5) transformed *= uKitePaperScale;');
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      if(kiteGlow>.5){
        vec4 lantern=vec4(0.,-.23*uKitePaperScale,.04*uKitePaperScale,1.);
        #ifdef USE_INSTANCING
          lantern=instanceMatrix*lantern;
        #endif
        lantern=modelViewMatrix*lantern;
        lantern.xy+=position.xy * max(1.0, -lantern.z * 0.02) * uKiteGlowScale * mix(1.0,KITE_CORE_SCALE,step(1.5,kiteGlow));
        gl_Position=projectionMatrix*lantern;
      }`);
    shader.fragmentShader='uniform float uKiteNight; varying float vKiteGlow; varying vec2 vKiteUV;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.09,.07,.045)*uKiteNight;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.55 * (1.0 - uKiteNight);
      // Keep dark printed ink readable after the shared display tone curve, without lifting cream.
      float kiteInk=1.0-smoothstep(.04,.3,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
      reflectedLight.indirectDiffuse += diffuseColor.rgb * .04 * kiteInk * (1.0 - uKiteNight);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Bound night paper before the shared exposure/tone curve (also in the HDR path).
      outgoingLight=mix(outgoingLight,min(outgoingLight,vec3(.35)*HP_UNLIT_K),smoothstep(.5,.8,uKiteNight));
      // Amber transmission through the paper at night; daytime print is unchanged.
      outgoingLight *= mix(vec3(1.0),vec3(1.0,.56,.20),smoothstep(.5,.8,uKiteNight));
      #include <opaque_fragment>`);
    // RGB with alpha zero under premultiplied blending is additive. This integrated billboard is a sprite,
    // sharing the sail draw; its early return deliberately skips tone mapping, fog and scene lighting.
    shader.fragmentShader=shader.fragmentShader.replace('#include <logdepthbuf_fragment>',`#include <logdepthbuf_fragment>
      if(vKiteGlow>.5){
        if(uKiteNight<.5)discard;
        float r=length(vKiteUV-.5);if(r>.5)discard;
        float core=step(1.5,vKiteGlow);
        #if KITE_TIER == 0
          // Sprite-only LOD still has an opaque amber centre, not white paper + additive glow.
          core=1.0-smoothstep(.08,.15,r/KITE_CORE_SCALE);
        #endif
        float energy=mix(exp(-r*r*24.)*.85,1.0,core);
        vec3 warm=mix(vec3(1.0, 0.70, 0.28),vec3(1.0, 0.55, 0.16),core);
        #if KITE_TIER >= 2
          vec3 paper=vec3(.09,.07,.045);
          #ifdef USE_MAP
            paper*=texture2D(map,vec2(.5,.4)).rgb;
          #endif
          warm=mix(warm*.32,mix(paper,vec3(1.0,.55,.16)*.6,.7),core)*HP_UNLIT_K;
          // ACES lifts green in amber highlights; compensate before FinalPass so
          // the displayed core stays amber (G/R <= .75), including night exposure.
          warm*=vec3(1.0,.68,.5);
        #endif
        float fade=opacity*smoothstep(.5,.8,uKiteNight);
        gl_FragColor=vec4(warm*energy*fade,core*fade);return;
      }`);
  };
  material.customProgramCacheKey=()=> 'j12bi-kite-lantern-v5-'+tier;
  return {material,night,glowScale,paperScale,tailAnchor};
}
export function kiteGeometry(id,tier,outline=false,itemColor){
  const d=KITE_DESIGNS[id]||KITE_DESIGNS.life2_kite_sao,p=[],uv=[],color=[],glow=[],indices=[],tailIndices=[],tailU=[];
  const palette=KITE_DESIGNS[id]?d.colors:[itemColor||d.colors[0],'#FFF6E6'];
  const white=new THREE.Color('#ffffff'),bamboo=new THREE.Color('#C8A16A'),tailColors=palette.map(c=>new THREE.Color(c));
  const vert=(x,y,z,u,v,col=white,g=0)=>{const i=p.length/3;p.push(x,y,z);uv.push(u,v);color.push(col.r,col.g,col.b);glow.push(g);return i;};
  const tri=(a,b,c)=>indices.push(a,b,c);
  const quad=(a,b,c,e,col,g=0,tex=false)=>{
    const i=vert(...a,tex?0:.994,tex?1:.006,col,g),j=vert(...b,tex?1:.994,tex?1:.006,col,g),k=vert(...c,tex?1:.994,tex?0:.006,col,g),l=vert(...e,tex?0:.994,tex?0:.006,col,g);
    tri(i,j,k);tri(i,k,l);return i;
  };
  if(tier===0&&!outline){
    const t=(195/512)*d.size,b=t-d.size,h=d.size/2;
    quad([-h,t,0],[h,t,0],[h,b,0],[-h,b,0],white,0,true);
  }else{
    const shape=new THREE.Shape(d.outline.map(([x,y])=>new THREE.Vector2((x/512-.5)*d.size,(195/512-y/512)*d.size)));
    const geo=new THREE.ShapeGeometry(shape),pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),bend=.035*(1-Math.min(1,x*x/(d.size*d.size*.25)))+(d.paint==='leaf'?.04*Math.max(0,(y/d.size+.2)/.5)**2:0);
      vert(x,y,bend,x/d.size+.5,y/d.size+1-195/512);
    }
    for(let i=0;i<geo.index.count;i++)indices.push(geo.index.array[i]);geo.dispose();
  }
  function spar(ax,ay,bx,by){
    const len=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/len*.004,ny=(bx-ax)/len*.004;
    if(tier<2)quad([ax+nx,ay+ny,.041],[bx+nx,by+ny,.041],[bx-nx,by-ny,.041],[ax-nx,ay-ny,.041],bamboo);
    else for(let i=0;i<6;i++){
      const a=i*Math.PI/3,b=(i+1)*Math.PI/3;
      const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
      const first=quad([ax+nx*ca,ay+ny*ca,.041+.004*sa],[bx+nx*ca,by+ny*ca,.041+.004*sa],[bx+nx*cb,by+ny*cb,.041+.004*sb],[ax+nx*cb,ay+ny*cb,.041+.004*sb],bamboo);
      const lo=vert(ax,ay,.041,.994,.006,bamboo),hi=vert(bx,by,.041,.994,.006,bamboo);tri(lo,first+3,first);tri(hi,first+1,first+2);
    }
  }
  // Follow the approved skin's bamboo paths; generic crossbars protrude beyond the paper outline.
  const paperSpar=(ax,ay,bx,by)=>spar((ax/512-.5)*d.size,(195-ay)/512*d.size,(bx/512-.5)*d.size,(195-by)/512*d.size);
  if(d.paint){
    for(const [ax,ay,bx,by] of d.spars)paperSpar(ax/24*512,ay/24*512,bx/24*512,by/24*512);
  }else if(id==='life2_kite_phuong'){
    paperSpar(60,142,452,370);paperSpar(452,142,60,370);
  }else if(id==='life2_kite_song'){
    paperSpar(256,40,256,376);
    for(let i=0;i<6;i++){const a=i/6,b=(i+1)/6;paperSpar(20+472*a,190-100*a*(1-a),20+472*b,190-100*b*(1-b));}
  }else{spar(-d.size*.18,0,d.size*.18,0);spar(0,d.size*.27,0,-d.size*.27);}
  const tailStart=d.tails===2?(195/512-13.5/24)*d.size:-d.size*.49,tailOffsets=d.tails===2?[]:null;
  const ribbonCount=d.tails||1;
  for(let ribbon=0;ribbon<ribbonCount;ribbon++)for(let i=0;i<=16;i++){
    const t=i/16,y=tailStart-d.tail*t,c=d.paint?tailColors[1]:tailColors[Math.min(tailColors.length-1,Math.floor(t*tailColors.length))],offset=d.tails===2?(ribbon===0?-.16:.16)*d.size:0,width=d.tailWidth||.05;
    const a=vert(offset-width,y,-t*.12,.994,.006,c,-1),b=vert(offset+width,y,-t*.12,.994,.006,c,-1);
    if(tailOffsets)tailOffsets.push(offset,offset);
    tailIndices.push(a,b);tailU.push(t,t);
    if(i){tri(a-2,b-2,a);tri(b-2,b,a);}
  }
  // Soft sprite only at tier 0; higher tiers add the small emissive centre, still inside this one geometry.
  quad([-.26,.26,0],[.26,.26,0],[.26,-.26,0],[-.26,-.26,0],white,1,true);
  if(tier>=1)quad([-.05,.05,0],[.05,.05,0],[.05,-.05,0],[-.05,-.05,0],white,2,true);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(p.map((_,i)=>i%3===2?1:0),3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  geometry.setAttribute('kiteGlow',new THREE.Float32BufferAttribute(glow,1));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const paperPoints=new Float32Array(d.outline.length*3);
  for(let i=0;i<d.outline.length;i++){
    const x=(d.outline[i][0]/512-.5)*d.size;paperPoints[i*3]=x;paperPoints[i*3+1]=(195-d.outline[i][1])/512*d.size;
    paperPoints[i*3+2]=tier===0&&!outline?0:.035*(1-Math.min(1,x*x/(d.size*d.size*.25)))+(d.paint==='leaf'?.04*Math.max(0,((195-d.outline[i][1])/512+.2)/.5)**2:0);
  }
  return {geometry,tailIndices,tailU,tailStart,tailLength:d.tail,paperPoints,tailOffsets,tailWidth:d.tailWidth};
}
export async function createKiteMesh(id,tier){
  // Resolve the fallback tint once and share it between the paper and ribbon.
  const itemColor=KITE_DESIGNS[id]?undefined:(await import('../shared/life2.js')).GEAR.kites.find(k=>k.id===id)?.color;
  const map=await skin(id,tier,itemColor),data=kiteGeometry(id,tier,false,itemColor),m=kiteMaterial(map,tier);
  m.tailAnchor.value=data.tailStart;
  const mesh=new THREE.Mesh(data.geometry,m.material);mesh.name='kite_sail_tail_lantern';mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;
  return {...data,...m,mesh,map};
}
// A small presentation floor for the own paper/spars; flight coordinates stay physical; the ribbon scales with its sail.
// @frame
export function kitePaperScale(projectedHeight,minimum){return Math.max(1,Math.min(1.45,minimum/Math.max(1,projectedHeight)));}
// @endframe
// A 20 CSS-pixel halo (28 at tier 0's coarse raster) keeps the warm diameter >=14 px.
// The distance term alone is only 6--10 px at 68 degrees on these viewports.
// @frame
export function kiteLanternScale(distance,fov,height,tier=1){
  return Math.max(1,(tier===0?56:40)*Math.tan(fov*Math.PI/360)*distance/(Math.max(1,height)*.52*Math.max(1,distance*.02)));
}
// @endframe
// @frame
export function animateKiteTail(kite,time,wind,reduced,distance=0){
  const a=kite.geometry.attributes.position.array;
  const strength=reduced?.3:Math.min(1,wind/7);
  for(let i=0;i<kite.tailIndices.length;i++){
    const t=kite.tailU[i],j=kite.tailIndices[i]*3;
    a[j]=(kite.tailOffsets?.[i]||0)+(i%2?1:-1)*(kite.tailWidth||.05)*Math.max(1,distance/20)+Math.sin(time*3-t*9)*.20*t*strength;
    a[j+1]=kite.tailStart-kite.tailLength*t+Math.sin(time*2-t*8)*.04*t*strength;
    a[j+2]=-t*.24+Math.cos(time*3.3-t*10)*.13*t*strength;
  }
  kite.geometry.attributes.position.needsUpdate=true;
}
// @endframe
export function createKiteString(capacity=32,segments=false){
  const points=new Float32Array(capacity*3),geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(points,3).setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.LineBasicMaterial({color:0xe9dbc0,transparent:true,opacity:.84,depthWrite:false});
  const line=segments?new THREE.LineSegments(geometry,material):new THREE.Line(geometry,material);
  line.name=segments?'kite_remote_strings':'kite_hand_string';line.frustumCulled=false;return {line,points,geometry,material};
}
const STRING_DAY=new THREE.Color('#e9dbc0'),STRING_LOW_DAY=new THREE.Color('#a89a80'),STRING_NIGHT=new THREE.Color('#6b6359');
// @frame
export function styleKiteString(material,night,tier,scale=1){
  material.color.lerpColors(tier<=1?STRING_LOW_DAY:STRING_DAY,STRING_NIGHT,night);
  material.opacity=scale*(tier<=1?.72+(.55*.6/.84-.72)*night:.84+(.55-.84)*night);
}
// @endframe
// @frame
export function updateKiteString(points,offset,hand,x,y,z,L,tension,segments=false){
  const sag=Math.max(.08,L*.045*(1-tension));
  for(let i=0;i<32;i++){
    const t=i/31,px=hand.x+(x-hand.x)*t,py=hand.y+(y-hand.y)*t-Math.sin(Math.PI*t)*sag,pz=hand.z+(z-hand.z)*t;
    if(segments){
      if(i>0){const j=offset+(i*2-1)*3;points[j]=px;points[j+1]=py;points[j+2]=pz;}
      if(i<31){const j=offset+i*6;points[j]=px;points[j+1]=py;points[j+2]=pz;}
    }else{const j=offset+i*3;points[j]=px;points[j+1]=py;points[j+2]=pz;}
  }
}
// @endframe
