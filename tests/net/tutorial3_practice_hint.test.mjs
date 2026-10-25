import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeDocument } from './dom_stub.mjs';
import { createPracticeUI } from '../../js/ui/tutorial3_practice.js';
import { questNpcPublicPoints } from '../../js/quest_mapbridge.js';
import { setLang } from '../../js/i18n.js';

test('D3-30: T11 hint and voucher action use canonical Yen lake desk in both languages',async()=>{
  globalThis.document=makeDocument();
  const npcs=JSON.parse(await readFile(new URL('../../content/dot3q/npcs.json',import.meta.url),'utf8')).npcs;
  const yen=npcs.find(n=>n.id==='yen_tra');assert.equal(yen.landmarkId,'lake');
  const points=questNpcPublicPoints(npcs,{station:{x:0,z:0},lake:{x:100,z:0},quanhoa:{x:200,z:0}});
  const pos={x:206,z:4};let consumed=0,signals=0;
  const solo={state:{passport:[]},consumeVoucher(){consumed++;},signal(){signals++;},save(state){this.state=state;}};
  const ctx={signs:[{lm:{id:'station',x:0,z:0}}],questEntries:[{id:'yen_tra',...points.yen_tra}],pState:{pos},ui:{toast(){}}};
  const ui=createPracticeUI({ctx,solo,online:false,tutorial:()=>({step:'T11'}),render(){}});
  try{
    setLang('en');let panel=document.createElement('section');ui.controls(panel);
    assert.match(panel.textContent,/Hồ Tam Bạc \(lake\)/);assert.doesNotMatch(panel.textContent,/Quán hoa/);
    await ui.submit('voucher');assert.equal(consumed,0,'wrong Quan Hoa location cannot redeem the voucher');
    pos.x=points.yen_tra.x;pos.z=points.yen_tra.z;
    await ui.submit('voucher');assert.equal(consumed,1);assert.ok(signals>0,'canonical lake desk completes the lesson');
    setLang('vi');panel=document.createElement('section');ui.controls(panel);
    assert.ok(panel.textContent.includes('H\u1ed3 Tam B\u1ea1c'));assert.equal(panel.textContent.includes('Qu\u00e1n hoa'),false);
  }finally{setLang('vi');}
});
