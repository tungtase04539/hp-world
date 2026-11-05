import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {V2_APPS} from '../../js/phone/v2_apps.js';

test('G0b pending phone apps mount locally, preserve titles/solo policy and clean up',async()=>{
 const {registerV2PhoneApps}=await import('../../js/phone/v2_pending.js');
 const apps=[],removed=[];
 const off=registerV2PhoneApps(app=>{apps.push(app);return()=>removed.push(app.id);});
 assert.equal(apps.length,9);assert.deepEqual(apps.map(a=>a.id),V2_APPS.map(a=>a.id));
 for(const [index,app] of apps.entries()){
  assert.equal(app.solo,V2_APPS[index].soloOk);assert.deepEqual(app.title,V2_APPS[index].title);
  const host={ownerDocument:{createElement:tag=>({tag})},replaceChildren(...children){this.children=children;}};
  app.mount(host,{lang:'vi'});assert.equal(host.children.length,1);assert.match(host.children[0].textContent,/đang được chuẩn bị/);
  app.mount(host,{lang:'en'});assert.match(host.children[0].textContent,/being prepared/);
 }
 off();assert.deepEqual(removed,apps.map(a=>a.id));
});

test('G0b client entry gates dynamic v2 imports and preserves Activities names',()=>{
 const main=fs.readFileSync(new URL('../../js/main.js',import.meta.url),'utf8');
 assert.match(main,/params\.get\('v2'\) === '1' \? await import\('\.\/v2\/registry\.js'\) : null/);
 assert.doesNotMatch(main,/^import .*from ['"].*(?:\/v2\/|v2_apps|v2_pending)/m);
 const activities=fs.readFileSync(new URL('../../js/phone/activities.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../../js/act3d/board-boot.js',import.meta.url),'utf8');
 for(const title of ['Đời sống phố','Câu cá & diều','Bàn cờ'])assert.ok(activities.includes(title));
});
