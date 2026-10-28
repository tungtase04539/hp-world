import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {compareScreen} from './ui3_online_evidence.mjs';
const out=process.env.ONLINE_VERIFY_OUT;
export async function onlineChecks(pages,fixture){
 const rows=[];
 const save=()=>fs.writeFileSync(path.join(out,'journey-checks.json'),JSON.stringify(rows,null,2));
 const check=async(name,fn)=>{const row={name};rows.push(row);try{row.result=await fn();row.pass=true;}catch(e){row.pass=false;row.error=e.stack;throw e;}finally{save();}};
 const open=(p,id,params)=>p.evaluate(async({id,params})=>{(await import('/js/phone/registry.js')).openPhone(id,params);},{id,params});
 const press=(i,loc)=>i>=2?loc.tap():loc.click();
 for(const p of pages){
  await p.addLocatorHandler(p.getByRole('button',{name:'Không đồng ý / Tắt',exact:true}),async()=>{
   await p.getByRole('button',{name:'Không đồng ý / Tắt',exact:true}).click();
   const close=p.locator('dialog[open]').getByRole('button',{name:'Đóng',exact:true});if(await close.isVisible())await close.click();
  });
  await p.evaluate(()=>{document.querySelector('#rotateDismiss')?.click();for(const d of document.querySelectorAll('dialog[open]'))d.close();});
 }
 await check('nearby phrase through visible HUD chat received by 3 clients',async()=>{
  const p=pages[0];await p.locator('#btnChat').click();
  const phrase=p.locator('#chatPhrasesBody').getByRole('button',{name:'Xin chào!',exact:true});
  if(!await phrase.isVisible())await p.locator('#chatPhraseBtn').click();
  await phrase.click();
  for(const peer of pages.slice(1))await peer.waitForFunction(()=>__hp.net.chatLines().some(l=>l.text.includes('Xin chào!')),null,{timeout:15000});
  await p.keyboard.press('Escape');return {receivers:3};
 });
 const a=pages[1],b=pages[2];
 await check('Home invite entry reaches actual online Friends controls',async()=>{
  await open(b,'home');
  await b.getByRole('button',{name:'Mời bạn tới nhà',exact:true}).tap();
  await b.locator('.social-friends').waitFor();
  assert.equal(await b.getByRole('tab',{name:'Bạn bè',exact:true}).getAttribute('aria-selected'),'true');
  return {destination:'friends'};
 });
 await check('friend code generated and redeemed with PC/touch Friends controls',async()=>{
  await open(a,'friends',{tab:'add'});
  const [response]=await Promise.all([a.waitForResponse(r=>r.url().endsWith('/v1/friends/code')&&r.request().method()==='POST'),a.getByRole('button',{name:'Tạo mã kết bạn',exact:true}).click()]);
  assert.equal(response.status(),200);const code=(await response.json()).code;
  await open(b,'friends',{tab:'add'});await b.getByRole('textbox',{name:'Mã kết bạn',exact:true}).fill(code);
  const [redeem]=await Promise.all([b.waitForResponse(r=>r.url().endsWith('/v1/friends/redeem')),press(2,b.getByRole('button',{name:'Đổi mã',exact:true}))]);
  assert.equal(redeem.status(),200);assert.equal((await redeem.json()).ok,true);
  await open(a,'friends');await open(b,'friends');
  await a.getByRole('button',{name:'Nhắn cho Nguoi3',exact:true}).waitFor();
  await b.getByRole('button',{name:'Nhắn cho Nguoi2',exact:true}).waitFor();return {friends:2};
 });
 await check('two-way DM through new phone, server echoes and reopen retention',async()=>{
  await press(1,a.getByRole('button',{name:'Nhắn cho Nguoi3',exact:true}));
  await press(2,b.getByRole('button',{name:'Nhắn cho Nguoi2',exact:true}));
  for(const [i,p] of [[1,a],[2,b]]){
   await press(i,p.locator('.social-quick summary'));
   const hello=p.locator('.social-quick').getByRole('button',{name:'Xin chào!',exact:true});
   await hello.waitFor();await press(i,hello);
  }
  for(const p of [a,b])await p.waitForFunction(()=>document.querySelectorAll('.social-bubble').length>=2,null,{timeout:15000});
  await open(b,'friends');await b.getByRole('button',{name:'Nhắn cho Nguoi2',exact:true}).tap();
  await b.waitForFunction(()=>document.querySelectorAll('.social-bubble').length>=2);
  return {sent:2,received:2,reopen:true};
 });
 await check('game screenshots alongside approved references, both themes and viewports',async()=>{
  const geometry=[];
  for(const [i,p] of [[1,a],[2,b]])for(const theme of ['day','night']){
   await p.evaluate(theme=>hp3dTheme.setMode(theme),theme);await p.waitForTimeout(700);
   for(const [app,reference] of [['friends','Phone-Friends-Day'],['messages','Phone-Messages-Day'],['talents','Phone-Talents-Day'],['wallet','Phone-Wallet-Day']]){
    await open(p,app);await p.waitForTimeout(700);
    await compareScreen(p,out,`${i===1?'pc':'phone'}-${theme}-${app}`,reference);
    geometry.push(await p.locator('#phone').evaluate(el=>({theme:document.documentElement.dataset.theme,width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,tier:__hp.tier,gpu:__hp.gpu,glass:document.documentElement.dataset.glass,short:[...el.querySelectorAll('button,summary,input:not([type=checkbox]),select')].filter(n=>n.getClientRects().length&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height<43.5).map(n=>({text:n.textContent,height:n.getBoundingClientRect().height}))})));
   }
   await open(p,'friends');await press(i,p.getByRole('button',{name:`Nhắn cho Nguoi${i===1?'3':'2'}`,exact:true}));
   await compareScreen(p,out,`${i===1?'pc':'phone'}-${theme}-chat`,'Phone-Chat-Night');
  }
  fs.writeFileSync(path.join(out,'geometry.json'),JSON.stringify(geometry,null,2));
  assert.ok(geometry.every(g=>!g.overflow));return {screens:20,geometry};
 });
 for(const p of pages)await p.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
 return rows;
}
