import fs from 'node:fs';
import path from 'node:path';
export const entries=[
 {id:'nx08',file:'tests/v2/nx08_phone_contract.test.mjs',count:4,names:['NX08 nx08_phone_contract: existing cups paths accept the shipped UI and labels','NX08 nx08_phone_contract: existing fleet paths accept the shipped UI and labels','NX08 nx08_phone_contract: existing catalogues paths accept the shipped UI and labels','NX08 source-check helper is explicitly exported and catalogue negatives fail closed'],nested:{'contract-cups.tap':96,'contract-fleet.tap':4,'contract-catalogues.tap':7}},
 {id:'swap',file:'tests/v2/i1d_swap.test.mjs',count:12,names:[['jobs4','offer-card'],['shop4','till-widget'],['fleet','vehicle-card'],['house','locked-note'],['so','collection-tile'],['album','collection-tile'],['rep','solo-only-card'],['origin','locked-note'],['npc_contacts','relation-meter'],['service','service-prompt'],['till','till-widget'],['cups','week-strip']].map(([app,component])=>`I1d BASE-red component swap: ${app} renders the actual G14 ${component}`)},
 {id:'online',file:'tests/v2/i1d_online.test.mjs',count:5,names:['I1d online queue: real G8 position and leave command use QueueCard and preserve the UUID','I1d online G17/G11: actual vote, cup registration, service settlement and till collection through I1c ports','I1d online gates: real unlinked cups, solo reputation/service and rejected-load retry','I1d cups reopen after identity switch drops the previous account snapshot while loading','I1d service lost completion reply retries the same real G11 receipt and clears the kit error']},
 {id:'ownership',file:'tests/v2/nx76_phone_fixture_ownership.test.mjs',count:8,names:['NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner','NX76 runChild timeout reaps a TERM-resistant detached descendant','NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity','NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure','NX76 real authority setup fault is asserted and all owned disposers run','NX76 real authority dispose fault is asserted and all owned disposers run','NX76 runChild cancellation awaits the resistant detached descendant without timing out','NX76 runChild spawn error is bounded and leaves the borrowed owner available'],nested:{'delayed-consumer.tap':1,'fault-setup.tap':1,'fault-dispose.tap':1}},
];
export function tapCheck(text,entry){
 const count=key=>Number([...text.matchAll(new RegExp('^# '+key+' (\\d+)$','gm'))].at(-1)?.[1]??-1),counts=Object.fromEntries(['tests','pass','fail','cancelled','skipped','todo'].map(key=>[key,count(key)]));
 const names=[...text.matchAll(/^# Subtest: (.*)$/gm)].map(match=>match[1]);
 const missing=(entry.names??[]).filter(name=>!names.includes(name));
 return {counts,names,missing,complete:counts.tests===entry.count&&counts.pass===entry.count&&counts.fail===0&&counts.cancelled===0&&counts.skipped===0&&counts.todo===0&&!/^not ok /m.test(text)&&missing.length===0};
}
export function nestedCheck(dir,entry){
 const results=[];
 for(const [file,count]of Object.entries(entry.nested??{})){
  const full=path.join(dir,file);results.push({file,...(fs.existsSync(full)?tapCheck(fs.readFileSync(full,'utf8'),{count}):{complete:false,missingFile:true})});
 }
 if(entry.id==='ownership'){
  const dirs=fs.readdirSync(dir).filter(name=>name.startsWith('nx76-'));
  for(const prefix of ['nx76-delayed-','nx76-timeout-','nx76-queue-','nx76-fault-setup-','nx76-fault-dispose-','nx76-cancel-','nx76-spawn-error-'])if(dirs.filter(name=>name.startsWith(prefix)).length!==1)results.push({case:prefix,complete:false});
  for(const file of fs.readdirSync(dir).filter(name=>name.endsWith('.ownership.json'))){const row=JSON.parse(fs.readFileSync(path.join(dir,file)));results.push({file,complete:row.closed&&row.live.length===0&&(file==='spawn-error.ownership.json'?row.errors.length===1&&/ENOENT/.test(row.errors[0]):row.errors.length===0)});}
 }
 return {results,complete:results.every(row=>row.complete)};
}
