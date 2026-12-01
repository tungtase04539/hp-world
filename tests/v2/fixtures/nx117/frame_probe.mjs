// Test-only observation of the real hook registry. Append an inspector without
// replacing on/emit or modifying any production file on disk.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const target=new URL('../../../../js/gamehooks.js',import.meta.url).href;
const observer=registerHooks({load(url,context,next){
  const result=next(url,context);
  if(url===target)return {...result,source:readFileSync(new URL(url),'utf8')+'\nexport const nx117FrameListeners=()=>hooks.get("frame")?.size??0;\n'};
  return result;
}});
export const gamehooks=await import(target);
observer.deregister();
export const frameListeners=()=>gamehooks.nx117FrameListeners();
