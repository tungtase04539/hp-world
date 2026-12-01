// R0b I/O: deterministic payloads, bounded streaming and separate run metrics.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createGzip,createGunzip} from 'node:zlib';
import readline from 'node:readline';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {canonical,writeJSON,writeGz,contentSha} from '../ring_common.mjs';
export const compare=(a,b)=>a<b?-1:a>b?1:0;
export const round=(v,n=2)=>Number.isFinite(v)?Math.round(v*10**n)/10**n:null;
export const bump=(obj,key,n=1)=>obj[key]=(obj[key]||0)+n;
export const ordered=obj=>Object.fromEntries(Object.entries(obj).sort(([a],[b])=>compare(a,b)));
export function args(argv=process.argv.slice(2)){const out={};for(let i=0;i<argv.length;i++){if(!argv[i].startsWith('--'))throw Error('Unexpected argument');const k=argv[i].slice(2);out[k]=argv[i+1]?.startsWith('--')||!argv[i+1]?true:argv[++i];}return out;}
export async function fileSha(file){const h=createHash('sha256');for await(const chunk of fs.createReadStream(file))h.update(chunk);return h.digest('hex');}
export function payloadEntry(file,logical,value,location='repo',part=null){return {path:location==='bundle'?'bundle/'+path.basename(file):path.basename(file),logical,part,owner:'R0b',location,schema:value.schema,bytes:fs.statSync(file).size,sha256Raw:contentSha(file),counts:Object.fromEntries(Object.entries(value).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]))};}
export function writePayload(dir,logical,value){const raw=Buffer.from(canonical(value)),gz=raw.length>1048576,file=path.join(dir,logical+(gz?'.json.gz':'.json'));fs.mkdirSync(dir,{recursive:true});if(gz)writeGz(file,raw);else fs.writeFileSync(file,raw);return payloadEntry(file,logical,value);}
export async function writeBundle(file,ring,rows){fs.mkdirSync(path.dirname(file),{recursive:true});function* data(){yield '{"schema":"hp.ring.buildings/1","ring":'+JSON.stringify(ring)+',"buildings":[\n';for(let i=0;i<rows.length;i++)yield (i?',':'')+JSON.stringify(rows[i])+'\n';yield ']}\n';}await pipeline(Readable.from(data()),createGzip({level:9}),fs.createWriteStream(file));return payloadEntry(file,'buildings',{schema:'hp.ring.buildings/1',buildings:rows},'bundle',ring);}
export function metric(name,start,file,extra={}){const m={step:name,seconds:(performance.now()-start)/1000,peakRSSKiB:process.resourceUsage().maxRSS,...extra};writeJSON(file,m);console.log(JSON.stringify(m));return m;}
export function baseManifest(m){return {...m,runs:Object.fromEntries(Object.entries(m.runs).filter(([k])=>k!=='R0b')),files:m.files.filter(e=>e.owner!=='R0b')};}

export async function* streamBundle(file){const input=fs.createReadStream(file).pipe(createGunzip()),lines=readline.createInterface({input,crlfDelay:Infinity});try{for await(const line of lines){if(!line||line.startsWith('{\"schema\"')||line===']}')continue;yield JSON.parse(line.startsWith(',')?line.slice(1):line);}}finally{lines.close();input.destroy();}}
