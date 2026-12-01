// Fault only fixture acquisition/disposal; the DB, engines and mounts stay real.
export async function load(url,context,next){
 if(url.endsWith('/server/src/db/db.js'))return {format:'module',shortCircuit:true,source:`
  import * as real from ${JSON.stringify(url+'?nx76-real')};import fs from 'node:fs';
  export const runTx=real.runTx;
  const log=event=>fs.appendFileSync(process.env.NX76_FAULT_LOG,JSON.stringify({event,pid:process.pid})+'\\n');
  export async function createDb(options){const db=await real.createDb(options);log('db-acquired');return new Proxy(db,{get(target,key){
   if(key==='close')return async()=>{log('db-close');return target.close();};
   if(key==='query')return async(sql,...args)=>{if(process.env.NX76_FAULT==='setup'&&sql.startsWith('INSERT INTO game.clubs'))throw Error('NX76_setup_fault');return target.query(sql,...args);};
   const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;
  }});}
 `};
 if(url.endsWith('/tests/v2/fixtures/g17b_server.mjs'))return {format:'module',shortCircuit:true,source:`
  import * as real from ${JSON.stringify(url+'?nx76-real')};import fs from 'node:fs';
  export const MONDAY=real.MONDAY,DAY=real.DAY;
  export async function setup(t,options){const result=await real.setup(t,options);
   if(process.env.NX76_FAULT==='dispose')for(const label of ['one','two'])t.after(async()=>{fs.appendFileSync(process.env.NX76_FAULT_LOG,JSON.stringify({event:'dispose-'+label})+'\\n');throw Error('NX76_dispose_'+label);});
   return result;}
 `};
 return next(url,context);
}
