// DOM-only browser, production wallet module -> real HTTP -> PG ledger.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
export async function verifyWalletBrowser({s,headers,account,out,db}) {
 const root=process.cwd(),port=Number(process.env.ONLINE_VERIFY_PORT_BASE||11730);
 const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.setHeader('content-type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 let browser;const evidence={scope:'Production wallet DOM; real HTTP/PG; fixture Auth/capital; no 3D/FPS claim',transactions:[],errors:[]};
 try {
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
  for(const lang of ['vi','en']){
   const context=await browser.newContext({viewport:lang==='vi'?{width:390,height:844}:{width:1280,height:800},hasTouch:lang==='vi',isMobile:lang==='vi'});
   const page=await context.newPage();page.on('pageerror',e=>evidence.errors.push(e.message));
   await page.exposeFunction('walletRequest',async(method='GET',body)=>{
    const r=await fetch(s.game+'/v1/economy',{method,headers:{...headers,'content-type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})});
    const data=await r.json();if(method==='POST'){assert.equal(r.status,200,JSON.stringify(data));evidence.transactions.push({intent:body,result:data});}
    return {ok:r.ok,status:r.status,data,error:data.error};
   });
   await page.route('**/demo16-wallet',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><main id="wallet"></main><script type="module">import {createWalletApp} from '/js/phone/wallet.js';window.app=createWalletApp();app.mount(document.querySelector('main'),{lang:'${lang}',net:{economyAccountId:()=> '${account}',economy:async(...args)=>{window.walletPending=(window.walletPending||0)+1;try{const r=await window.walletRequest(...args);if(args[0]==="POST")window.walletDone=(window.walletDone||0)+1;return r;}finally{window.walletPending--;}}}});</script>`}));
   await page.goto(`http://127.0.0.1:${port}/demo16-wallet`);
   const click=async selector=>{const n=evidence.transactions.length;await page.locator(selector).click();await page.waitForFunction(expected=>window.walletDone===expected&&window.walletPending===0,n+1);assert.equal(evidence.transactions.length,n+1);await page.waitForTimeout(600);};
   await page.locator('.pc-wallet article').first().waitFor();
   if(lang==='vi'){
    await click('[data-coach="wallet.action.buy.n2_pho_cang"]');
    await page.locator('[data-coach="wallet.owned"]').click();
    await click('[data-coach="wallet.action.equip.n2_pho_cang"]');
    await page.locator('[data-coach="wallet.garage"]').click();
    await click('[data-coach="wallet.action.buy.port_car"]');
    await click('[data-coach="wallet.action.upgrade.port_car"]');
   }
   await page.locator('[data-coach="wallet.wheel"]').click();
   const text=await page.locator('main').innerText();
   assert.match(text,/98%/);assert.match(text,/2%/);assert.match(text,/50/);assert.match(text,/6[.,]000/);assert.match(text,/18[.,]000/);
   if(lang==='vi')await click('[data-coach="wallet.action.spin.pho"]');
   await page.screenshot({path:path.join(out,`wallet-${lang}.png`),fullPage:true});
   await page.reload();await page.locator('[data-coach="wallet.action.equip.n2_pho_cang"]').waitFor();
   await context.close();
  }
  for(const t of evidence.transactions)assert.equal(Number((await db.one('SELECT count(*) AS n FROM economy_receipts WHERE account_id=$1 AND request_id=$2',[account,t.intent.requestId])).n),1);
  assert.equal(evidence.transactions.length,5);assert.deepEqual(evidence.errors,[]);evidence.status='PASS';
  fs.writeFileSync(path.join(out,'wallet-browser.json'),JSON.stringify(evidence,null,2));return evidence;
 } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
