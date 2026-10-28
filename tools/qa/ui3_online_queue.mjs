import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {compareScreen} from './ui3_online_evidence.mjs';
const {auth,game,out}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const release=await acquireGpu('UI3 real person 101 queue');let browser;
const result={capacity:100,errors:[],screens:[]};
try{
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await ctx.addInitScript(({auth,game})=>{
  localStorage.setItem('hp3d.mp.v1',JSON.stringify({[game]:{refreshToken:auth.refreshToken,account:auth.account}}));
  localStorage.setItem('phocang.identity.v1',JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{provider:'anonymous',providers:['anonymous']},user_metadata:{}}}));
 },{auth,game});
 const p=await ctx.newPage();p.on('pageerror',e=>result.errors.push(e.message));
 await p.goto('http://127.0.0.1:16730/?quality=lite&qa=1&assetsrc=pages&server='+encodeURIComponent(game));
 await p.waitForFunction(()=>window.__hp,null,{timeout:240000});
 await p.waitForFunction(()=>__hp.net?.status().conn==='queue',null,{timeout:45000});
 result.status=await p.evaluate(()=>__hp.net.status());
 for(const width of [390,1280]){
  await p.setViewportSize(width===390?{width:390,height:844}:{width:1280,height:720});
  for(const theme of ['day','night']){
   await p.evaluate(theme=>hp3dTheme.setMode(theme),theme);await p.waitForTimeout(700);
   const stem=`queue101-${width}-${theme}`;await compareScreen(p,out,stem,'Out-Queue-Day');result.screens.push(stem);
  }
 }
 assert.deepEqual(result.errors,[]);result.pass=true;
}catch(e){result.error=e.stack;process.exitCode=1;}
finally{await browser?.close();release();fs.writeFileSync(path.join(out,'queue101-ui.json'),JSON.stringify(result,null,2));}
