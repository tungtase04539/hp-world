// Two actual game clients in one Chrome/GPU slot. This is a focused regression,
// not a certification of the whole introduction. Local test identities only.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from '../../server/test/helpers/client.mjs';
import {guest,post} from '../../server/test/core_util.mjs';
import {openGame} from './launch.mjs';
const out=new URL('../../phaseD/tut/review_b/',import.meta.url),results=[],errors=[];
const s=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:10131,admin:10132}});
let g,ctxB;
const settleConsent=async p=>{
 const dialog=p.locator('#demoFeedbackDialog');
 await dialog.waitFor({state:'visible',timeout:15000}).catch(()=>{});
 if(await dialog.isVisible())await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
 if(await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
 // Advance the existing welcome dialogue with normal input before this focused replay.
 for(let i=0;i<20&&await p.locator('#dialogue').isVisible();i++){
  await p.locator('#dialogue').click();await p.waitForTimeout(100);
 }
};
try{
 const a=await guest(s,'NhapMonChu'),b=await guest(s,'NhapMonBan');
 const saved=auth=>JSON.stringify({[s.game]:{refreshToken:auth.refreshToken,account:auth.account}});
 g=await openGame({port:10130,quality:'lite',viewport:{width:1366,height:768},extra:'&server='+encodeURIComponent(s.game),initialStorage:{'hp3d.mp.v1':saved(a)}});
 const pa=g.pg;await pa.waitForFunction(()=>window.__hp?.net?.status?.().mode==='online');await settleConsent(pa);
 ctxB=await g.br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await ctxB.addInitScript(value=>localStorage.setItem('hp3d.mp.v1',value),saved(b));
 const pb=await ctxB.newPage();pb.on('pageerror',e=>errors.push(e.message));pb.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await pb.goto(pa.url());await pb.waitForFunction(()=>window.__hp?.resident,null,{timeout:120000});
 await pb.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();});
 await pb.waitForFunction(()=>window.__hp?.net?.status?.().mode==='online',null,{timeout:45000});
 await settleConsent(pb);if(await pb.locator('#rotateDismiss').isVisible())await pb.locator('#rotateDismiss').click();
 const open=async(p,id)=>p.evaluate(async id=>{const m=await import('/js/phone/registry.js');m.openPhone(id);},id);
 await pa.evaluate(()=>window.__hp.resident.practice('cohort'));await open(pa,'resident-social');await pa.locator('[data-coach="social.cohort"]').click();await pa.locator('[data-coach="social.npc.friend"]').waitFor();
 await pa.screenshot({path:new URL('online-cohort-npc.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
 const match=await post(s,'/v1/resident/cohort',{}, {authorization:'Bearer '+b.accessToken});assert.equal(match.status,200);assert.equal(match.body.members[0].id,a.account.id);results.push({case:'cohort opt-in, NPC fallback and same-stage matching on real server',pass:true});
 const code=await post(s,'/v1/friends/code',{}, {authorization:'Bearer '+a.accessToken});assert.equal(code.status,200);
 await pb.evaluate(()=>window.__hp.resident.practice('friend'));
 if(!await pb.locator('[data-coach="social.chat"]').isVisible())await pb.locator('[data-coach="hud.bottom"]').click();
 await pb.locator('[data-coach="social.chat"]').click();
 await pb.locator('[data-coach="social.players"]').click();await pb.locator('[data-coach="social.friends"]').click();await pb.locator('#frCodeIn').fill(code.body.code);
 await pb.screenshot({path:new URL('online-mobile-friend.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});await pb.locator('[data-coach="social.friend"]').click();
 await pb.waitForFunction(()=>document.getElementById('frCodeIn')?.value==='');
 const friends=await getJson(s.game+'/v1/friends',{headers:{authorization:'Bearer '+b.accessToken}});assert.equal(friends.body.friends.length,1);results.push({case:'friend via real mobile UI and server ACK',pass:true});
 await pb.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});await open(pa,'home');await pa.getByLabel('Quyền ghé nhà').selectOption('public');await pa.getByRole('button',{name:'Lưu quyền',exact:true}).click();await pa.locator('[data-coach="home.enter"]').click();await pa.waitForSelector('.homeRoom');
 await open(pb,'contacts');await pb.getByRole('button',{name:'Ghé nhà',exact:true}).first().click();await pb.waitForSelector('.homeRoom');
 await pa.waitForFunction(()=>window.__hp.home.snapshot.people.length===2);
 await pa.screenshot({path:new URL('online-desktop-home.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});await pb.screenshot({path:new URL('online-mobile-home.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
 results.push({case:'two real game clients share an authoritative home',pass:true});assert.deepEqual([...g.errors,...errors],[]);
}catch(error){
 results.push({case:'focused online regression',pass:false,error:error.message});throw error;
}finally{
 fs.writeFileSync(new URL('two-client.json',out),JSON.stringify({results,errors:[...(g?.errors||[]),...errors]},null,2));await ctxB?.close();await g?.close();await s.app.stop();
}
