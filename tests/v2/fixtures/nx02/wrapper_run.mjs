import {register} from 'node:module';
register('./wrapper_loader.mjs',import.meta.url);
globalThis.__nx02ShiftEvents=[];
const {createSoloServiceJobs4}=await import('../../../../js/v2/solo/service.js');
const {createLocalSoloStore}=await import('../../../../js/v2/solo/store.js');
const {tables,atHour,context,disk,serviceLog,withoutAcks}=await import('./helpers.mjs');
const {seededRandom}=await import('../../harness.mjs');
const storage=disk(),ctx=context(),rng=seededRandom(92);let at=atHour(10),api;
const make=()=>createSoloServiceJobs4({store:createLocalSoloStore({storage}),tables,now:()=>at,rng,soUnlocked:[]});
api=make();const returns=[],errors=[];
for(const jobId of ['nghe_si','ngu_dan_song','sua_xe']){
 const offers=api.offers('solo',ctx),offer=offers.find(o=>o.jobId===jobId);
 if(!offer.available)throw Error('nx02_wrapper_offer:'+offer.reason);
 returns.push(offers,api.accept('solo',{taskId:offer.taskId,reqId:1},ctx));
 const events=serviceLog(offer.task),body={taskId:offer.taskId,reqId:2,events};
 try{api.finish('solo',body,ctx);}catch(error){errors.push({message:error.message,status:error.status});}
 at+=events.at(-1).atMs;
 returns.push(api.finish('solo',body,ctx),api.finish('solo',{...body,reqId:3},ctx),api.state('solo',ctx));
 api=make();returns.push(api.state('solo',ctx));
}
const raw=JSON.parse(storage.getItem('hp3d.v2.solo.v1'));
process.stdout.write(JSON.stringify({returns,errors,store:withoutAcks(raw.data),events:globalThis.__nx02ShiftEvents,pendingWallet:raw.data['v2.jobs4.pendingWallet']}));
