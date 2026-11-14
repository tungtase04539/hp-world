// Node-only material identity probe, runnable against an archived base.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const defaultRoot = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
let serial = 0;
export async function buildFixture(root = defaultRoot, enabled = false) {
  const url = p => pathToFileURL(path.join(root,p)).href;
  const flagPath = path.join(root,'js/gfx/veg/gfx2.js');
  if (fs.existsSync(flagPath)) (await import(url('js/gfx/veg/gfx2.js'))).gfx2Override({veg:enabled,water:enabled,surfaces:enabled});
  const THREE = await import('three');
  
  const log = console.log, info = console.info;
  console.log = console.info = () => {};
  try {
  const trees = await import(url('js/trees.js') + '?xb6fixture=' + serial++);
  const scene = new THREE.Scene();
  for (const [sp,kind] of ['xacu','bang','phuong','sau','banglang','cau','catcut','da','non','topi','me','lop','co'].entries()) {
    trees.plant(kind, 6000 + sp*24, 6000, {exact:1, pit:0, median:1});
  }
  const handle = trees.buildTrees(scene,{R:10000,ROADS_DT:[],groundHeight:()=>2,facade:false});
  await handle.gfx2?.ready;
  const waterCode=fs.readFileSync(path.join(root,'js/water.js'),'utf8').replace("import { NIGHT_U } from './daynight.js';",'const NIGHT_U = { value: 0 };').replace(/from '(\.\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('js/water.js')).href+"'");
  const water = (await import('data:text/javascript;base64,'+Buffer.from(waterCode).toString('base64'))).makeWaterMaterial(4096,4096).mat;
  const road = (await import(url('js/roadtex.js'))).makeRoadMaterial(THREE,{size:16,worker:false});
  const ground = (await import(url('js/landuse.js'))).makeGroundSystem(THREE,{lite:true}).material();
  const near = scene.children.find(o=>o.name.startsWith('trees_') && !o.name.includes('far'));
  const far = scene.children.find(o=>o.name==='trees_far_imp');
  return {THREE,scene,handle, materials:[['tree',near.material,'lambert'],['depth',near.customDepthMaterial,'depth'],['impostor',far.material,'lambert'],['water',water,'standard'],['road',road,'phong'],['ground',ground,'lambert']]};
  } finally { console.log = log; console.info = info; }
}
export function compileMaterial(THREE, mat, type) {
  const lib=THREE.ShaderLib[type], sh={vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader,uniforms:THREE.UniformsUtils.clone(lib.uniforms)};
  mat.onBeforeCompile(sh,{capabilities:{isWebGL2:true}}); return sh;
}
export async function shaderHashes(root=defaultRoot, enabled=false) {
  const {THREE,materials}=await buildFixture(root,enabled);
  const hash=s=>createHash('sha256').update(s).digest('hex');
  return materials.map(([name,mat,type])=> {const sh=compileMaterial(THREE,mat,type);return {name,cacheKey:mat.customProgramCacheKey(),vsSha256:hash(sh.vertexShader),fsSha256:hash(sh.fragmentShader),uniformNames:Object.keys(sh.uniforms).sort()};});
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const i=process.argv.indexOf('--root'); const root=i<0?defaultRoot:path.resolve(process.argv[i+1]);
  console.log(JSON.stringify(await shaderHashes(root,process.argv.includes('--on')),null,2));
}
