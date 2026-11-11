import {createHash} from 'node:crypto';
import {guardText} from '../ai/ds_min.mjs';
import {sanitizeParams} from '../ai/meshy.mjs';

const SHA=/^[\da-f]{64}$/;
const VIEWS=['front','threequarter','back'];
const present=v=>typeof v==='string'&&v.trim().length>0;
const digest=s=>createHash('sha256').update(s).digest('hex');

// Use this on actual request parameters after sanitizeParams, before writing
// receipts: embedded images become attestations rather than copied image bytes.
export function provenanceParams(params){
  function summary(v){if(typeof v==='string'&&v.startsWith('data:'))return {sha256:digest(v),bytes:Buffer.byteLength(v)};if(Array.isArray(v))return v.map(summary);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,summary(x)]));return v;}
  return summary(sanitizeParams(params));
}

export function buildProvenance({body,concepts,panels,meshy}){
  const value=structuredClone({schema:'npcm-provenance/1',body,concepts,panels,meshy});
  if(Array.isArray(value.concepts))for(const c of value.concepts)if(present(c?.prompt)&&c.promptSha256===undefined)c.promptSha256=digest(c.prompt);
  if(Array.isArray(value.meshy))for(const m of value.meshy)if(m?.params)m.params=provenanceParams(m.params);
  const checked=validateProvenance(value);
  if(!checked.ok)throw Error('Invalid provenance: '+checked.errors.join(', '));
  return value;
}

export function validateProvenance(value){
  const errors=[];
  const require=(ok,label)=>{if(!ok)errors.push(label);};
  try{
    const serialized=JSON.stringify(value);guardText(serialized,'npcm provenance');
    const walk=(v)=>{
      if(typeof v==='string'){
        if(/(?:[a-z]:[\\/]|[\\/]Users[\\/]|[\\/]home[\\/])[^\n]*[\\/]\.(?:meshy|openai|deepseek|ssh|codex[^\\/]*|claude[^\\/]*)[\\/]/i.test(v))errors.push('absolute key/auth path');
        if(/\bdata:[^\s]*;base64,/i.test(v))errors.push('embedded image bytes');
        for(const match of v.matchAll(/https?:\/\/[^\s"<>]+/gi)){
          const url=new URL(match[0]);
          if(url.username||url.password||url.search)errors.push('URL query token or credentials');
        }
      }else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')for(const [key,item] of Object.entries(v)){walk(key);walk(item);}
    };walk(value);
  }catch{errors.push('guardText: secret-like or invalid text');}
  require(value?.schema==='npcm-provenance/1','schema');
  require(present(value?.body),'body');
  require(Array.isArray(value?.concepts)&&value.concepts.length>0,'concepts');
  for(const [i,c] of (Array.isArray(value?.concepts)?value.concepts:[]).entries()){
    for(const field of ['file','prompt','model','size','quality','createdAt','ledgerRef'])require(present(c?.[field]),`concepts[${i}].${field}`);
    require(SHA.test(c?.sha256??''),`concepts[${i}].sha256`);require(SHA.test(c?.promptSha256??''),`concepts[${i}].promptSha256`);
    if(present(c?.prompt))require(c.promptSha256===digest(c.prompt),`concepts[${i}].prompt hash mismatch`);
    require(Number.isFinite(Date.parse(c?.createdAt)),`concepts[${i}].createdAt`);
    require(/^\d+x\d+$/.test(c?.size??''),`concepts[${i}].size`);
  }
  require(Array.isArray(value?.panels)&&value.panels.length===3,'panels');
  for(const [i,p] of (Array.isArray(value?.panels)?value.panels:[]).entries()){
    require(p?.view===VIEWS[i],`panels[${i}].view`);require(SHA.test(p?.sha256??''),`panels[${i}].sha256`);
    require(p?.bbox&&['x','y','width','height'].every(k=>Number.isInteger(p.bbox[k])&&p.bbox[k]>=(k==='x'||k==='y'?0:1)),`panels[${i}].bbox`);
    require(Array.isArray(p?.flags)&&p.flags.every(f=>['headTopWide','handBlob','noArmGap','noLegGap'].includes(f)),`panels[${i}].flags`);
  }
  require(Array.isArray(value?.meshy)&&value.meshy.length>0,'meshy');
  const tags=new Set();
  for(const [i,m] of (Array.isArray(value?.meshy)?value.meshy:[]).entries()){
    require(['generate','remesh','rigging'].includes(m?.step),`meshy[${i}].step`);
    for(const field of ['tag','taskId','endpoint'])require(present(m?.[field]),`meshy[${i}].${field}`);
    require(/^npcm_[a-zA-Z0-9_-]+$/.test(m?.tag??''),`meshy[${i}].tag`);
    require(!tags.has(m?.tag),`meshy[${i}].duplicate tag`);tags.add(m?.tag);
    require(m?.endpoint===({generate:'/openapi/v1/multi-image-to-3d',remesh:'/openapi/v1/remesh',rigging:'/openapi/v1/rigging'})[m?.step],`meshy[${i}].endpoint`);
    require(Number.isFinite(m?.estimate)&&m.estimate>=0,`meshy[${i}].estimate`);
    require(Number.isFinite(m?.consumed)&&m.consumed>=0,`meshy[${i}].consumed`);
    require(m?.params&&typeof m.params==='object'&&!Array.isArray(m.params),`meshy[${i}].params`);
    try{sanitizeParams(m?.params);}catch{errors.push(`meshy[${i}].unsanitized params`);}
  }
  return {ok:errors.length===0,errors:[...new Set(errors)]};
}
