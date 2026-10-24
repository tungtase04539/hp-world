// Resumable image generation with shared reservations and a separate NPC4 ceiling.
// No POST retries: an ambiguous response retains its reservation for reconciliation.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {BANNED} from './oa_image.mjs';
import {guardText} from './ds_min.mjs';
import {reserve,settle,ceiling,cost,spent,entries,append} from './oa_image_budget.mjs';
const arg=(n,d)=>{const i=process.argv.indexOf('--'+n);return i<0?d:process.argv[i+1];};
const input=arg('in'),out=arg('out'),model=arg('model','gpt-image-2.5-sunburst');
if(!input||!out)throw Error('Expected --in and --out');
const cap=Number(arg('cap-usd','40')),localCap=Number(arg('local-cap-usd','8'));
const prefix=arg('tag-prefix','npc4_');
const localSpent=()=>{
 const rows=entries(),settled=new Set(rows.filter(r=>r.event==='settled').map(r=>r.reservation));
 return rows.reduce((s,r)=>s+(String(r.tag||'').startsWith('bulk:'+prefix)?(r.usd??cost(r.usage)):r.event==='reserve'&&String(r.tag||'').startsWith('reservation:'+prefix)&&!settled.has(r.reservation)?r.usd:0),0);
};
const jobs=fs.readFileSync(input,'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse);
fs.mkdirSync(out,{recursive:true});
let done=0;
for(const j of jobs){
 if(!j.id.startsWith(prefix)||!/^[\w.-]+$/.test(j.id))throw Error('ID outside tag prefix or unsafe filename');
 if(fs.existsSync(path.join(out,j.id+'.png')))continue;
 const rows=entries(),settled=new Set(rows.filter(r=>r.event==='settled').map(r=>r.reservation));
 if(rows.some(r=>r.tag==='bulk:'+j.id&&r.n>0))throw Error('Billed image missing local output; reconcile before regeneration: '+j.id);
 if(rows.some(r=>r.event==='reserve'&&r.tag==='reservation:'+j.id&&!settled.has(r.reservation)))throw Error('Unresolved reservation for '+j.id+'; reconcile before retry');
 if(BANNED.test(j.prompt))throw Error('Prohibited prompt');guardText(j.prompt,'oa_image_bulk');
 const body={model,prompt:j.prompt,n:1,size:j.size,quality:j.quality,...(j.background?{background:j.background}:{})};
 const bound=ceiling(body,false);
 if(localSpent()+bound>localCap||spent()+bound>cap)throw Error('Image cap including reservation exceeded');
 const reservation=crypto.randomUUID();await reserve(reservation,bound,{mode:'npc4_standard',tag:'reservation:'+j.id});
 const r=await fetch('https://api.openai.com/v1/images/generations',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+fs.readFileSync('C:/Users/Admin/.openai/key','utf8').trim()},body:JSON.stringify(body)});
 const data=await r.json();
 if(!r.ok){if(r.status<500&&r.status!==408)await settle(reservation);throw Error('Image HTTP '+r.status+'; no automatic retry');}
 if(!data.data?.[0]?.b64_json||!data.usage)throw Error('Incomplete result; retain reservation and reconcile');
 const usd=cost(data.usage);append({tag:'bulk:'+j.id,model,size:j.size,quality:j.quality,n:1,usage:data.usage,usd,prompt:j.prompt,reservation,status:r.status});
 await settle(reservation);fs.writeFileSync(path.join(out,j.id+'.png'),Buffer.from(data.data[0].b64_json,'base64'));done++;
 console.log(JSON.stringify({id:j.id,usd,localSpentUsd:localSpent()}));
}
console.log(JSON.stringify({ok:true,done,localSpentUsd:localSpent(),sharedSpentUsd:spent()}));
