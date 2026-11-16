// LTOVAL1 deterministic post-pass; no OSM download or test-fixture dependency.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {inflateRawSync,deflateRawSync} from 'node:zlib';
import {TRACK_OVAL,OUTER_CLS,STADIUM_SITE,toField,sdTrack,inStadiumSite} from '../js/shared/lachtray_track.js';

export function stadiumPass(cls,meta) {
  const out=cls.slice(),{n,res,x0,z0}=meta;
  const bounds=[Math.min(...STADIUM_SITE.map(p=>p[0])),Math.max(...STADIUM_SITE.map(p=>p[0])),Math.min(...STADIUM_SITE.map(p=>p[1])),Math.max(...STADIUM_SITE.map(p=>p[1]))];
  const stats={site:0,turf:0,outer:0,other:0};
  for(let j=Math.max(0,Math.floor((bounds[2]-z0)/res));j<=Math.min(n-1,Math.floor((bounds[3]-z0)/res));j++)
    for(let i=Math.max(0,Math.floor((bounds[0]-x0)/res));i<=Math.min(n-1,Math.floor((bounds[1]-x0)/res));i++) {
      const x=x0+(i+.5)*res,z=z0+(j+.5)*res;
      if(!inStadiumSite(x,z))continue;
      const k=j*n+i,c=out[k];stats.site++;
      // OUTER_CLS from a previous pass is retained, making reruns byte-stable.
      if(c===10||c===12) { const p=toField(x,z);out[k]=sdTrack(p.u,p.d)-TRACK_OVAL.width<=TRACK_OVAL.KA+2.2?10:OUTER_CLS; }
      if(out[k]===10)stats.turf++;else if(out[k]===OUTER_CLS)stats.outer++;else stats.other++;
    }
  return {cls:out,stats};
}

export function decodeLanduse(source) {
  const meta=JSON.parse(source.match(/export const LU_META = (.*);/)[1]);
  const raw=inflateRawSync(Buffer.from(source.match(/export const LU_CLS = '([^']+)'/)[1],'base64'));
  const cls=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)cls[i]=(raw[i]+(i>=meta.n?cls[i-meta.n]:0))&255;
  return {cls,meta};
}

export function encodeLanduse(cls,meta,header) {
  const filtered=new Uint8Array(cls.length),hist=new Array(16).fill(0);
  for(let i=0;i<cls.length;i++){filtered[i]=(cls[i]-(i>=meta.n?cls[i-meta.n]:0))&255;hist[cls[i]]++;}
  const zc=deflateRawSync(filtered,{level:9});
  const areaKm2=Object.fromEntries(Object.entries(meta.classes).map(([k,c])=>[k,+(hist[c]*meta.res*meta.res/1e6).toFixed(3)]));
  const next={...meta,clsBytes:zc.length,areaKm2};
  const passLine='// LTOVAL1: tools/landuse_stadium.mjs stadiumPass (OSM site 240400266; analytic sports surface).';
  const lines=header.split('\n').filter(s=>s.startsWith('//')&&!s.includes('tools/landuse_stadium.mjs stadiumPass'));
  return lines.join('\n')+'\n'+passLine+'\nexport const LU_META = '+JSON.stringify(next)+';\nexport const LU_CLS = '+"'"+zc.toString('base64')+"';\n";
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(!process.argv.includes('--apply'))throw Error('Usage: node tools/landuse_stadium.mjs --apply');
  const file=new URL('../js/landuse_data.js',import.meta.url),source=fs.readFileSync(file,'utf8');
  const {cls,meta}=decodeLanduse(source),result=stadiumPass(cls,meta);
  const next=encodeLanduse(result.cls,{...meta,stats:{...meta.stats,stadiumPass:result.stats}},source);
  fs.writeFileSync(file,next);console.log('STADIUM_PASS '+JSON.stringify(result.stats));
}
