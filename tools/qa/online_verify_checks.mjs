import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const out=process.env.ONLINE_VERIFY_OUT?pathToFileURL(process.env.ONLINE_VERIFY_OUT.replaceAll('\\','/')+'/'):new URL('../../phaseD/qa/online-verify/',import.meta.url);
export async function onlineChecks(pages,fixture){
 const rows=[];const save=()=>fs.writeFileSync(new URL('journey-checks.json',out),JSON.stringify(rows,null,2));
 const check=async(name,fn)=>{const row={name};rows.push(row);try{row.result=await fn();row.pass=true;}catch(e){row.pass=false;row.error=e.stack;}save();console.log(name,row.pass);};
 for(const p of pages){
  await p.evaluate(async()=>{
   for(const d of document.querySelectorAll('dialog[open]'))d.close();
   const r=await import('./js/phone/registry.js');
   const remove=r.registerPhoneApp({id:'online-verify-probe',title:{vi:'QA'},icon:'assets/uikit/icons.svg',solo:false,mount(host,ctx){window.onlineVerifyContext=ctx;}});
   r.openPhone('online-verify-probe');r.closePhone();remove();
  });
 }
 const a=pages[0],b=pages[1];
 await check('nearby preset chat received by all three peers',async()=>{
  assert.equal(await a.evaluate(()=>__hp.net.say('Xin chào!')),true);
  for(const p of pages.slice(1))await p.waitForFunction(()=>__hp.net.chatLines().some(l=>l.text.includes('Xin chào!')),null,{timeout:15000});
  return {receivers:3};
 });
 await check('friend code and private preset message (trusted fixture cohort)',async()=>{
  const a=pages[1],b=pages[2];
  const code=await a.evaluate(()=>onlineVerifyContext.net.social.http.makeCode());assert.equal(code.ok,true,JSON.stringify(code));
  const friend=await b.evaluate(code=>onlineVerifyContext.net.social.http.redeem(code),code.code);assert.equal(friend.ok,true,JSON.stringify(friend));
  const list=await a.evaluate(()=>onlineVerifyContext.net.social.http.friends());assert.equal(list.ok,true);assert.ok(list.friends.length);
  const fno=list.friends[0].fno;
  await b.evaluate(()=>{window.onlineVerifyDm=[];onlineVerifyContext.net.social.on('dm',m=>onlineVerifyDm.push(m));});
  assert.equal(await a.evaluate(fno=>onlineVerifyContext.net.social.dmOpen(fno),fno),0);await a.waitForTimeout(400);
  await a.evaluate(()=>onlineVerifyContext.net.social.sendDm('Xin chào!'));
  await b.waitForFunction(()=>onlineVerifyDm.some(m=>m.text==='Xin chào!'),null,{timeout:15000});
  return {friends:list.friends.length,received:true};
 });
 await check('create club through phone UI',async()=>{
  await a.evaluate(async()=>(await import('./js/phone/registry.js')).openPhone('club'));
  assert.equal(await a.locator('.pc-save').evaluate(el=>getComputedStyle(el).display),'none','save reminder must not cover the phone');
  await a.getByLabel('Tên hội',{exact:true}).fill('Ban Pho Cang');
  await a.getByRole('button',{name:'Lập hội',exact:true}).click();await a.waitForTimeout(2000);
  const state=await a.evaluate(()=>onlineVerifyContext.net.club());assert.equal(state.ok,true);assert.ok(state.member,JSON.stringify(state));
  await a.screenshot({path:new URL('club.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});return {member:state.member};
 });
 await check('open talent phone',async()=>{
  await a.evaluate(async()=>(await import('./js/phone/registry.js')).openPhone('talents'));
  await a.waitForTimeout(1500);await a.screenshot({path:new URL('talent.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  const text=await a.locator('#phone').innerText();assert.match(text,/Thiên phú|Talent/);return {opened:true};
 });
 await check('production group mission can be created',async()=>{
  const headers={authorization:'Bearer '+fixture.tokens[0].accessToken};
  const state=await a.request.get(fixture.game+'/v1/talents',{headers});
  assert.equal(state.status(),200);
  const snap=await state.json();
  const response=await a.request.post(fixture.game+'/v1/talents/command',{headers,data:{apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:snap.revision,kind:'group_create',missionId:'dinner',ranked:false}});
  const result={status:response.status(),body:await response.json()};
  fs.writeFileSync(new URL('group-create.json',out),JSON.stringify(result,null,2));
  assert.equal(result.status,200,'production group_create must succeed before reward replay');
  return result;
 });
 for(const [i,p] of pages.entries()){
  await p.evaluate(async()=>{(await import('./js/phone/registry.js')).closePhone();for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  if(await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
  await p.screenshot({path:new URL(`street-${i+1}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
 }
 return rows;
}
