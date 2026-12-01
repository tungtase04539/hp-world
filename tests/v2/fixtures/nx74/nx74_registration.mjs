import assert from 'node:assert/strict';
import {startServer,FEATURES} from '../../../../server/src/main.js';
import {testConfig} from '../../../../server/test/helpers/client.mjs';
import {nullLogger} from '../../../../server/src/log.js';
import {scope,failed} from './nx74_resources.mjs';
import {checkpoint} from './nx74_control.mjs';

export {host} from './nx74_host.mjs';
export async function boot(enabled,omit=false,{t,start=startServer,signal=t?.signal}={}){
 const owner=scope(t,{signal});
 // Registration can fail before startServer returns an app. Own every hook as it
 // is installed; the runtime's failure undo closes DB/transports, but not hooks.
 const capture={async register(app){
  await checkpoint('registration:database-and-transports-created',{signal});
  const onStop=app.onStop;
  app.onStop=fn=>{const once=owner.defer(fn,'server-feature-stop');onStop(once);};
 }};
 try {
  const features=omit?FEATURES.filter(([n])=>n!=='game/v2'):FEATURES;
  const app=await owner.acquire(()=>start({config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled}},log:nullLogger,ports:{game:0,admin:0},features:[['nx74_capture_owner',capture],...features]}),app=>app.stop('nx74-fixture'),'server');
  const url=`http://127.0.0.1:${app.ports.game}`;
  const response=await fetch(url+'/v1/npc',{signal:AbortSignal.any([AbortSignal.timeout(5000),...(signal?[signal]:[])]),headers:{connection:'close'}});
  await response.text();assert.equal(response.status,enabled&&!omit?401:404,'NPC HTTP readiness');
  return {app,url,close:owner.close,snapshot:()=>structuredClone({routes:app.http.routes,adminRoutes:app.admin.routes,timerCount:app.timers.count})};
 }catch(error){return failed(owner,error);}
}
