// CPU-only front door regression. No WebGL or game boot.
import assert from 'node:assert/strict';
import { PW_URL } from './pw.mjs';
const { chromium }=await import(PW_URL);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-software-rasterizer']});
try {
 for(const width of [1280,390]) for(const stale of [false,true]) {
  const ctx=await browser.newContext({viewport:{width,height:844},...(width===390?{isMobile:true,hasTouch:true,deviceScaleFactor:2}:{})});
  // The public release flag must take precedence over a previously trusted server.
  if(stale){
   await ctx.route('**/js/solo.js',r=>r.fulfill({contentType:'text/javascript',body:'export const PUBLIC_SOLO=true;'}));
   await ctx.addInitScript(()=>{localStorage.setItem('hp3d.server','https://old-server.invalid');localStorage.setItem('hp3d.serverTrust','["old-server.invalid"]');});
  }
  const p=await ctx.newPage(), requests=[],errors=[];
  p.on('request',r=>requests.push(r.url()));p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:9808/'+(stale?'?code=old-oauth-callback':''));
  await p.locator('#brandPlay').click();
  await p.locator('#brandAge[open]').waitFor();
  assert.equal(await p.locator('#brandGoogle').count(),0);
  assert.deepEqual(requests.filter(u=>u.includes('/js/net/')||u.includes('/auth/')||u.includes('supabase')),[]);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,staleTrustedServer:stale,soloAgeDialog:true,netRequests:0,jsErrors:0}));
  await ctx.close();
 }
} finally {await browser.close();}
