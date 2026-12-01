// Core-set audit for the XD2 tube_old whole-building LOD1 triangle rule.
// It is deliberately an offline command: the game never imports this file.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {coreInputs} from './bake_kit_cards.mjs';
import cards from '../../js/gfx/kits/cards_data.js';
import {buildLod1Chunks} from '../../js/gfx/kits/lod1.js';

const root=new URL('../../',import.meta.url);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));

/** Match the actual population used by combinedKitCost, including edge parcels. */
export function costCoreInputs(inputs=coreInputs().inputs){
 const match=fs.readFileSync(new URL('js/build_radius.js',root),'utf8').match(/export const BUILD_RADIUS_FULL\s*=\s*(\d+(?:\.\d+)?)/);
 if(!match)throw Error('BUILD_RADIUS anchor missing');
 const radius=Number(match[1]);
 return inputs.filter(({rec})=>Math.hypot(rec.cx,rec.cz)<=radius+Math.sqrt(rec.area));
}

/** Validate every family against the full cost population, rather than a
 * rectangular fixture. The 16-triangle failure list is data, never a per-edge
 * reinterpretation or an increased ceiling. Reuse the exact measured builds. */
export function auditCoreLod1Coverage(entries,{profile,inputs=costCoreInputs()}={}){
 const expected=new Map(inputs.map(i=>[i.rec.id,i.kitRaw.family])),seen=new Set(),families={},errors=[],bufferFailures=[];
 for(const entry of entries){
  if(!expected.has(entry.id)){errors.push('unexpected '+entry.id);continue;}
  if(seen.has(entry.id))errors.push('duplicate '+entry.id);
  seen.add(entry.id);
  if(expected.get(entry.id)!==entry.family)errors.push('family '+entry.id);
  const lod=entry.lods?.[0],tris=lod?.tris??0;
  if(!Number.isInteger(tris)||tris<=0||!lod.chunks?.length||lod.chunks.reduce((sum,c)=>sum+c.tris,0)!==tris){
   errors.push('buffers '+entry.id);bufferFailures.push({id:entry.id,family:entry.family,tris,chunks:lod?.chunks?.length??0,chunkTris:lod?.chunks?.reduce((sum,c)=>sum+c.tris,0)??0});
  }
  const family=families[entry.family]??={count:0,tris:0,max:0,empty:0,over16:[],roofForms:{}};
  family.count++;family.tris+=tris;family.max=Math.max(family.max,tris);
  family.empty+=tris<=0;
  const roof=entry.geometry?.roofForm??'missing';family.roofForms[roof]=(family.roofForms[roof]??0)+1;
  if(roof==='missing')errors.push('roof '+entry.id);
  if(entry.family==='tube_old'&&tris>16)family.over16.push({id:entry.id,tris,decisions:entry.geometry?.decisions??[]});
 }
 for(const id of expected.keys())if(!seen.has(id))errors.push('missing '+id);
 for(const family of Object.values(families))family.mean=family.tris/family.count;
 return {schema:'hp.gfx.xb2bcfufu.core-lod1/1',profile,count:expected.size,covered:seen.size,families,errors,bufferFailures,
  coveragePass:errors.length===0,trianglePass:!(families.tube_old?.over16.length)};
}

export function auditTubeOldCoverage({inputs=costCoreInputs(),catalog=read('content/gfx/materials.json'),profiles=['T3','T2M','T2','T1'],onProgress}={}){
 const core=inputs.filter(input=>input.kitRaw.family==='tube_old'),result={schema:'hp.gfx.xb2bcfufu.tube-old-lod1/1',count:core.length,profiles:[]};
 for(const profile of profiles){
  const row={profile,count:core.length,over16:0,max:0,mean:0,byFootprint:{},byMass:{},samples:[]};
  for(let index=0;index<core.length;index++){
   const input=core[index],built=buildLod1Chunks(input,{profile,cards,catalog}),footprint=input.rec.footprint.length,massing=!!built.massing;
   row.mean+=built.tris;row.max=Math.max(row.max,built.tris);row.over16+=built.tris>16;
   const shape=row.byFootprint[footprint]??={count:0,over16:0,max:0};shape.count++;shape.over16+=built.tris>16;shape.max=Math.max(shape.max,built.tris);
   const mass=row.byMass[massing?'massing':'single']??={count:0,over16:0,max:0};mass.count++;mass.over16+=built.tris>16;mass.max=Math.max(mass.max,built.tris);
   if(built.tris>=row.max&&row.samples.length<10)row.samples.push({id:input.rec.id,index:input.rec.index,footprint,massing,tris:built.tris,walls:built.walls.length,roof:built.chunks.filter(c=>c.kitSurface==='roof').reduce((sum,c)=>sum+c.tris,0),decisions:built.decisions});
   if((index+1)%500===0)onProgress?.({profile,done:index+1,total:core.length,over16:row.over16,max:row.max});
  }
  row.mean/=core.length;result.profiles.push(row);onProgress?.({profile,done:core.length,total:core.length,over16:row.over16,max:row.max,mean:row.mean});
 }
 return result;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2),out=args.includes('--out')?args[args.indexOf('--out')+1]:null;
 const result=auditTubeOldCoverage({onProgress:row=>console.log(JSON.stringify(row))});
 if(out){fs.mkdirSync(new URL('.',pathToFileURL(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');}
 else console.log(JSON.stringify(result,null,2));
 process.exitCode=result.profiles.some(row=>row.over16)>0?2:0;
}
