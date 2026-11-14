import fs from 'node:fs';
import { rigIdentity } from '../../npc4_lite_geom.mjs';
import { replaceImages } from '../../lib/glb_io.mjs';
const rename = JSON.parse(fs.readFileSync(new URL('./clip_names.json', import.meta.url), 'utf8'));
export const CLIPS = Object.freeze(['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand']);
export function clipRole(name) {
  const key = String(name).replace(/^Armature\|/, '').replace(/\|baselayer$/, '');
  for (const prefix of Object.keys(rename).sort((a,b) => b.length-a.length || (a<b?-1:1))) if (key.startsWith(prefix)) return rename[prefix];
  throw Error('NQOC_CLIP_UNMAPPED ' + name);
}
export function renameClips(json) {
  const clips = json.animations ?? [];
  for (const a of clips) a.name = CLIPS.includes(a.name) ? a.name : clipRole(a.name);
  if (clips.length !== 8 || new Set(clips.map(a => a.name)).size !== 8 || CLIPS.some(n => !clips.some(a => a.name === n)))
    throw Error('NQOC_CLIP_UNMAPPED missing/duplicate ' + clips.map(a => a.name).join(','));
  return json;
}
export function inPlaceValues(values) {
  if (!values.length || values.length % 3 || Array.from(values).some(v=>!Number.isFinite(v))) throw Error('NQOC in-place requires finite VEC3 samples');
  const out = values.slice();
  for (let i=0;i<out.length;i+=3) { out[i]=values[0];out[i+2]=values[2]; }
  return out;
}
export function freezeLocomotion(glb) {
  const out = {json:structuredClone(glb.json),bin:Buffer.from(glb.bin)};
  renameClips(out.json);
  for (const animation of out.json.animations.filter(a=>['Walk','Run'].includes(a.name))) {
    const channels=animation.channels.filter(c=>c.target.path==='translation' && out.json.nodes[c.target.node]?.name==='Hips');
    if(channels.length!==1)throw Error('NQOC Hips translation channel missing/duplicate '+animation.name);
    for(const channel of channels){
      const sampler=animation.samplers[channel.sampler],a=out.json.accessors[sampler.output],view=out.json.bufferViews[a.bufferView];
      if(a.componentType!==5126 || a.type!=='VEC3' || a.sparse || view.extensions || (sampler.interpolation??'LINEAR')==='CUBICSPLINE')throw Error('NQOC unsupported Hips sampler');
      const start=(view.byteOffset??0)+(a.byteOffset??0),stride=view.byteStride??12,values=[];
      for(let i=0;i<a.count;i++)for(let k=0;k<3;k++)values.push(out.bin.readFloatLE(start+i*stride+k*4));
      const fixed=inPlaceValues(values);
      for(let i=0;i<a.count;i++)for(let k=0;k<3;k++)out.bin.writeFloatLE(fixed[i*3+k],start+i*stride+k*4);
      for(const bound of ['min','max'])if(a[bound]){a[bound][0]=fixed[0];a[bound][2]=fixed[2];}
    }
  }
  return out;
}
export async function spliceImages(glb, replacements) {
  const out=replaceImages(glb,replacements);await rigIdentity(glb,out);return out;
}
// Catch an exporter-added leading frame or a rounded/truncated clip endpoint.
export function assertClipTiming(source,output,tolerance=1e-5){
  for(const name of CLIPS)if(!Number.isFinite(source[name])||!Number.isFinite(output[name])||source[name]<=0||Math.abs(source[name]-output[name])>tolerance)throw Error('NQOC_CLIP_TIMING '+name+' source='+source[name]+' output='+output[name]);
  return{source,output,tolerance,pass:true};
}
