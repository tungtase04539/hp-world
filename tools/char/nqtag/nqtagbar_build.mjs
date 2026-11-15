import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {facts16,ustar,untar} from '../nqocq2/bundle.mjs';
import {GLB_PART_BYTES,joinGlbParts} from '../../../js/glbparts.js';
import {ASSET_PARENT,SOURCE_HASHES,sha256,makePlain,albedo} from './nqtagplain.mjs';
import {prepareBar,makeBar,auditBar} from './nqtagbar.mjs';
const json=v=>JSON.stringify(v,null,2)+'\n';

export async function buildBar(out){
  out=path.resolve(out);const rows=[],files=new Map(),sharp=getSharp();let frame;
  await fs.mkdir(out,{recursive:true});
  const measure=JSON.parse(await fs.readFile(path.join(out,'../concept_measure.json'),'utf8'));
  assert.deepEqual([measure.target.widthCm,measure.target.heightCm,measure.target.centreLeftCm,measure.target.topBelowLapelCm],[7.2,1.95,7.3,3.5]);
  for(const[name,expected]of Object.entries(SOURCE_HASHES)){
    const before=execFileSync('git',['show',ASSET_PARENT+':'+name],{timeout:60000,maxBuffer:64*1048576});assert.equal(sha256(before),expected);
    const p=await prepareBar(before,{frame});frame??=p.frame;
    const candidate=await makeBar(before,p),repeat=await makeBar(before,p);assert(candidate.equals(repeat),'fresh encodes differ');
    const{diff,report}=await auditBar(before,candidate,p),validation=facts16(candidate,name),tier=name.startsWith('assets_lite')?1:3;
    const plain=await makePlain(before,p),art=path.join(out,'pixels','T'+tier);await fs.mkdir(art,{recursive:true});
    for(const[phase,bytes]of [['before',before],['candidate',candidate],['plain-control',plain]]){
      const dest=path.join(out,phase,name);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);
    }
    const ghost=Uint8Array.from(p.repair,(v,i)=>Number(v&&!p.support[i]));
    // The ring is adjacent real blouse in posed space, excluding lapels/bar.
    const ring=new Uint8Array(p.core.length);
    for(let i=0;i<ring.length;i++)if(p.anatomy.island[i]&&p.chest[i]&&p.anatomy.z[i]>.02&&p.anatomy.nz[i]>.1&&!p.repair[i]&&!p.support[i]&&
      p.posed.y[i]<p.frame.lapelTip[1]-.007&&Math.abs(p.posed.x[i]-p.metadata.centre[0])<.082&&Math.abs(p.posed.y[i]-p.metadata.centre[1])<.060)ring[i]=1;
    const blouse=new Uint8Array(p.core.length),collar=new Uint8Array(p.core.length);
    for(let i=0;i<blouse.length;i++)if(p.anatomy.island[i]&&p.anatomy.z[i]>.02&&p.anatomy.skin[i]<.1){
      const rgb=p.rgba.subarray(i*4,i*4+3),neutral=Math.min(...rgb)>175&&Math.max(...rgb)-Math.min(...rgb)<24;
      if(p.chest[i]&&(neutral||p.repair[i])&&!p.support[i])blouse[i]=1;
      if(!p.repair[i]&&p.anatomy.arm[i]<.3&&p.posed.y[i]>p.frame.lapelTip[1]-.020&&rgb[0]<145&&rgb[1]<150&&rgb[2]>rgb[1]+9)collar[i]=1;
    }
    for(const[key,mask]of Object.entries({core:p.bar,support:p.support,coverage:p.coverage,old:p.repair,ghost,ring,blouse,collar,patch:p.mask,diff})){
      await fs.writeFile(path.join(art,key+'.bin'),mask);const rgba=Buffer.alloc(mask.length*4);
      for(let i=0;i<mask.length;i++){const v=key==='coverage'?mask[i]:mask[i]?255:0;rgba.set([v,v,v,255],i*4);}
      await sharp(rgba,{raw:{width:p.width,height:p.height,channels:4}}).png().toFile(path.join(art,key+'.png'));
    }
    const after=await albedo(candidate);
    for(const[key,rgba]of [['before',p.rgba],['after',after.rgba],['clean',p.clean]])await sharp(rgba,{raw:{width:p.width,height:p.height,channels:4}}).png().toFile(path.join(art,key+'_albedo.png'));
    const parts=[];
    if(tier===3){for(let start=0,i=0;start<candidate.length;start+=GLB_PART_BYTES,i++){
      const b=candidate.subarray(start,Math.min(start+GLB_PART_BYTES,candidate.length)),relative=name+'.part'+i,dest=path.join(out,'parts',relative);
      await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,b);parts.push({path:relative,bytes:b.length,sha256:sha256(b)});
    }
    const buffers=await Promise.all(parts.map(async r=>{const b=await fs.readFile(path.join(out,'parts',r.path));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);}));
    const joined=Buffer.from(joinGlbParts(buffers));
    assert(joined.equals(candidate),'parts do not reproduce joined GLB');}
    const row={path:name,tier,bytes:candidate.length,...report,validation,deterministicRepeat:sha256(repeat),parts,partBytes:GLB_PART_BYTES,joinedPartsSha256:parts.length?sha256(candidate):null};
    rows.push(row);files.set(name,candidate);await fs.writeFile(path.join(art,'audit.json'),json(row));
    console.log('NQTAGBAR_BUILD T'+tier+' '+JSON.stringify({navy:p.navy,frame:p.frame,components:report.components,oldNavy:report.oldNavyRemaining,repair:report.repairPixels,extraOldPixels:report.extraOldPixels}));
  }
  assert.deepEqual(rows[0].frame,rows[1].frame,'full/lite physical frame differs');
  const manifest={schema:'hp.nqtagbar/1',sourceParent:ASSET_PARENT,conceptMeasureSha256:sha256(Buffer.from(json(measure))),files:rows,publication:'local review candidate; no publish or asset repin'};
  files.set('NQTAGPLAINB_MANIFEST.json',Buffer.from(json(manifest)));const tar=ustar(files),unpacked=untar(tar);
  for(const[name,b]of files)assert(unpacked.get(name).equals(b));
  await fs.writeFile(path.join(out,'candidate.tar'),tar);await fs.writeFile(path.join(out,'manifest.json'),json({...manifest,tarSha256:sha256(tar)}));return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){assert.equal(process.argv[2],'--out');await buildBar(process.argv[3]);}
