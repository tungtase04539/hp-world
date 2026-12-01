import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { toXZ } from '../ring_common.mjs';
import { brandHits } from '../../ci_brand_grep.mjs';
export function sourceFile(file) {
  const candidates=[file.replace(/\.json\.gz$/,'.source.json'),file+'.source.json'];
  return candidates.find(p=>fs.existsSync(p))||null;
}
export function sourceTime(file){const p=sourceFile(file);return p?(JSON.parse(fs.readFileSync(p)).timestamp_osm_base||''):'';}
function ordered(v) {if(Array.isArray(v))return v.map(ordered);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])]));return v;}
export function dedupeSources(sources) {
  const chosen=new Map(),meta=new Map(),duplicate={identical:0,differing:0,ids:[]};
  for(const {name,time,elements} of sources.slice().sort((a,b)=>a.name<b.name?-1:1))for(const e of elements){
    const key=e.type+':'+e.id,serialized=JSON.stringify(ordered(e));
    if(chosen.has(key)){
      const old=meta.get(key),same=old.serialized===serialized;
      duplicate[same?'identical':'differing']++;
      if(!same&&duplicate.ids.length<20&&!duplicate.ids.includes(key))duplicate.ids.push(key);
      if(time<old.time||time===old.time&&name>old.name)continue;
    }
    chosen.set(key,e);meta.set(key,{time,name,serialized});
  }
  return {elements:[...chosen.values()].sort((a,b)=>a.type.localeCompare(b.type)||a.id-b.id),duplicate};
}
export function readFamily(dir,family){
  const files=fs.readdirSync(path.join(dir,'osm')).filter(n=>n.startsWith('ring_'+family)&&n.endsWith('.json.gz')).sort();
  const sources=files.map(name=>{const file=path.join(dir,'osm',name);return {name,time:sourceTime(file),elements:JSON.parse(zlib.gunzipSync(fs.readFileSync(file))).elements||[]};});
  return {...dedupeSources(sources),files};
}
export function projectGeometry(g){return (g||[]).map(p=>toXZ(Number(p.lon),Number(p.lat)));}
export function filterName(value,counters=null){
  if(!value)return null;const s=String(value).normalize('NFC');
  if(brandHits(s).length){if(counters)counters.dropped=(counters.dropped||0)+1;return null;}
  if(counters)counters.kept=(counters.kept||0)+1;return s;
}
export const tagName = tags => filterName(tags?.name);
