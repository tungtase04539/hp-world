import * as THREE from 'three';
import { FOOD_PROFILES, foodSegments, foodBatch, foodColour, ownFoodObject, foodError } from './servings.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const steamCounts=Object.freeze({T3:8,T2:6,T2M:4,T1:2,T0:0});
const stageWords={rieu:{duc:'Cloudy',sui:'Bubbling',ket:'Curdling',noi_tang:'Floating curds',vo_tang:'Broken curds'},phin:{kho:'Dry',u:'Blooming',no:'Swollen',che:'Fill',giot:'Dripping',xong:'Done'}};
const rampWords={FRY:{0:'White',0.35:'Pale gold',0.8:'Golden',1:'Dark',1.15:'Burnt'},GRILL:{0:'Raw',0.5:'Golden',0.85:'Crisp',1.1:'Burnt'}};
const timerWords={cooking:{vi:'Đang nấu',en:'Cooking'},done:{vi:'Vừa chín',en:'Just cooked'},over:{vi:'Quá lửa',en:'Overcooked'}};

export function rampState(input) {
  const {ramp,progress,look,lang='vi'}=input||{};
  const r=look?.ramps&&Object.hasOwn(look.ramps,ramp)?look.ramps[ramp]:null;
  if(!r||!Number.isFinite(progress))return foodError('invalid_ramp');
  if(!r.keys)return Object.freeze({ok:true,word:(progress<1?timerWords.cooking:progress===1?timerWords.done:timerWords.over)[lang==='en'?'en':'vi'],shape:progress===1?'check-disc':progress>1?'cross':'ring',progress:Math.max(0,progress),look:r.look,over:r.over});
  const keys=r.keys,p=clamp(progress,keys[0][0],keys.at(-1)[0]);
  let index=0;for(let i=0;i<keys.length;i++)if(p>=keys[i][0])index=i;
  const a=keys[index],b=keys[Math.min(index+1,keys.length-1)],t=b[0]===a[0]?0:(p-a[0])/(b[0]-a[0]);
  const colour=new THREE.Color(foodColour(a[1],look)).lerp(new THREE.Color(foodColour(b[1],look)),t);
  const target=p>=r.target[0]&&p<=r.target[1];
  return Object.freeze({ok:true,word:lang==='en'&&Object.hasOwn(rampWords,ramp)?rampWords[ramp][a[0]]??a[2]:a[2],shape:target?'check-disc':index===keys.length-1?'cross':'ring',colour:'#'+colour.getHexString(),progress:p,target,smoke:p>=r.smokeFrom,
    roughness:target?r.rough[1]:p>r.target[1]?r.rough[2]:r.rough[0]});
}

export function stageModel(input) {
  const {kind,stageId,look,lang='vi'}=input||{};
  if(kind==='rieu'){
    const s=Array.isArray(look?.rieu?.stages)?look.rieu.stages.find(s=>s.id===stageId):null;
    return s?Object.freeze({ok:true,id:s.id,word:lang==='en'&&Object.hasOwn(stageWords.rieu,s.id)?stageWords.rieu[s.id]:s.vi,glyph:s.glyph,shape:s.target?'check-disc':s.id==='vo_tang'?'cross':'ring',target:!!s.target}):foodError('unknown_stage');
  }
  const s=kind==='phin'&&Array.isArray(look?.phin?.stages)?look.phin.stages.find(s=>s[0]===stageId):null;
  return s?Object.freeze({ok:true,id:s[0],word:lang==='en'&&Object.hasOwn(stageWords.phin,s[0])?stageWords.phin[s[0]]:s[1],description:s[2],glyph:'fd-drip-drop',shape:s[0]==='xong'?'check-disc':s[0]==='giot'?'chevrons':'ring'}):foodError('unknown_stage');
}

