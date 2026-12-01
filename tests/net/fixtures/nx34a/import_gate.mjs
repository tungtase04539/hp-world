import {registerHooks} from 'node:module';

// A synchronous loader hook composes with the Mac host's preload hooks. Delay
// evaluation of the real module, keeping its URL, exports and imports intact.
export function gateImport(target){
  let enter,release;
  const started=new Promise(resolve=>{enter=resolve;}),promise=new Promise(resolve=>{release=resolve;});
  globalThis.__nx34aImportGate={enter,promise};
  const hook=registerHooks({load(url,context,next){
    const result=next(url,context);
    if(url!==target)return result;
    const source=typeof result.source==='string'?result.source:Buffer.from(result.source).toString('utf8');
    return {...result,source:'globalThis.__nx34aImportGate.enter(); await globalThis.__nx34aImportGate.promise;\n'+source};
  }});
  return {started,release(){release();hook.deregister();delete globalThis.__nx34aImportGate;}};
}
