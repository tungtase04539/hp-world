// Test-only launch adapter. Real Playwright objects, one game-shot native owner.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const realPath=process.env.PW_REAL_PATH;
if(!realPath||realPath===process.env.PW_PATH)throw Error('NX08 PW_REAL_PATH must be saved before PW_PATH');
const real=await import(realPath.startsWith('file:')?realPath:pathToFileURL(realPath).href);
const session=JSON.parse(fs.readFileSync(process.env.NX08_SESSION,'utf8'));
const log=event=>fs.appendFileSync(session.clientLog,JSON.stringify({at:new Date().toISOString(),pid:process.pid,cwd:process.cwd(),stage:process.env.NX08_STAGE??'work',...event})+'\n');
const denied=name=>(...args)=>{log({event:'rejected',name});throw Error('NX08 forbids native '+name);};
const chromium=new Proxy(real.chromium,{get(target,key){
 if(key==='launch')return async options=>{
  log({event:'launch-request',options});
  const browser=await target.connectOverCDP(session.cdpURL,{timeout:30000});
  const contexts=new Set(),newContext=browser.newContext.bind(browser),close=browser.close.bind(browser);
  browser.newContext=async options=>{const context=await newContext({...options,serviceWorkers:'block'});contexts.add(context);context.on('close',()=>contexts.delete(context));await context.route('**/*',route=>route.continue());context.on('page',page=>page.on('response',async response=>{if(/\.(?:m?js|css|html|json)(?:[?#]|$)/.test(response.url()))try{const body=await response.body();log({event:'served-source',url:response.url(),status:response.status(),bytes:body.length,sha256:createHash('sha256').update(body).digest('hex')});}catch(error){log({event:'source-read-error',url:response.url(),error:String(error)});}}));return context;};
  // connectOverCDP Browser.close disconnects its client; it does not own Chromium.
  browser.close=async()=>{for(const context of contexts)await context.close();await close();const health=await fetch(session.cdpURL+'/json/version',{signal:AbortSignal.timeout(5000)}).then(r=>r.json());if(!health.webSocketDebuggerUrl)throw Error('NX08 owner unavailable after disconnect');log({event:'disconnect',ownerAlive:true});};
  log({event:'connected'});return browser;
 };
 if(key==='launchPersistentContext'||key==='launchServer')return denied(String(key));
 const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;
}});
const block=(engine,name)=>new Proxy(engine,{get(target,key){if(/^launch/.test(String(key)))return denied(name+'.'+String(key));const v=Reflect.get(target,key);return typeof v==='function'?v.bind(target):v;}});
export {chromium};
export const firefox=block(real.firefox,'firefox'),webkit=block(real.webkit,'webkit'),selectors=real.selectors,devices=real.devices,errors=real.errors,request=real.request;
export const _electron=block(real._electron,'electron'),_android=block(real._android,'android');
export default {...real.default,chromium,firefox,webkit,_electron,_android};
