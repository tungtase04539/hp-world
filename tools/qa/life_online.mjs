import fs from 'node:fs';
import assert from 'node:assert/strict';
import { startServer,FEATURES } from '../../server/src/main.js';
import { testConfig } from '../../server/test/helpers/client.mjs';
import { nullLogger } from '../../server/src/log.js';
import { openGame } from './launch.mjs';
const origin='http://127.0.0.1:10051',out='phaseD/ld/evidence';fs.mkdirSync(out,{recursive:true});
const config=testConfig({QUEST3_ENABLED:'true',INVITE_REQUIRED:'false',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1',PUBLIC_WS_URL:'ws://127.0.0.1:10051/play',ALLOWED_ORIGINS:'http://127.0.0.1:10050,http://127.0.0.1:10051'});
const app=await startServer({config,log:nullLogger,features:[['qa/staging',{register(app){app.provide('quest3Staging',true);}}],...FEATURES],ports:{game:10051,admin:10052}});
const result={method:'Two rendered game contexts, real auth/HTTP/WebSocket, returning character position fixture near chess table. No fake accepted-position or activity result adapters.',checks:[]};let g,second;
async function account(nick,x){const r=await fetch(origin+'/v1/auth/guest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({nickname:nick,ageBand:'18+',deviceId:'life-'+crypto.randomUUID()})});assert.equal(r.status,200);const who=await r.json();await app.db.query('UPDATE characters SET pos_x=$1,pos_z=109,yaw=0 WHERE account_id=$2',[x,who.account.id]);return who;}
const storage=who=>({'hp3d.server':origin,'hp3d.mp.v1':JSON.stringify({[origin]:{refreshToken:who.refreshToken,account:who.account}}),'hp3d.progress.v1':JSON.stringify({flowers:2,food:true,discovered:['opera']})});
async function command(pg,action,extra={}){return pg.evaluate(async({action,extra})=>{const p=__hp.life.points.find(p=>p.id==='chess-opera');return __hp.life.command(p,action,extra);},{action,extra});}
try{
  const a=await account('BanCoMot',-24),b=await account('BanCoHai',-22);
  g=await openGame({port:10050,quality:'lite',viewport:{width:960,height:720},initialStorage:storage(a),extra:'&server='+encodeURIComponent(origin)});
  assert.ok(g.hpReadyMs);await g.pg.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});
  second=await g.br.newContext({viewport:{width:960,height:720}});await second.addInitScript(entries=>{for(const[k,v]of Object.entries(entries))localStorage.setItem(k,v);},storage(b));
  const pg=await second.newPage(),errors=[];pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto('http://127.0.0.1:10050/?quality=lite&qa=1&server='+encodeURIComponent(origin));await pg.waitForFunction(()=>window.__hp?.life,null,{timeout:120000});
  await pg.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();});
  await pg.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});
  await g.pg.waitForTimeout(1500);
  result.positions=[a,b].map(who=>{const s=app.get('sessions').byAccount.get(who.account.id);return {x:s.entity.x,z:s.entity.z,ageOfState:app.nowMs()-s.lastAcceptT};});
  assert.equal((await command(g.pg,'join')).ok,true);assert.equal((await command(pg,'join')).ok,true);result.checks.push('two players joined');
  assert.equal((await command(pg,'move',{from:27,to:36})).error,'wait_turn');result.checks.push('wrong turn rejected');
  const r=await command(g.pg,'move',{from:54,to:45});assert.equal(r.ok,true);assert.equal(r.game.ply,1);
  assert.equal((await command(pg,'poll')).game.ply,1);assert.equal((await command(pg,'move',{from:27,to:36})).game.ply,2);result.checks.push('both clients receive shared legal board');
  assert.equal((await command(pg,'resign')).game.winner,'red');assert.ok((await command(g.pg,'poll')).achievements.some(a=>a.achievement==='garden_chess'));result.checks.push('server award after resignation');
  await g.pg.evaluate(()=>__hp.life.open('chess-opera'));await g.pg.screenshot({path:out+'/online-chess-a.png'});await pg.evaluate(()=>__hp.life.open('chess-opera'));await pg.screenshot({path:out+'/online-chess-b.png'});
  result.errors=[...g.errors,...errors];assert.equal(result.errors.length,0);result.ok=true;
}catch(e){result.error=e.stack;throw e;}finally{fs.writeFileSync(out+'/online.json',JSON.stringify(result,null,2));await second?.close();await g?.close();await app.stop();}
