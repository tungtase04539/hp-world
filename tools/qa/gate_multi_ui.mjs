import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL);
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu',...gpuChromeArgs()]});
const errors=[];
try{
 const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:11360/tools/qa/tal_group_session.html');
 const result=await page.evaluate(async()=>{
  const {mountTalentApp}=await import('/js/talent/ui/index.js');
  const {fixture}=await import('/phaseD/talent/impl/UI/fixtures.mjs');
  const {groupStrings}=await import('/content/talent/group/catalog.js');
  const {text}=await import('/js/talent/ui/strings.js');
  const catalog=await (await fetch('/phaseD/talent/impl/UI/catalog.fixture.json')).json();
  const accountId=crypto.randomUUID(),id=crypto.randomUUID(),root=document.createElement('div');document.body.replaceChildren(root);
  let snapshot=fixture(),groups=[],uncertain=false,calls=[];
  const adapter={catalog:async()=>catalog,state:async()=>snapshot,groups:async()=>({ok:true,accountId,groups}),command:async body=>{
   calls.push(structuredClone(body));if(uncertain){uncertain=false;throw Error('network');}
   snapshot={...snapshot,revision:snapshot.revision+1};
   const instance={id,instanceId:id,missionId:'dinner',state:'forming',ownerId:accountId,members:[{accountId,roleId:'trade',ready:false}]};groups=[instance];return {ok:true,reqId:body.reqId,snapshot,result:instance};
  }};
  const dispose=mountTalentApp(root,{lang:'vi',talents:adapter,params:{tab:'group'}});
  const wait=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(r=>setTimeout(r,30));}throw Error('UI wait timeout: '+root.textContent);};
  await wait(()=>root.querySelectorAll('[data-talent-group="missions"] article').length===4);
  const click=label=>{const b=[...root.querySelectorAll('button')].find(b=>b.textContent===label);if(!b)throw Error(label);b.click();};
  click(groupStrings['talent.group.create'].vi);
  await wait(()=>root.querySelector('[data-talent-group="session"]')&&!root.querySelector('[data-talent-group="missions"]').parentElement.inert);
  const resumed=root.textContent.includes(id);uncertain=true;
  click(groupStrings['talent.group.ready'].vi);
  await wait(()=>[...root.querySelectorAll('button')].some(b=>b.textContent===text('vi','retry')));
  const pending=calls.at(-1);click(text('vi','retry'));
  await wait(()=>calls.length===3&&!root.querySelector('[data-talent-group="missions"]').parentElement.inert);
  const sameRequest=JSON.stringify(pending)===JSON.stringify(calls.at(-1));
  dispose();return {resumed,sameRequest,calls:calls.length,unmounted:root.childElementCount===0};
 });
 assert.deepEqual(result,{resumed:true,sameRequest:true,calls:3,unmounted:true});assert.deepEqual(errors,[]);
 fs.writeFileSync('phaseD/c2/gate-multi-evidence/ui-regression.json',JSON.stringify({result,errors,method:'integrated production UI with explicit transport fixture; not online reward acceptance'},null,2));
}finally{await browser.close();}
