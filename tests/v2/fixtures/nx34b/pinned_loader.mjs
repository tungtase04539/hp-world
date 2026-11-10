import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../../../../',import.meta.url);
const originals=new Set(['js/vehicles.js','js/v2/vehicle_kit.js','js/v2/integration/world.js']);
// Load the actual pinned Git source at its original URL so all relative imports
// and real Three code are identical. Only used by the explicit base comparison.
export async function load(url,context,next){
  const relative=url.startsWith(root.href)?new URL(url).pathname.slice(root.pathname.length):'';
  if(!originals.has(relative))return next(url,context);
  const result=spawnSync('git',['show','60351fe1b63ffe550d243cd8e40ca925f8bc1599:'+relative],
    {cwd:fileURLToPath(root),encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
  if(result.status!==0)throw Error('Pinned source unavailable: '+relative+': '+result.stderr);
  return {format:'module',source:result.stdout,shortCircuit:true};
}
