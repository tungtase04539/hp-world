import {registerHooks} from 'node:module';

const gates=new Map(),pending=new Map(),failures=new Set();let nextGate=0;
export const imports={dot3q:0,host:0};
registerHooks({resolve(specifier,context,next){
  const result=next(specifier,context);
  if(!result.url.endsWith('/js/ui/photo4.js'))return result;
  const parent=context.parentURL?.endsWith('/js/dot3q.js')?'dot3q':context.parentURL?.endsWith('/js/jobs4/service/photo_host.js')?'host':null;
  if(!parent)return result;
  imports[parent]++;
  if(failures.delete(parent))throw Error('nx33_import_failed');
  const gate=gates.get(parent);
  // A module with top-level await delays the import promise and re-exports
  // the unchanged real Photo4. Synchronous hooks stay compatible with the
  // native Mac preload; no production source is rewritten or extracted.
  return gate?{...result,url:new URL(`./photo4_gate.mjs?gate=${gate.id}`,import.meta.url).href}:result;
}});
export function holdImport(parent='dot3q'){
  let enter,release;
  const id=++nextGate,entered=new Promise(resolve=>{enter=resolve;}),promise=new Promise(resolve=>{release=resolve;});
  const gate={id,enter,promise};gates.set(parent,gate);pending.set(id,gate);
  return {entered,release(){if(gates.get(parent)===gate)gates.delete(parent);pending.delete(id);release();}};
}
export function waitForImport(url){
  const gate=pending.get(Number(new URL(url).searchParams.get('gate')));
  gate?.enter();return gate?.promise;
}
export function failImport(parent='dot3q'){failures.add(parent);}
