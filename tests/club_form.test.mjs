import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../tools/qa/pw.mjs';

test('club polling preserves edited form after focus moves to submit and sends the original draft',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),types={'.json':'application/json','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><main id="phone"></main>');return;}
  try{const name=new URL(req.url,'http://localhost').pathname,bytes=fs.readFileSync(path.join(root,name));res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream'}).end(bytes);}catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-webgl']});
  const page=await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.evaluate(async()=>{
   const nativeInterval=window.setInterval;window.polls=[];window.setInterval=(fn,delay,...args)=>delay===15000?(polls.push(fn),-1):nativeInterval(fn,delay,...args);
   const state={ok:true,accountId:'draft-owner',clubs:[],members:[],headquarters:[],invitations:[],loadout:[],serverAt:Date.now()};window.sent=[];
   const {mountClub}=await import('/js/club_app.js');window.dispose=mountClub(document.getElementById('phone'),{lang:'en',shell:{},net:{club:async body=>{if(body){sent.push(body);return {ok:false,error:'funds'};}return structuredClone(state);}}});
  });
  const name=page.getByRole('textbox',{name:'Club name',exact:true}),description=page.getByRole('textbox',{name:'Short description',exact:true}),submit=page.getByRole('button',{name:'Create club',exact:true});
  await name.fill('Harbor Draft');await description.fill('Keep this text while polling.');await submit.focus();
  await page.evaluate(async()=>{for(const poll of polls)poll();await new Promise(resolve=>setTimeout(resolve,30));});
  assert.equal(await name.inputValue(),'Harbor Draft');assert.equal(await description.inputValue(),'Keep this text while polling.');
  await submit.click();await page.waitForFunction(()=>sent.length===1);
  const [body]=await page.evaluate(()=>sent);assert.equal(body.name,'Harbor Draft');assert.equal(body.description,'Keep this text while polling.');assert.equal(body.kind,'create');
  assert.equal(await name.inputValue(),'Harbor Draft','business refusal retains the draft');
  await page.evaluate(()=>dispose());
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
