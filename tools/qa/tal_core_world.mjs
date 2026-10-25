import {openGame} from './launch.mjs';
import fs from 'node:fs';
import {startServer} from '../../server/src/main.js';
import {testConfig} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
import {nullLogger} from '../../server/src/log.js';
import {ledger} from '../../server/src/game/quest3_store.js';
import assert from 'node:assert/strict';
const out=process.env.HPW_TAL_CORE_OUT||'C:/Users/Admin/hp-world-work/phaseD/talent/core-evidence';
fs.mkdirSync(out,{recursive:true});
for(const quality of process.env.HPW_TAL_ONLINE_ONLY==='1'?[]:['lite','full']){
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
  if(process.env.HPW_TAL_INTEGRATE==='1'){
   // Talent fixture represents a returning resident; onboarding is tested separately.
   // Seed before connecting so its automatic writes cannot race this test's actions.
   await app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true)',[auth.account.id]);
   await app.get('talents').state(auth.account.id);
   await app.db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[auth.account.id]);
   await app.db.query("INSERT INTO game.talent_unlocks VALUES($1,'story.1.3.claimed','testOnly:chapter1',0)",[auth.account.id]);
   await app.db.tx(q=>ledger(q,auth.account.id,'tal-integrate:opening:'+auth.account.id,'fixture',100000));
  }
  // Only disposable local Auth credentials enter this browser; never log/store them in evidence.
  const initialStorage={'hp3d.mp.v1':JSON.stringify({[origin]:{refreshToken:auth.refreshToken,account:auth.account}}),'hp3d.serverTrust':JSON.stringify(['127.0.0.1:'+gamePort])};
  const g=await openGame({port,quality,initialStorage,extra:'&quest3=1&server='+encodeURIComponent(origin)});
  const rejected=[];
  g.pg.on('response',response=>{if(response.status()>=400&&response.url().includes('/v1/')){
   const request=response.request();let kind;try{kind=JSON.parse(request.postData()||'{}').kind;}catch{}
   rejected.push({status:response.status(),path:new URL(response.url()).pathname,kind});
  }});
  try{
   if(!g.hpReadyMs)throw Error('online_game_not_ready');
   await g.pg.waitForFunction(()=>window.__hp.net?.status().conn==='live',{timeout:30000});
   await g.pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('talents');});await g.pg.waitForTimeout(1500);
   await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
   if(process.env.HPW_TAL_INTEGRATE==='1'){
    const root=g.pg.locator('[data-coach="app.talents"]');
    await root.locator('[data-coach="talent.branch.craft"]').click();
    await root.getByRole('button',{name:'Chọn nhánh đầu',exact:true}).click();
    await g.pg.waitForTimeout(700);
    await root.locator('[data-coach="talent.node.craft.t1"]').click();
    await root.locator('[data-coach="talent.confirm"]').click();
    await g.pg.waitForTimeout(700);
    assert.ok((await app.get('talents').state(auth.account.id)).nodes.includes('craft.t1'));
    // Disposable stall fixture: verify the learned utility through the real phone
    // and QUAN HTTP state, rather than checking a modifier in isolation.
    await app.db.query("INSERT INTO player_quan(account_id,name,zone,x,z,open,dish_id,ingredients) VALUES($1,'Bếp thử','cho_sat',0,0,true,'banh_mi_cay',2)",[auth.account.id]);
    await g.pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('quan');});
    await g.pg.getByText('Xem trước: Rửa rau → Nêm nước → Dọn bát',{exact:true}).waitFor({timeout:15000});
    await g.pg.getByText('Đủ nguyên liệu cho một phần.',{exact:true}).waitFor();
    await g.pg.screenshot({path:out+'/craft-preview-'+quality+'.png'});
    await g.pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('talents');});
    await root.locator('[data-coach="talent.branch.craft"]').waitFor();
    const openingWallet=(await app.db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[auth.account.id])).balance;
    await root.getByRole('button',{name:'Đổi thiên phú',exact:true}).click();
    await root.getByRole('button',{name:'Xem trước phân bổ mới',exact:true}).click();
    await root.locator('[data-coach="talent.branch.trade"]').click();
    await root.locator('[data-coach="talent.node.trade.t1"]').click();
    await root.locator('[data-coach="talent.confirm"]').click();
    await root.locator('input[type="checkbox"]').check();
    await root.getByRole('button',{name:'Xác nhận phân bổ mới',exact:true}).click();
    await g.pg.waitForTimeout(700);
    const changed=await app.get('talents').state(auth.account.id);
    assert.deepEqual(changed.nodes,['trade.t1']);
    const receipt=await app.db.one("SELECT response FROM game.talent_receipts WHERE account_id=$1 AND response->'result'->>'kind'='respec_apply'",[auth.account.id]);
    assert.ok(receipt);assert.deepEqual(receipt.response.snapshot.nodes,['trade.t1']);
    assert.equal((await app.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='talent_respec'",[auth.account.id])).n,1);
    assert.equal((await app.db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[auth.account.id])).balance,openingWallet-30000);
    await g.pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('quan');});
    await g.pg.getByRole('heading',{name:'Quán của mình',exact:true}).waitFor();
    await g.pg.getByRole('heading',{name:'Bếp thử',exact:true}).waitFor();
    assert.equal(await g.pg.getByText('Xem trước: Rửa rau → Nêm nước → Dọn bát',{exact:true}).count(),0);
    await g.pg.evaluate(async()=>{const phone=await import('/js/phone/registry.js');phone.openPhone('talents');});
   }
  const metadata=await g.pg.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu,conn:window.__hp.net.status().conn,app:document.querySelector('[data-coach="app.talents"]')?.textContent}));
   await g.pg.screenshot({path:out+'/online-'+quality+'.png'});fs.writeFileSync(out+'/online-'+quality+'.json',JSON.stringify({metadata,rejected,failedResponses:g.failedResponses,errors:g.errors},null,2));
   if(g.errors.length)throw Error('online_javascript_errors');
  }finally{await g.close();}
 }
}finally{await app.stop();}
fs.writeFileSync(out+'/quick_review.html','<!doctype html><meta charset="utf-8"><title>TAL CORE functional review</title>'+['solo-lite','solo-full','online-lite','online-full'].map(n=>`<h2>${n}</h2><a href="${n}.json">Metadata / JS errors</a><p><img src="${n}.png" style="max-width:100%"></p>`).join(''));
