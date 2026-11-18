import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSoloShop,readSoloFunds} from '../../js/interior/solo-shop.js';
import {CLOTHES} from '../../js/shared/economy.js';
import {FURNITURE} from '../../js/shared/home.js';
import {readFileSync} from 'node:fs';
test('solo shop ownership, HOME furniture and shared earned balance survive reopen',async()=>{
 const data=new Map();globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 localStorage.setItem('hp3d.interior.solo.v1',JSON.stringify({balance:42000}));assert.equal(readSoloFunds().balance,42000);
 localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify({balance:2000000,earned:123}));
 const shop=createSoloShop(),buy=async item=>shop.economy('POST',{action:'buy',item});
 await buy(CLOTHES[0].id);await buy(FURNITURE[0].id);
 assert.equal(JSON.parse(localStorage.getItem('hp3d.home.solo.v1')).items[0],FURNITURE[0].id);
 const balance=readSoloFunds().balance;await buy(CLOTHES[0].id);assert.equal(readSoloFunds().balance,balance);
 await shop.economy('POST',{action:'equip',item:CLOTHES[0].id});
 const state=(await createSoloShop().economy()).data;assert.equal(state.equipped,CLOTHES[0].look);assert.ok(state.items.includes(CLOTHES[0].id));assert.equal(readSoloFunds().earned,123);
 assert.equal((await buy('unknown')).ok,false);
 localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify({balance:0,earned:123}));
 assert.equal((await buy(CLOTHES[1].id)).error,'insufficient_funds');assert.equal(readSoloFunds().balance,0);
 assert.equal((await shop.economy('POST',{action:'equip',item:CLOTHES[1].id})).error,'not_owned');
 // The QUAN NPC sale credits this exact balance; shopping can spend the newly earned money.
 localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify({balance:CLOTHES[1].price,earned:123}));
 assert.equal((await buy(CLOTHES[1].id)).ok,true);assert.equal(readSoloFunds().balance,0);
});
test('solo UI permits wallet and room notifications remain visible; network continues indoors',()=>{
 const source=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8');
 assert.match(source('js/phone/wallet.js'),/solo:true/);assert.match(source('js/interior/index.js'),/openPhone\('wallet'\)/);
 assert.doesNotMatch(source('css/interior.css'),/#toast\{display:none/);
 assert.match(source('js/main.js'),/if \(gameCtx.interior\?\.active \|\| gameCtx.home\?\.active\) \{\s*net\?\.preFrame\(dt, true\);\s*net\?\.frame/);
});