// These five deterministic rasters contain no text, fonts, fetched assets or
// random source. A supplied DOM canvas is used by the browser host; headless
// geometry tests use the identical RGBA bytes through DataTexture.
function surfacePixels(size,index,look) {
  const data=new Uint8Array(size*size*4),base=new THREE.Color(look.tokens['fd.nuoc_cua']);
  const curd=new THREE.Color(look.tokens['fd.rieu']),dark=new THREE.Color(look.tokens['fd.rieu_dark']);
  // setRGB inputs below are byte sRGB, independent of the scene colour space.
  const rgb=c=>{const v=c.clone().convertLinearToSRGB();return [v.r*255,v.g*255,v.b*255];};
  const broth=rgb(base),cream=rgb(curd),edge=rgb(dark);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const nx=(x+.5)/size*2-1,nz=(y+.5)/size*2-1,r=Math.hypot(nx,nz),noise=(Math.sin(x*12.9898+y*78.233)*43758.5453)%1;
    let c=[...broth];
    const ring=Math.abs(r-0.91)<0.024;
    if(index===0&&ring)c=c.map(v=>v*0.85+34);
    if(index===1){const bubbles=Math.sin(x*0.37)*Math.cos(y*0.43);if(r>.62&&bubbles>.80)c=[235,210,158];else c=c.map(v=>v*(0.94+noise*0.04));}
    if(index===2){const cell=Math.sin(Math.floor(x/4)*12.3+Math.floor(y/4)*4.5);if(cell>.60)c=cream;}
    if(index===3){
      c=c.map(v=>v*0.91);
      for(let i=0;i<4;i++){
        const a=i*2.399,cx=Math.cos(a)*0.38,cy=Math.sin(a)*0.38,d=Math.hypot((nx-cx)/0.43,(nz-cy)/0.29);
        if(d<1)c=d>0.82?edge:cream.map(v=>v*(0.97+noise*0.08));
      }
    }
    if(index===4){c=c.map(v=>v*0.94);if(Math.sin(Math.floor(x/5)*9.1+Math.floor(y/5)*21.7)>.40)c=cream.map(v=>v*0.88);}
    const at=(y*size+x)*4;data[at]=clamp(c[0],0,255);data[at+1]=clamp(c[1],0,255);data[at+2]=clamp(c[2],0,255);data[at+3]=255;
  }
  return data;
}

export function buildRieuSurface(input) {
  const {look,profile,canvasFactory,reducedMotion=false}=input||{};
  if(!FOOD_PROFILES.includes(profile)||!look?.tokens||!Array.isArray(look?.rieu?.stages)||look.rieu.stages.length!==5)return foodError('invalid_rieu_surface');
  const size=profile==='T1'||profile==='T0'?128:256,pixels=[],textures=[],geometries=[],materials=[];
  for(let i=0;i<5;i++){
    const data=surfacePixels(size,i,look);pixels.push(data);
    let texture;
    const canvas=canvasFactory?.(size,size),ctx=canvas?.getContext?.('2d');
    if(ctx?.createImageData&&ctx?.putImageData){
      canvas.width=size;canvas.height=size;const image=ctx.createImageData(size,size);image.data.set(data);ctx.putImageData(image,0,0);texture=new THREE.CanvasTexture(canvas);
    }else texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
    texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;textures.push(texture);
  }
  const uniforms={surfaceA:{value:textures[0]},surfaceB:{value:textures[0]},blend:{value:1}};
  const material=new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,
    vertexShader:'varying vec2 foodUv; void main(){ foodUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:'uniform sampler2D surfaceA; uniform sampler2D surfaceB; uniform float blend; varying vec2 foodUv; void main(){ gl_FragColor=mix(texture2D(surfaceA,foodUv),texture2D(surfaceB,foodUv),blend); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }'.replace('; #include',';\n #include')});
  const geometry=new THREE.CircleGeometry(0.235,foodSegments(profile));geometry.rotateX(-Math.PI/2);
  const object=new THREE.Group(),mesh=new THREE.Mesh(geometry,material);mesh.name='food-rieu-surface';object.add(mesh);geometries.push(geometry);materials.push(material);
  let raftMesh=null;
  if(['T3','T2','T2M'].includes(profile)){
    const b=foodBatch();for(let i=0;i<4;i++){const a=i*2.399;b.blob([0.045,0.010,0.030],[Math.cos(a)*0.09,0.006,Math.sin(a)*0.09],look.tokens['fd.rieu'],6);}
    const g=b.finish(),m=new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false});raftMesh=new THREE.Mesh(g,m);raftMesh.visible=false;object.add(raftMesh);geometries.push(g);materials.push(m);
  }
  let current=0,previous=0,started=0,instant=reducedMotion,dead=false;
  const owned=ownFoodObject(object,{geometries,materials,textures},{profile});
  const dispose=owned.dispose;
  return {...owned,stagePixels(id){const i=look.rieu.stages.findIndex(s=>s.id===id);return i<0?new Uint8Array():pixels[i].slice();},
    setStage(id,nowMs,cut=instant){
      const next=look.rieu.stages.findIndex(s=>s.id===id);if(dead||next<0||!Number.isFinite(nowMs))return false;
      if(next!==current){previous=current;current=next;started=nowMs;uniforms.surfaceA.value=textures[previous];uniforms.surfaceB.value=textures[current];}
      instant=!!cut;return true;
    },
    update(nowMs){
      if(dead||!Number.isFinite(nowMs))return;
      const t=instant?1:clamp((nowMs-started)/300,0,1);uniforms.blend.value=t;
      if(raftMesh){const opacity=(previous===3?1-t:0)+(current===3?t:0);raftMesh.visible=opacity>0;raftMesh.material.opacity=opacity;}
    },
    dispose(){if(dead)return;dead=true;dispose();pixels.length=0;}
  };
}

