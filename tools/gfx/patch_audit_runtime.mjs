// Serializable page-side entry: await page.evaluate(auditRuntime).
export async function auditRuntime(){
 const THREE=await import('/lib/three.module.js'),hp=window.__hp,materials=new Set(),scenes=new Set();
 for(const v of Object.values(hp||{})){if(v?.isScene)scenes.add(v);if(v&&typeof v==='object'&&v.scene?.isScene)scenes.add(v.scene);}
 for(const scene of scenes)scene.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)materials.add(m);for(const m of [o.customDepthMaterial,o.customDistanceMaterial])if(m)materials.add(m);});
 const map={MeshLambertMaterial:'lambert',MeshStandardMaterial:'standard',MeshPhysicalMaterial:'physical',MeshBasicMaterial:'basic',MeshPhongMaterial:'phong',MeshToonMaterial:'toon',MeshMatcapMaterial:'matcap',PointsMaterial:'points',SpriteMaterial:'sprite',MeshDepthMaterial:'depth',MeshDistanceMaterial:'distance',LineBasicMaterial:'basic',LineDashedMaterial:'dashed',MeshNormalMaterial:'normal'};
 const misses=[],errors=[],tested=[],original={replace:String.prototype.replace,replaceAll:String.prototype.replaceAll,push:Array.prototype.push,splice:Array.prototype.splice,slice:Array.prototype.slice};let current=null,arraySnapshots=null;
 const trackedPush=function(...items){if(current&&arraySnapshots&&this!==misses&&this!==errors&&this!==tested&&!arraySnapshots.has(this))arraySnapshots.set(this,original.slice.call(this));return original.push.apply(this,items);};
 function wrap(method){return function(target,...args){const text=String(this);let match=true;if(typeof target==='string')match=text.includes(target);else if(target instanceof RegExp)match=new RegExp(target.source,original.replace.call(target.flags,/[gy]/g,'')).test(text);
  if(!match&&current)misses.push({material:current.name,type:current.type,method,target:String(target),stack:new Error().stack});return original[method].call(this,target,...args);};}
 try{
  String.prototype.replace=wrap('replace');String.prototype.replaceAll=wrap('replaceAll');Array.prototype.push=trackedPush;
  for(const material of materials){
   if(!Object.hasOwn(material,'onBeforeCompile'))continue;
   const lib=material.isShaderMaterial?material:THREE.ShaderLib[map[material.type]]||(material.type==='MeshDistanceMaterial'?THREE.ShaderLib.distanceRGBA:null);
   if(!lib){errors.push({material:material.name,type:material.type,error:'unmapped material'});continue;}
   // Descriptor clone avoids Material.copy JSON-serializing userData textures.
   const clone=Object.create(Object.getPrototypeOf(material),Object.getOwnPropertyDescriptors(material));clone.userData={...material.userData};
   const beforeUser=material.userData,beforeKeys={...beforeUser};
   const shader={vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader,uniforms:THREE.UniformsUtils.clone(lib.uniforms||{})};
   arraySnapshots=new Map();current={name:material.name||material.uuid,type:material.type};
   try{material.onBeforeCompile.call(clone,shader,hp.renderer);tested.push({...current,vertexLength:shader.vertexShader.length,fragmentLength:shader.fragmentShader.length});}
   catch(e){errors.push({...current,error:String(e),stack:e.stack});}
   finally{current=null;for(const [array,values]of arraySnapshots)original.splice.call(array,0,array.length,...values);arraySnapshots=null;material.userData=beforeUser;for(const k of Object.keys(beforeUser))if(!Object.hasOwn(beforeKeys,k))delete beforeUser[k];Object.assign(beforeUser,beforeKeys);}
  }
 }finally{String.prototype.replace=original.replace;String.prototype.replaceAll=original.replaceAll;Array.prototype.push=original.push;}
 return {scenes:scenes.size,materials:materials.size,tested,misses,errors};
}
