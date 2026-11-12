import * as THREE from 'three';

// Local copy of js/warmup.js withWarmRandom: this module must import no game
// modules, so the sky stack stays import-inert (XB4a).
function withWarmRandom(random,fn) {
  const previous=Math.random;
  try { Math.random=random;return fn(); }
  finally { Math.random=previous; }
}

const registry=new Map();
/** Factories run once; their material stays owned by the registry until removal.
 * Passing a material leaves ownership with its caller. Warming disposes only
 * temporary meshes/geometries, so a last-owner disposal cannot evict a shader. */
export function registerWarm({id,material=undefined,object,factory,targets=['scene'],profiles,random}={}) {
  material??=object?.material;
  if(!id||(!material&&!factory))throw Error('Warm entry needs id and material/factory');
  if(targets.some(t=>!['scene','post','screen'].includes(t)))throw Error('Unknown warm target');
  if(registry.has(id))throw Error(`Warm id already registered: ${id}`);
  const entry={id,material,object,factory,targets:[...targets],profiles:profiles?[...profiles]:null,random,owned:false};registry.set(id,entry);
  return ()=>{if(registry.get(id)!==entry)return;if(entry.owned)entry.material?.dispose();registry.delete(id);};
}
export function listWarm(){return [...registry.values()].map(({id,material,targets,profiles})=>({id,material,targets:[...targets],profiles}));}
/** The core's night-only bloom does not execute during the daylight loading
 * render. Register its actual materials, including every blur define variant,
 * rather than relying on the separately bounded world warm-up finishing it. */
