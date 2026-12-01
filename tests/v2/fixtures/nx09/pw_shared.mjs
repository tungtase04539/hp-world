// Child runners may attach to NX09's one game-shot owner, never launch another.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
if (!process.env.PW_REAL_PATH || !process.env.G3C_SESSION) throw Error('NX09 shared session environment required');
const real = await import(pathToFileURL(process.env.PW_REAL_PATH).href);
const session = JSON.parse(fs.readFileSync(process.env.G3C_SESSION, 'utf8'));
const trace = (action,details={}) => {
  if (process.env.NX09_TRACE) fs.appendFileSync(process.env.NX09_TRACE, JSON.stringify({at:new Date().toISOString(),pid:process.pid,ppid:process.ppid,action,...details})+'\n');
};
const connect = async (action) => {
  trace(action);
  const browser = await real.chromium.connectOverCDP(session.cdpURL);
  const close = browser.close.bind(browser),newContext=browser.newContext.bind(browser),owned=new Set();
  browser.newContext=async options=>{const context=await newContext({serviceWorkers:'block',...options});owned.add(context);return context;};
  browser.close = async () => {
    for(const context of owned)await context.close();owned.clear();trace('disconnect');await close();
    await fetch(session.cdpURL+'/json/version').then(r=>{if(!r.ok)throw Error('owner lost');});trace('owner-still-alive');
  };
  return browser;
};
const forbidden = () => { trace('native-launch-rejected'); throw Error('NX09 forbids an additional native browser'); };
export const chromium = new Proxy(real.chromium, {get(target,key){
  if (key==='launch') return ()=>connect('launch-bridged');
  if (key==='connectOverCDP') return ()=>connect('connect-over-cdp');
  if (key==='launchPersistentContext' || key==='connect') return forbidden;
  const value=target[key]; return typeof value==='function'?value.bind(target):value;
}});
export const firefox = new Proxy(real.firefox,{get(){return forbidden;}});
export const webkit = new Proxy(real.webkit,{get(){return forbidden;}});
export const devices = real.devices, errors = real.errors, request = real.request, selectors = real.selectors;
export default {...real.default,chromium,firefox,webkit,devices,errors,request,selectors};