export function buildSteam(input) {
  const {profile,look,count=1,reducedMotion=false}=input||{};
  if(!FOOD_PROFILES.includes(profile)||!look?.tokens)return foodError('invalid_steam');
  const particles=Math.max(0,Math.min(reducedMotion?8:160,Math.floor(Number.isFinite(count)?count:0)*steamCounts[profile]));
  const object=new THREE.Group();if(!particles)return {...ownFoodObject(object,{geometries:[],materials:[],textures:[]},{stats:{calls:0,triangles:0,textureBytes:0,particles:0,lights:0}}),update(){},setSources(){}};
  const positions=new Float32Array(particles*3),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{foodSteam:{value:new THREE.Color(look.tokens['fd.steam'])}},
    vertexShader:'void main(){vec4 p=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(0.016*300.0/max(0.1,-p.z),2.0,12.0);gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform vec3 foodSteam;void main(){float d=length(gl_PointCoord-vec2(0.5));if(d>0.5)discard;gl_FragColor=vec4(foodSteam,(0.5-d)*0.36);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }'});
  const points=new THREE.Points(geometry,material);points.frustumCulled=false;object.add(points);
  let dead=false,sources=[{x:0,y:0,z:0}];const owned=ownFoodObject(object,{geometries:[geometry],materials:[material],textures:[]},{stats:{calls:1,triangles:0,textureBytes:0,particles,lights:0}}),dispose=owned.dispose;
  return {...owned,setSources(value){if(Array.isArray(value)&&value.length)sources=value.slice(0,5).map(s=>({x:s.x||0,y:s.y||0,z:s.z||0}));},update(nowMs){if(dead||!Number.isFinite(nowMs))return;for(let i=0;i<particles;i++){const s=sources[Math.floor(i/Math.max(1,steamCounts[profile]))%sources.length],t=reducedMotion?0.45:((nowMs/2400+i*0.137)%1+1)%1;positions[i*3]=s.x+Math.sin(i*2.399)*(0.015+t*0.018);positions[i*3+1]=s.y+0.04+t*0.13;positions[i*3+2]=s.z+Math.cos(i*2.399)*(0.015+t*0.018);}geometry.attributes.position.needsUpdate=true;},dispose(){if(dead)return;dead=true;dispose();}};
}
