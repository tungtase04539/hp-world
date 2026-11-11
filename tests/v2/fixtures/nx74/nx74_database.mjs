import {createDb} from '../../../../server/src/db/db.js';
import {scope,failed} from './nx74_resources.mjs';
import {checkpoint} from './nx74_control.mjs';

export async function database(t,{pre227=false,initialize,signal=t?.signal}={}){
 const owner=scope(t,{signal});
 try {
  const dir=pre227?owner.temp('g12-pre227-'):undefined;
  const db=await owner.acquire(()=>createDb({driver:'pglite',pgliteDir:'memory'}),db=>db.close(),'database');
  await checkpoint('server:database-query-ready',{signal});
  await initialize?.(db,dir);
  return {db,dir,owner};
 }catch(error){return failed(owner,error);}
}
