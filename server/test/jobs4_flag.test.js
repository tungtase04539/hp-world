import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from '../src/api/jobs4.js';
import * as v2registry from '../src/game/v2/registry.js';
import {v2bus} from '../src/game/v2/bus.js';
import {startServer,FEATURES} from '../src/main.js';
import {testConfig} from './helpers/client.mjs';
import {nullLogger} from '../src/log.js';
const routes=[['GET','/v1/jobs4'],...['accept','finish','group/create','group/join','group/leave','group/start'].map(p=>['POST','/v1/jobs4/'+p])];
async function boot(enabled,empty=false){
 const config={...testConfig({TRANSPORT:'ws'}),...(enabled===undefined?{}:{v2:{enabled}})};
 const features=empty?FEATURES.map(([name,mod])=>[name,name==='game/v2'?{register:app=>v2registry.register(app,{features:[]})}:mod]):FEATURES;
 const app=await startServer({config,log:nullLogger,ports:{game:0,admin:0},features});
 return {app,snapshot:()=>({routes:app.http.routes,adminRoutes:app.admin.routes,timerCount:app.timers.count})};
}
const url=app=>'http://127.0.0.1:'+app.ports.game;
test('disabled direct register makes zero app calls',async()=>{
 const old=process.env.V2_ENABLED;delete process.env.V2_ENABLED;
 try{const app=new Proxy({config:{v2:{enabled:false}}},{get(target,key){if(key!=='config')throw Error('unexpected app access '+String(key));return target[key];}});await register(app);}
 finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});
test('full server flag off: unset and zero equal empty registry route/timer baseline',async()=>{
 const old=process.env.V2_ENABLED;
 try{for(const value of [undefined,'0']){
  if(value===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=value;
  let baseline;for(const empty of [true,false]){const {app,snapshot}=await boot(undefined,empty);
   try{if(empty)baseline=snapshot();else assert.deepEqual(snapshot(),baseline);
    const response=await fetch(url(app)+'/v1/jobs4');assert.equal(response.status,404);
   }finally{await app.stop();}
  }
 }}finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});
test('enabled full FEATURES discover jobs4, all routes authenticate and stop releases bus',async()=>{
 const {app}=await boot(true);
 try{for(const [method,path]of routes){const response=await fetch(url(app)+path,{method,...(method==='POST'?{headers:{'content-type':'application/json'},body:'{}'}:{})});assert.equal(response.status,401,path);}}
 finally{await app.stop();}assert.equal(v2bus.size(),0);
});
