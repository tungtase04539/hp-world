import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {capturePhoneNet} from './ov5_net.mjs';
import {itemById,TIERS,SPIN_PRICE} from '../../js/shared/economy.js';
// Full game/phone, genuine HTTP receipts, independent fixture-funded account.
export async function verifyWorldWallet({pages,fixture,db,out,relocate}){
 const actor=Number(process.env.ONLINE_VERIFY_WALLET_CLIENT||1);
 assert.ok(Number.isInteger(actor)&&actor>=0&&actor<pages.length);
 const a=pages[actor],peer=pages[actor===0?1:0],account=fixture.tokens[actor].account.id;
 const mobile=actor>=2,press=l=>mobile?l.tap():l.click();
 await capturePhoneNet(a);
 const evidence={scope:'Full release 3D game and phone, 2 PC/2 emulated phones present; fixture Auth and 20m capital; no income timing claim',client:actor+1,mobile,input:mobile?'touch':'mouse',transactions:[]};
 const save=()=>fs.writeFileSync(path.join(out,'world-wallet.json'),JSON.stringify(evidence,null,2));save();
 for(const p of pages)if(await p.evaluate(()=>!!__hp.interior.active))await p.getByRole('button',{name:'Ra phố',exact:true}).click();
 if(relocate)await relocate([0,1,2,3],{x:40,z:45});
 else {
  // Same accepted-position fixture as the shared-interior runner, not a client
  // teleport or a fabricated receipt. Bring peers into the actual AOI.
  const file=path.join(fixture.scratch,'positions.json'),positions=JSON.parse(fs.readFileSync(file,'utf8'));
  for(const token of fixture.tokens.slice(0,4))positions[token.account.id]={x:40,z:45};
  fs.writeFileSync(file,JSON.stringify(positions));
  for(const p of pages)await p.waitForFunction(()=>Math.hypot(__hp.pState.pos.x-40,__hp.pState.pos.z-45)<5);
 }
 const latest=await db.one('SELECT balance,balance_version FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[account]);
 await db.query("INSERT INTO game.wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',20000000,$3,$4)",[account,crypto.randomUUID(),Number(latest.balance)+20000000,Number(latest.balance_version)+1]);
 await peer.evaluate(async()=>{
  const registry=await import('/js/phone/registry.js');
  const remove=registry.registerPhoneApp({id:'ov5-wallet-probe',title:{vi:'QA'},icon:'/assets/uikit/icons/quest.svg',solo:false,mount(host,ctx){window.ov5Net=ctx.net;}});
  registry.openPhone('ov5-wallet-probe');registry.closePhone();remove();
  window.ov5Looks=[];ov5Net.social.on('look',m=>ov5Looks.push({netId:m.netId,bytes:Array.from(m.bytes)}));
 });
 await a.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/phone/registry.js')).openPhone('wallet');});
 const root=a.locator('.pc-wallet');await root.locator('article').first().waitFor();
 const click=async(selector,action,item)=>{
  const before=await db.one('SELECT balance FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[account]);
  const [response]=await Promise.all([a.waitForResponse(r=>r.url().endsWith('/v1/economy')&&r.request().method()==='POST'&&r.request().postDataJSON()?.action===action&&r.request().postDataJSON()?.item===item),press(root.locator(selector))]);
  const result=await response.json();assert.equal(response.status(),200,JSON.stringify(result));
  const request=response.request().postDataJSON();
  await a.waitForTimeout(700);
  assert.equal(Number((await db.one('SELECT count(*) n FROM game.economy_receipts WHERE account_id=$1 AND request_id=$2',[account,request.requestId])).n),1);
  const expectedDelta=action==='spin'?-(result.free?0:SPIN_PRICE)+result.refund:action==='equip'?0:-(action==='rent'?itemById(item).rent:action==='upgrade'?TIERS[result.tier].price:itemById(item).price);
  const after=await db.one('SELECT balance FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[account]);
  assert.equal(Number(after.balance)-Number(before.balance),expectedDelta,'exact catalogue debit/refund');
  assert.equal(Number(after.balance),result.balance);
  const ledger=(await db.query("SELECT id,amount,idempotency_key FROM game.wallet_ledger WHERE account_id=$1 AND (idempotency_key=$2 OR idempotency_key=$2||':debit' OR idempotency_key=$2||':refund') ORDER BY id",[account,`econ:${account}:${request.requestId}`])).rows;
  assert.equal(ledger.reduce((n,r)=>n+Number(r.amount),0),expectedDelta);
  assert.equal(ledger.filter(r=>Number(r.amount)<0).length,action==='equip'||action==='spin'&&result.free?0:1);
  evidence.transactions.push({request,result,before:Number(before.balance),after:Number(after.balance),expectedDelta,ledger});
  save();
 };
 await click('[data-coach="wallet.action.buy.n2_phuong_do"]','buy','n2_phuong_do');
 await press(root.locator('[data-coach="wallet.owned"]'));
 await click('[data-coach="wallet.action.equip.n2_phuong_do"]','equip','n2_phuong_do');
 await peer.waitForFunction(async()=>{const {roleplayOf}=await import('/js/shared/roleplay.js');return ov5Looks.some(m=>roleplayOf(new Uint8Array(m.bytes)).outfit===32);});
 evidence.peerReceivedOutfit32=true;
 await a.screenshot({path:path.join(out,'world-wallet-wardrobe.png')});
 await press(root.locator('[data-coach="wallet.garage"]'));
 await click('[data-coach="wallet.action.rent.port_car"]','rent','port_car');
 await click('[data-coach="wallet.action.buy.port_bike"]','buy','port_bike');
 for(let tier=1;tier<=3;tier++)await click('[data-coach="wallet.action.upgrade.port_bike"]','upgrade','port_bike');
 const car=root.locator('article').filter({has:a.getByText('Xe dạo cảng',{exact:true})});
 await press(car.getByRole('button',{name:'Lấy xe',exact:true}));
 await a.waitForFunction(()=>__hp.vehicles.some(v=>v.economyRights?.owned===false&&v.economyRights.rentUntil));
 const bike=root.locator('article').filter({has:a.getByText('Xe phố',{exact:true})});
 await press(bike.getByRole('button',{name:'Lấy xe',exact:true}));
 await a.waitForFunction(()=>__hp.vehicles.some(v=>v.economyRights?.owned&&v.economyRights.tier===3));
 evidence.spawned=await a.evaluate(()=>__hp.vehicles.filter(v=>v.economyRights).map(v=>({type:v.type,rights:v.economyRights})));
 await a.screenshot({path:path.join(out,'world-wallet-garage.png')});
 await press(root.locator('[data-coach="wallet.wheel"]'));
 assert.match(await root.innerText(),/98%/);assert.match(await root.innerText(),/2%/);assert.match(await root.innerText(),/50/);
 await click('[data-coach="wallet.free-spin"] >> nth=0','spin','phuong');
 await click('[data-coach="wallet.action.spin.bien"]','spin','bien');
 await a.screenshot({path:path.join(out,'world-wallet-wheel.png')});
 for(const row of evidence.transactions){
  const before=await db.one('SELECT id,balance,balance_version FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[account]);
  const response=await a.evaluate(request=>ov5FeatureNet.economy('POST',request),row.request);assert.equal(response.ok,true,JSON.stringify(response));assert.deepEqual(response.data,row.result);
  assert.deepEqual(await db.one('SELECT id,balance,balance_version FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[account]),before,'receipt replay cannot debit/refund twice');
 }
 evidence.replayedExactlyOnce=true;evidence.status='PASS';
 fs.writeFileSync(path.join(out,'world-wallet.json'),JSON.stringify(evidence,null,2));
 await a.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
}