export function registerBloomWarm({id,bloomPass,profiles=['T3','T2']}={}) {
  if(!bloomPass)return ()=>{};
  const materials=[['highpass',bloomPass.materialHighPassFilter],
    ...(bloomPass.separableBlurMaterials??[]).map((material,i)=>[`blur${i}`,material]),
    ['composite',bloomPass.compositeMaterial],['blend',bloomPass.blendMaterial]];
  const remove=[];
  try {
    for(const [key,material] of materials)if(material)remove.push(registerWarm({id:`${id}.${key}`,material,targets:['post'],profiles}));
  } catch(error) { for(const dispose of remove)dispose();throw error; }
  return ()=>{for(const dispose of remove)dispose();};
}
export async function warmAll(renderer,camera,{sceneRT=null,postRT=null,profile,lightingScene=null}={}) {
  const previous=renderer.getRenderTarget(),target={scene:sceneRT,post:postRT,screen:null},done=[];
  try {
    for(const entry of registry.values()) {
      if(entry.profiles&&profile&&!entry.profiles.includes(typeof profile==='string'?profile:profile.id))continue;
      if(!entry.material){entry.material=entry.factory();entry.owned=true;}
      for(const kind of entry.targets) {
        const sync=fn=>entry.random?withWarmRandom(entry.random,fn):fn(),geometry=sync(()=>new THREE.BufferGeometry());
        geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0],3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
        if(kind==='scene')geometry.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1],3));
        // Preserve skinning, morphs, instancing and the owner's custom vertex
        // attributes. A plain quad silently warms a different NPC program.
        const scene=sync(()=>new THREE.Scene()),mesh=sync(()=>entry.object?entry.object.clone(false):new THREE.Mesh(geometry,entry.material));
        mesh.material=entry.material;mesh.visible=true;mesh.frustumCulled=false;scene.add(mesh);
        try {
          renderer.setRenderTarget(target[kind]);
          // Scene materials inherit the world's lights/fog. Fullscreen post
          // meshes render in isolation, so their cache keys need an empty scene.
          // The packed shadow cache draws an unlit scene. Its retained depth
          // owners must use that same light/fog layout, even on the scene RT.
          const depth=[entry.material].flat().every(m=>m?.isMeshDepthMaterial);
          if(!depth&&(kind==='scene'||entry.object)&&lightingScene)await renderer.compileAsync(scene,camera,lightingScene);
          else await renderer.compileAsync(scene,camera);
          done.push({id:entry.id,target:kind});
        } finally { scene.remove(mesh);geometry.dispose(); }
      }
    }
  } finally { renderer.setRenderTarget(previous); }
  return done;
}
function programs(renderer) {
  return (renderer.info.programs??[]).map(p=>({id:p.id,name:p.name??'',cacheKey:p.cacheKey??String(p.id)}));
}
const journals=new WeakMap();
// Synchronous SHA-256 keeps each event complete, including non-ASCII owner keys.
function cacheKeySha256(value) {
  const input=new TextEncoder().encode(value),size=Math.ceil((input.length+9)/64)*64,bytes=new Uint8Array(size),view=new DataView(bytes.buffer),h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const k=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2],rot=(x,n)=>(x>>>n)|(x<<(32-n)),w=new Uint32Array(64);
  bytes.set(input);bytes[input.length]=128;view.setUint32(size-8,Math.floor(input.length/536870912));view.setUint32(size-4,input.length*8);
  for(let offset=0;offset<size;offset+=64){for(let i=0;i<64;i++)w[i]=i<16?view.getUint32(offset+i*4):w[i-16]+(rot(w[i-15],7)^rot(w[i-15],18)^(w[i-15]>>>3))+w[i-7]+(rot(w[i-2],17)^rot(w[i-2],19)^(w[i-2]>>>10));
    let [a,b,c,d,e,f,g,j]=h;for(let i=0;i<64;i++){const t=j+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+k[i]+w[i],u=(rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c));j=g;g=f;f=e;e=(d+t)|0;d=c;c=b;b=a;a=(t+u)|0;}[a,b,c,d,e,f,g,j].forEach((v,i)=>{h[i]=(h[i]+v)>>>0;});}
  return h.map(v=>v.toString(16).padStart(8,'0')).join('');
}
export function programJournal(renderer,{now=()=>performance.now()}={}) {
  if(journals.has(renderer))return journals.get(renderer);
  const list=renderer.info.programs,entries=[],marks=new Map(),keys=new Map(),descriptors=Object.fromEntries(['push','pop'].map(k=>[k,Object.getOwnPropertyDescriptor(list,k)])),push=list.push,pop=list.pop;
  let known=new Set(list);
  const record=(p,phase)=>{const key=p.cacheKey??String(p.id);if(!keys.has(key))keys.set(key,cacheKeySha256(key));entries.push({at:now(),frame:renderer.info.render?.frame??null,id:p.id,name:p.name??'',cacheKeySha256:keys.get(key),phase,count:list.length});};
  function pushed(...values){const count=push.apply(this,values);if(this===list)for(const p of values){known.add(p);record(p,'create');}return count;}
  function popped(){const value=pop.call(this);if(this===list){const next=new Set(list);for(const p of known)if(!next.has(p))record(p,'release');known=next;}return value;}
  Object.defineProperties(list,{push:{configurable:true,writable:true,value:pushed},pop:{configurable:true,writable:true,value:popped}});
  const api={mark(label){marks.set(label,entries.length);},events(from){let rows=entries;if(typeof from==='string'){if(!marks.has(from))throw Error('Unknown program journal mark: '+from);rows=rows.slice(marks.get(from));}else if(from){if(!Number.isFinite(from.sinceMs))throw TypeError('Invalid journal sinceMs');rows=rows.filter(e=>e.at>=from.sinceMs);}return rows.map(e=>({...e}));},
    dispose(){if(journals.get(renderer)!==api)return;for(const [key,fn]of [['push',pushed],['pop',popped]])if(list[key]===fn){if(descriptors[key])Object.defineProperty(list,key,descriptors[key]);else delete list[key];}journals.delete(renderer);}};
  journals.set(renderer,api);return api;
}
export function warmupAPI(renderer) {
  return {list:listWarm,journal:programJournal(renderer),snapshot(){const list=programs(renderer);return {count:list.length,cacheKeys:list.map(p=>p.cacheKey),programs:list};},
    since(snap){const old=new Set(snap.cacheKeys??snap.programs?.map(p=>p.cacheKey)??[]);return programs(renderer).filter(p=>!old.has(p.cacheKey));}};
}
