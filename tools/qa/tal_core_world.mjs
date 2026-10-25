import {openGame} from './launch.mjs';
import fs from 'node:fs';
import {startServer} from '../../server/src/main.js';
import {testConfig} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
import {nullLogger} from '../../server/src/log.js';
const out=process.env.HPW_TAL_CORE_OUT||'C:/Users/Admin/hp-world-work/phaseD/talent/core-evidence';
fs.mkdirSync(out,{recursive:true});
for(const quality of ['lite','full']){
 const g=await openGame({port:Number(process.env.HPW_TAL_CORE_PORT||10400),quality,extra:'&solo=1&quest3=1'});
 try{
  if(!g.hpReadyMs)throw Error('game_not_ready');
  await g.pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('talents');});
  await g.pg.waitForTimeout(1500);
  await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  const metadata=await g.pg.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu,app:document.querySelector('[data-coach="app.talents"]')?.textContent}));
  await g.pg.screenshot({path:out+'/solo-'+quality+'.png'});
  fs.writeFileSync(out+'/solo-'+quality+'.json',JSON.stringify({metadata,errors:g.errors},null,2));
  if(g.errors.length)throw Error('javascript_errors');
 }finally{await g.close();}
}

const port=Number(process.env.HPW_TAL_CORE_PORT||10400),gamePort=port+1,adminPort=port+2;
const origin='http://127.0.0.1:'+gamePort;
const config=testConfig({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',ALLOWED_ORIGINS:'http://127.0.0.1:'+port,PUBLIC_WS_URL:'ws://127.0.0.1:'+gamePort+'/play'});
const app=await startServer({config,log:nullLogger,ports:{game:gamePort,admin:adminPort}});
try{
 for(const quality of ['lite','full']){
  const auth=await guest({app,game:origin},quality==='lite'?'TalCoreLite':'TalCoreFull');
  // Only disposable local Auth credentials enter this browser; never log/store them in evidence.
  const initialStorage={'hp3d.mp.v1':JSON.stringify({[origin]:{refreshToken:auth.refreshToken,account:auth.account}}),'hp3d.serverTrust':JSON.stringify(['127.0.0.1:'+gamePort])};
  const g=await openGame({port,quality,initialStorage,extra:'&quest3=1&server='+encodeURIComponent(origin)});
  try{
   if(!g.hpReadyMs)throw Error('online_game_not_ready');
   await g.pg.waitForFunction(()=>window.__hp.net?.status().conn==='live',{timeout:30000});
   await g.pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('talents');});await g.pg.waitForTimeout(1500);
   await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  const metadata=await g.pg.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu,conn:window.__hp.net.status().conn,app:document.querySelector('[data-coach="app.talents"]')?.textContent}));
   await g.pg.screenshot({path:out+'/online-'+quality+'.png'});fs.writeFileSync(out+'/online-'+quality+'.json',JSON.stringify({metadata,errors:g.errors},null,2));
   if(g.errors.length)throw Error('online_javascript_errors');
  }finally{await g.close();}
 }
}finally{await app.stop();}
fs.writeFileSync(out+'/quick_review.html','<!doctype html><meta charset="utf-8"><title>TAL CORE functional review</title>'+['solo-lite','solo-full','online-lite','online-full'].map(n=>`<h2>${n}</h2><a href="${n}.json">Metadata / JS errors</a><p><img src="${n}.png" style="max-width:100%"></p>`).join(''));
