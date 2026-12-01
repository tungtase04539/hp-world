// UI contract fixture, separate from the real Compose/authority evidence.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/fin-bracket',result={method:'Chrome DOM contract fixture; no authority/reward certification',checks:[],errors:[]};
const {chromium}=await import(PW_URL),browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11',...gpuChromeArgs()]});
try{
 for(const mobile of [false,true]){
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:850},hasTouch:mobile,isMobile:mobile}),p=await ctx.newPage();p.on('pageerror',e=>result.errors.push(e.message));
  await p.goto('http://127.0.0.1:12340/tools/qa/hoi_ui.html');
  await p.evaluate(async en=>{
   const {mountClub}=await import('/js/club_app.js'),{initialBoard}=await import('/js/shared/xiangqi.js');
   const accountId='00000000-0000-4000-8000-000000000001',club='00000000-0000-4000-8000-000000000002',a='entry-a',b='entry-b';
   const entries=[{id:a,club_id:club,account_id:accountId,bracket:'rookie',name:'Hội Neo'},{id:b,bracket:'rookie',name:null}],match={id:'match-fixture',a,b,bracket:'rookie',round:1,slot:0,state:'scheduled',starts_at:new Date(Date.now()-1000).toISOString(),score_a:null};
   const state={ok:true,accountId,member:{club_id:club,role:'leader'},clubs:[{id:club,name:'Hội Neo',badge:{part:'flower',color:'#168b88'},level:1,fund:0,points:0}],members:[],merit:0,items:[],loadout:[],entries:[],events:[],log:[],requests:[],invitations:[],headquarters:[],ranking:[],weekly:{progress:0,target:20},serverAt:Date.now(),tournaments:[{id:'tournament-fixture',club_id:club,name:'UI fixture',discipline:'chess',format:'round_robin',state:'active',starts_at:new Date().toISOString(),entries,matches:[match]}]};
   window.fixtureReads=0;window.disposeFixture=mountClub(document.querySelector('#app'),{lang:en?'en':'vi',net:{club:async()=>{window.fixtureReads++;return state;},life:async()=>({ok:true,game:{board:initialBoard(),turn:'red',clock:[216000,180000]},seat:0})}});
  },!mobile);
  const click=async name=>{const b=p.getByRole('button',{name,exact:true});if(mobile)await b.tap();else await b.click();};
  await click(mobile?'Giải Hội':'Tournaments');
  assert.ok((await p.locator('#app').innerText()).includes(mobile?'Hội đã rời':'Departed club'));
  assert.equal((await p.locator('#app').innerText()).includes('null'),false);
  await click(mobile?'Chơi trận này tại sân Nhà hát':'Play this match at Nhà hát lớn');
  await p.locator('.club-chess button').first().waitFor();assert.equal(await p.locator('.club-chess button').count(),90);
  const dims=await p.locator('.club-chess button').first().boundingBox();assert.ok(dims.width>=44&&dims.height>=44);
  if(!mobile){await p.waitForTimeout(16000);assert.ok(await p.evaluate(()=>fixtureReads>=2));assert.equal(await p.locator('.club-chess button').count(),90);}
  await p.locator('.club-chess').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'ui-board-'+(mobile?'touch-vi':'pc-en')+'.png')});
  result.checks.push({mobile,cell:dims.width,departedClubLabel:true,...(!mobile?{pollPreservedBoard:true}:{})});await p.evaluate(()=>disposeFixture());await ctx.close();
 }
 assert.deepEqual(result.errors,[]);result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.stack;process.exitCode=1;}
finally{await browser.close();fs.writeFileSync(path.join(out,'ui-contract.json'),JSON.stringify(result,null,2));}
