import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function scope(t,{signal=t?.signal}={}){
 signal?.throwIfAborted();
 const callbacks=[],events=[];let closing;
 const defer=(fn,label='resource')=>{
  if(closing)throw Error('nx74_allocation_after_cleanup:'+label);
  let result;
  const once=()=>result??=Promise.resolve().then(fn);
  callbacks.push({label,once});events.push({event:'owned',label});return once;
 };
 const close=()=>closing??=(async()=>{
  const errors=[];
  for(const {label,once} of callbacks.slice().reverse()){
   try {await once();events.push({event:'released',label});}
   catch(error){events.push({event:'cleanup_error',label,message:error.message});errors.push(error);}
  }
  signal?.removeEventListener('abort',onAbort);
  if(errors.length)throw new AggregateError(errors,'nx74_cleanup_failed');
 })();
 const onAbort=()=>{close().catch(()=>{});}; // t.after awaits the same rejection.
 t?.after(close);signal?.addEventListener('abort',onAbort,{once:true});
 return {
  defer,close,events,
  own(value,dispose,label){defer(()=>dispose(value),label);return value;},
  async acquire(make,dispose,label){
   const pending=Promise.resolve().then(make);
   defer(()=>pending.then(dispose,()=>undefined),label);
   return pending; // Acquisition failures remain failures of the caller.
  },
  temp(prefix){const dir=fs.mkdtempSync(path.join(os.tmpdir(),prefix));defer(()=>fs.rmSync(dir,{recursive:true,force:true}),'temp:'+prefix);return dir;},
 };
}
export async function failed(owner,error){
 try {await owner.close();}catch(cleanup){throw new AggregateError([error,cleanup],error.message+'; nx74_cleanup_failed',{cause:error});}
 throw error;
}
