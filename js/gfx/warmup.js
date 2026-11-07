import * as THREE from 'three';

const registry=new Map();
/** Factories run once; their material stays owned by the registry until removal.
 * Passing a material leaves ownership with its caller. Warming disposes only
 * temporary meshes/geometries, so a last-owner disposal cannot evict a shader. */
export function registerWarm({id,material=undefined,object,factory,targets=['scene'],profiles}={}) {
  material??=object?.material;
  if(!id||(!material&&!factory))throw Error('Warm entry needs id and material/factory');
  if(targets.some(t=>!['scene','post','screen'].includes(t)))throw Error('Unknown warm target');
  if(registry.has(id))throw Error(`Warm id already registered: ${id}`);
  const entry={id,material,object,factory,targets:[...targets],profiles:profiles?[...profiles]:null,owned:false};registry.set(id,entry);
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
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0],3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
        if(kind==='scene')geometry.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1],3));
        // Preserve skinning, morphs, instancing and the owner's custom vertex
        // attributes. A plain quad silently warms a different NPC program.
        const scene=new THREE.Scene(),mesh=entry.object?entry.object.clone(false):new THREE.Mesh(geometry,entry.material);
        mesh.material=entry.material;mesh.visible=true;mesh.frustumCulled=false;scene.add(mesh);
        try {
          renderer.setRenderTarget(target[kind]);
          // Scene materials inherit the world's lights/fog. Fullscreen post
          // meshes render in isolation, so their cache keys need an empty scene.
          if((kind==='scene'||entry.object)&&lightingScene)await renderer.compileAsync(scene,camera,lightingScene);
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
export function warmupAPI(renderer) {
  return {list:listWarm,snapshot(){const list=programs(renderer);return {count:list.length,cacheKeys:list.map(p=>p.cacheKey),programs:list};},
    since(snap){const old=new Set(snap.cacheKeys??snap.programs?.map(p=>p.cacheKey)??[]);return programs(renderer).filter(p=>!old.has(p.cacheKey));}};
}
