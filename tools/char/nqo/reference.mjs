import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { readGlb, writeGlb, align4 } from '../../lib/glb_io.mjs';
import { encodeAccessor } from '../../npc4_lite_geom.mjs';
import { loadRig } from '../../npcm/clipbank.mjs';
import { freezeLocomotion, CLIPS } from './core.mjs';
import { motionMetrics } from './motion.mjs';
import { runtimeMotionMetrics, runtimePolicy } from './runtime_motion.mjs';
import { jsonBytes, sha256 } from './bundle.mjs';
const {restCompensateClip}=await import('../../../js/npcm/retarget.js');
export function withClips(input,clips){
  const out={json:structuredClone(input.json),bin:Buffer.from(input.bin)},g=out.json;
  const add=(values,type)=>{const encoded=encodeAccessor(values,type,5126),offset=align4(out.bin.length),view=g.bufferViews.length;out.bin=Buffer.concat([out.bin,Buffer.alloc(offset-out.bin.length),encoded.bytes]);g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:encoded.bytes.length});const id=g.accessors.length;g.accessors.push({...encoded.accessor,bufferView:view});return id;};
  g.animations=clips.map(clip=>{const a={name:clip.name,channels:[],samplers:[]};for(const track of clip.tracks){const match=/^(.*)\.(quaternion|position|scale)$/.exec(track.name),node=g.nodes.findIndex(n=>n.name===match?.[1]),property={quaternion:'rotation',position:'translation',scale:'scale'}[match?.[2]];if(node<0||!property)throw Error('NQOCFU reference track '+track.name);const input=add(track.times,'SCALAR'),output=add(track.values,property==='rotation'?'VEC4':'VEC3');a.channels.push({sampler:a.samplers.length,target:{node,path:property}});a.samplers.push({input,output,interpolation:'LINEAR'});}return a;});g.buffers[0].byteLength=out.bin.length;return out;
}
export async function buildReference(out){
  const stage=JSON.parse(await fs.readFile(path.join(out,'stage.json'))),root=new URL('../../../',import.meta.url),dir=path.join(out,'reference');await fs.mkdir(dir,{recursive:true});
  const result={schema:'hp.nqocfu-reference/1',sourcePin:stage.inputs.sourcePin,policy:runtimePolicy,method:'same Meshy action IDs from P1/P2 on shipped N1 skeleton/mesh via existing world-rest swing-twist compensation; shipped clips measured separately',shippedClipCaveat:'N1 Walk/Idle/Run/Phone include prime clips (GENDER_V2.md, WALK_V3.md); shipped role names do not prove catalog action IDs',files:[]};
  for(const gender of ['male','female']){
    const donorEntry=stage.entries.find(e=>e.id===(gender==='male'?'P1':'P2')),donorBytes=await fs.readFile(path.join(stage.paths.input,donorEntry.tag,'anim.glb')),donor=loadRig(writeGlb(freezeLocomotion(readGlb(donorBytes))));
    for(const tier of ['full','lite']){
      const asset=(tier==='full'?'assets/':'assets_lite/')+(gender==='male'?'N1_Nam.glb':'N1_Nu.glb'),bytes=execFileSync('git',['show',stage.inputs.sourcePin+':'+asset],{cwd:root,timeout:60000,maxBuffer:64*1048576}),target=loadRig(bytes),glb=readGlb(bytes);
      const clips=CLIPS.map(name=>restCompensateClip(donor.clips.find(c=>c.name===name),donor.rest,target.rest)),control=withClips(glb,clips),controlBytes=writeGlb(control),name=`same_actions_${gender}_${tier}.glb`;
      await fs.writeFile(path.join(dir,name),controlBytes);
      const absolute=await motionMetrics(controlBytes,control),measured=await runtimeMotionMetrics(control),shipped=await runtimeMotionMetrics(glb,{only:CLIPS});
      result.files.push({gender,tier,asset,sha256:sha256(bytes),actionDonor:{tag:donorEntry.tag,sha256:sha256(donorBytes),actionIds:donorEntry.actionIds},control:{file:name,sha256:sha256(controlBytes)},absolute:absolute.motion,motion:measured.motion,shipped:shipped.motion});
      console.log('NQOCFU_N1 '+gender+' '+tier+' sameActions=8 shipped=8 sha256='+sha256(bytes).slice(0,12));
    }
  }
  await fs.writeFile(path.join(out,'motion_reference.json'),jsonBytes(result));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const i=process.argv.indexOf('--out');if(i<0)throw Error('--out required');await buildReference(path.resolve(process.argv[i+1]));}
