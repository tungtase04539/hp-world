import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {capturePhoneNet} from './ov5_net.mjs';
export async function verifyTalents({pages,fixture,db,out}){
 const evidence={fixture:'Returning residents: level 1, all six TOUR chapter unlocks, opening funds and stall. No fixture effect, receipt or command result.',clients:[]};
 const save=()=>fs.writeFileSync(path.join(out,'talents.json'),JSON.stringify(evidence,null,2));
 for(const [i,p]of pages.entries()){
  const mobile=i>=2,press=l=>mobile?l.tap():l.click();
  const id=fixture.tokens[i].account.id;
  await capturePhoneNet(p);
  // GPU queueing can outlast the original fixture access token. Use the live
  // client's normal refresh path; do not extend server token expiry for QA.
  const state=async()=>{const data=await p.evaluate(()=>ov5FeatureNet.talents.state());assert.equal(data.apiVersion,1,JSON.stringify(data));return data;};
  await state();
  await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
  for(let chapter=1;chapter<=6;chapter++)await db.query('INSERT INTO game.talent_unlocks VALUES($1,$2,$3,0) ON CONFLICT DO NOTHING',[id,`story.${chapter}.3.claimed`,`testOnly:ov3:chapter${chapter}`]);
  await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
  await press(p.getByRole('button',{name:'Ra phố',exact:true}));
  await p.waitForFunction(()=>!__hp.interior.active);
  const phone=async app=>p.evaluate(async app=>(await import('/js/phone/registry.js')).openPhone(app),app);
  await phone('talents');
  const root=p.locator('[data-coach="app.talents"]');
  await press(root.locator('[data-coach="talent.branch.craft"]'));
  await press(root.getByRole('button',{name:'Chọn nhánh đầu',exact:true}));
  await p.waitForTimeout(800);
  await press(root.locator('[data-coach="talent.node.craft.t1"]'));
  await press(root.locator('[data-coach="talent.confirm"]'));await p.waitForTimeout(800);
  assert.ok((await state()).nodes.includes('craft.t1'));
  await db.query("INSERT INTO game.player_quan(account_id,name,zone,x,z,open,dish_id,ingredients) VALUES($1,'Bếp thử','cho_sat',0,0,true,'banh_mi_cay',2)",[id]);
  await phone('quan');
  const preview=p.getByText('Xem trước: Rửa rau → Nêm nước → Dọn bát',{exact:true});
  await preview.waitFor();
  await p.screenshot({path:path.join(out,`talent-learn-${i+1}.png`)});
  const before=await db.one('SELECT balance FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]);
  await phone('talents');
  await press(root.getByRole('button',{name:'Đổi thiên phú',exact:true}));
  await press(root.getByRole('button',{name:'Xem trước phân bổ mới',exact:true}));
  await press(root.locator('[data-coach="talent.branch.trade"]'));
  await press(root.locator('[data-coach="talent.node.trade.t1"]'));
  await press(root.locator('[data-coach="talent.confirm"]'));
  if(mobile)await root.locator('input[type="checkbox"]').tap();else await root.locator('input[type="checkbox"]').check();
  await press(root.getByRole('button',{name:'Xác nhận phân bổ mới',exact:true}));await p.waitForTimeout(800);
  const changed=await state();assert.deepEqual(changed.nodes,['trade.t1']);
  const receipt=await db.one("SELECT response FROM game.talent_receipts WHERE account_id=$1 AND response->'result'->>'kind'='respec_apply'",[id]);
  assert.deepEqual(receipt.response.snapshot.nodes,['trade.t1']);
  assert.equal((await db.one("SELECT count(*)::int n FROM game.wallet_ledger WHERE account_id=$1 AND source='talent_respec'",[id])).n,1);
  assert.equal((await db.one('SELECT balance FROM game.wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance,before.balance-30000);
  await phone('quan');await p.locator('.a4-quan-summary').getByRole('heading',{name:'Bếp thử',exact:true}).waitFor();assert.equal(await preview.count(),0);
  await p.screenshot({path:path.join(out,`talent-respec-${i+1}.png`)});
  evidence.clients.push({client:i+1,mobile,input:mobile?'touch':'mouse',learned:'craft.t1',immediatePreview:true,respec:['trade.t1'],previewRemoved:true,fee:30000,charges:1});save();
 }
 assert.equal(evidence.clients.length,4);evidence.status='PASS';save();
}
