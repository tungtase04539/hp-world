// Actual game + authenticated local HTTP/WS/PGlite. No production services.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { bootTestServer } from '../../server/test/helpers/client.mjs';
import { guest } from '../../server/test/core_util.mjs';
import { openGame } from './launch.mjs';
const out=new URL('../../phaseD/tut/review/',import.meta.url);
const server=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:10131,admin:10132}});
let g;const results=[];
try{
  const auth=await guest(server,'BanNhapMon');
  g=await openGame({port:10130,quality:'lite',extra:'&server='+encodeURIComponent(server.game),initialStorage:{'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})}});
  const p=g.pg;console.log('booted',await p.evaluate(()=>window.__hp?.net?.status?.()));await p.waitForFunction(()=>window.__hp?.net?.status?.().mode==='online',null,{timeout:45000});
  await p.waitForFunction(()=>document.querySelector('#resident-coach:not([hidden])'));
  await p.keyboard.press('Escape');
  // Skip the physical lessons with their public control, then learn phone operations.
  for(let i=0;i<9;i++){await p.locator('[data-coach="resident.skip"]').click();}
  await p.keyboard.press('p');
  await p.locator('[data-coach="app.contacts"]').click();
  // The guide was not physically met in this abbreviated network run: skip only its call.
  await p.locator('#phoneClose').click();
  await p.locator('[data-coach="resident.skip"]').click();
  await p.keyboard.press('p');await p.locator('[data-coach="app.quests"]').click();
  await p.keyboard.press('p');await p.locator('[data-coach="app.wallet"]').click();
  await p.keyboard.press('p');await p.locator('[data-coach="app.settings"]').click();
  await p.keyboard.press('p');await p.locator('[data-coach="app.resident-guide"]').click();
  await p.screenshot({path:new URL('game-online-guide.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  await p.locator('[data-coach="resident.analytics"]').check();
  await p.waitForTimeout(1000);
  assert.equal((await server.app.get('resident').read(auth.account.id)).analyticsConsent,true);
  await p.locator('[data-coach="resident.analytics"]').uncheck();await p.waitForTimeout(1000);
  assert.equal((await server.app.get('resident').read(auth.account.id)).analyticsConsent,false);
  results.push({case:'real online phone apps + consent/revoke',pass:true});
  await p.waitForTimeout(11000);
  const before=await server.app.get('resident').read(auth.account.id);
  for(const id of ['phone','contacts','notebook','wallet','settings','guide'])assert.equal(before.progress.done[id],'done',id);
  await p.reload();await p.waitForFunction(()=>window.__hp?.resident);await p.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog.demo-dialog[open]'))dialog.close();document.getElementById('startBtn').click();});await p.waitForFunction(()=>window.__hp?.net?.status?.().mode==='online');await p.waitForTimeout(1500);
  const after=await p.evaluate(()=>window.__hp.resident.progress.state);
  for(const id of ['phone','contacts','notebook','wallet','settings','guide'])assert.equal(after.done[id],'done',id);
  results.push({case:'online reload restores server progress',pass:true});
  assert.deepEqual(g.errors,[]);
}finally{
  if(g)console.log('final browser state',await g.pg.evaluate(()=>({net:window.__hp?.net?.status?.(),dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.textContent.slice(0,180)),title:document.querySelector('#titleScreen')?.className})).catch(()=>null));
  fs.writeFileSync(new URL('online-results.json',out),JSON.stringify({results,errors:g?.errors||[]},null,2));
  await g?.close();await server.app.stop();
}
console.log(JSON.stringify(results));
