import sourceLooks from '../../content/v2/npc_looks.json' with {type:'json'};
import {estimateCredits} from '../ai/meshy.mjs';
import {guardText} from '../ai/ds_min.mjs';

const looks=structuredClone(sourceLooks);

export const VIEWS=Object.freeze(['front','threequarter','back']);
const BASE='/openapi/v1/';
const canonical=value=>JSON.stringify((function sort(x){if(Array.isArray(x))return x.map(sort);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])]));return x;})(value));
function d4(row){
  const source=looks.npcs.find(r=>r.n===row?.n&&r.id===row?.id);
  if(!source||looks.design!=='D4'||(row.design!==undefined&&row.design!=='D4'))throw Error('Not a D4 body identity');
  for(const key of ['sex','age','band','build','heightM','face','skin','hair','hairColour','garment','variant','palette','pattern','overlays','foot','head','faceAcc','facialHair','prop','prop2','signature'])if(canonical(source[key])!==canonical(row[key]))throw Error('D4 row differs from canonical '+key);
  return source;
}
function panelRefs(panels){
  if(!Array.isArray(panels)||panels.length!==3)throw Error('Exactly 3 panel paths and hashes are required');
  const result=VIEWS.map(view=>{
    const matching=panels.filter(p=>p.view===view);if(matching.length!==1)throw Error('Expected one panel for '+view);
    const {file,sha256}=matching[0];
    if(typeof file!=='string'||!file||/[\x00-\x1f]/.test(file)||/^(?:data:|[a-z]+:\/\/)/i.test(file)||!/^\.png$/i.test(file.slice(-4))||! /^[\da-f]{64}$/.test(sha256))throw Error('Panel needs a PNG path and sha256');
    if(/(?:^|[\\/])\.(?:meshy|openai|ssh|codex[^/\\]*)\b/i.test(file))throw Error('Panel cannot refer to a key or auth path');
    guardText(file,'npcm panel');
    return {view,file,sha256};
  });
  if(new Set(result.map(p=>p.file)).size!==3)throw Error('Panel files must be distinct');
  return result;
}

export function planBody(row,panels,{remesh='meshy'}={}){
  const source=d4(row);if(!['meshy','local'].includes(remesh))throw Error('Invalid remesh choice');
  const refs=panelRefs(panels),images=refs.map(p=>p.file);
  const steps=[{step:'generate',endpoint:BASE+'multi-image-to-3d',params:{ai_model:'meshy-7.1',geometry_resolution:'2k',texture_resolution:'4k',should_texture:true,enable_pbr:true,should_remesh:false,pose_mode:'a-pose',image_enhancement:false,image_urls:images,texture_image_urls:[...images]}}];
  if(remesh==='meshy')steps.push({step:'remesh',endpoint:BASE+'remesh',params:{topology:'triangle',target_polycount:30000,target_formats:['glb']}});
  steps.push({step:'rigging',endpoint:BASE+'rigging',params:{height_meters:source.heightM}});
  for(const s of steps)s.estimate=estimateCredits(s.endpoint,s.params);
  const estimate=steps.reduce((sum,s)=>sum+s.estimate,0);if(estimate>60)throw Error('Body exceeds 60 credit cap');
  return {id:source.id,n:source.n,design:'D4',heightM:source.heightM,remesh,panels:refs,steps,estimate};
}

export function planBatch(rows,{batch,cap}={}){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}$/.test(batch??''))throw Error('Invalid batch name');
  if(!Number.isFinite(cap)||cap<=0)throw Error('A positive batch cap is required');
  if(!Array.isArray(rows)||!rows.length)throw Error('A nonempty D4 body list is required');
  const ids=new Set(),bodies=rows.map(input=>{
    let body;
    if(input?.steps){
      if(!Number.isFinite(input.estimate)||input.estimate>60)throw Error('Invalid estimate or exceeds 60 credit body cap');
      const source=looks.npcs.find(r=>r.id===input.id&&r.n===input.n);if(!source||input.design!=='D4')throw Error('Not a D4 body identity');
      body=planBody(source,input.panels,{remesh:input.remesh});
      if(canonical(input)!==canonical(body))throw Error('D4 body plan settings/estimate differ from verified plan');
    }else body=planBody(input?.row??input,input?.panels,{remesh:input?.remesh??'meshy'});
    if(ids.has(body.id))throw Error('Duplicate body id '+body.id);ids.add(body.id);return body;
  });
  const estimate=bodies.reduce((sum,b)=>sum+b.estimate,0);if(estimate>cap)throw Error('Batch credit cap exceeded');
  return {schema:'npcm-plan/1',batch,cap,estimate,bodies};
}

// Validate deserialized plans too: an edited endpoint/cost must never reach a POST.
export function validatePlan(plan){
  if(plan?.schema!=='npcm-plan/1')throw Error('Unknown plan schema');
  const checked=planBatch(plan.bodies,{batch:plan.batch,cap:plan.cap});
  if(canonical(checked)!==canonical(plan))throw Error('Plan does not match verified D4 settings');
  return checked;
}
