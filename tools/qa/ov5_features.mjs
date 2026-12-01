// Reuse existing production assertions, with isolated OV5 ports/image/evidence.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {patchFeatureBrowser} from './ov10a2_feature_patch.mjs';
const mode=process.env.OV5_FEATURE_MODE||'places';
if(!['places','talents','wallet','clubs','content','apps'].includes(mode))throw Error('Unknown feature mode');
const portBase=Number(process.env.ONLINE_VERIFY_FEATURE_PORT_BASE||10923);
if(!Number.isInteger(portBase)||!((portBase>=13020&&portBase<=13037)||(portBase>=10920&&portBase<=10927)||(portBase>=12520&&portBase<=12527)||(portBase>=13260&&portBase<=13265)||(portBase>=13740&&portBase<=13757)))throw Error('Feature ports must stay in an assigned browser range');
const out=path.resolve(process.env.ONLINE_VERIFY_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov5/'+mode).replaceAll('\\','/');
fs.mkdirSync(out,{recursive:true});
const files=[];
try{
 for(const name of ['browser','compose']){
  const file=`tools/qa/.ov5-features-${process.pid}-${name}.mjs`;
  let source=fs.readFileSync(`tools/qa/g2_places_${name}.mjs`,'utf8')
   .replaceAll('C:/Users/Admin/hp-world-work/phaseD/c2/g2-places',out)
   .replaceAll('11640',String(portBase)).replaceAll('11641',String(portBase+1)).replaceAll('11642',String(portBase+2))
   .replaceAll('hp-g2-places:local',process.env.ONLINE_VERIFY_IMAGE||'hp-ov5:local').replaceAll('hp-g2-places',process.env.ONLINE_VERIFY_FEATURE_PROJECT||'hp-ov5-features');
  if(name==='compose')source=source.replaceAll('tools/qa/g2_places_browser.mjs',files[0]);
  if(name==='compose'&&process.env.ONLINE_VERIFY_VOICE_MOUNT==='1'){
   const voiceFile='C:/Users/Admin/.cloudflare/realtime.json';fs.accessSync(voiceFile,fs.constants.R_OK);
   source=source.replace('fs.writeFileSync(compose,JSON.stringify(spec));',`Object.assign(env,{HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'false',HP_VOICE_CREDENTIALS:'/run/secrets/hp_voice_realtime.json'});spec.services.game.volumes.push('${voiceFile}:/run/secrets/hp_voice_realtime.json:ro');result.voiceCredentialsReadOnlyMount=true;fs.writeFileSync(compose,JSON.stringify(spec));`);
  }
  if(name==='browser'){
   if(mode==='content')source=source.replace('await relocate([i],mall);await enter(p,mall);','await relocate([i],mall);');
   source=source.replace("p.on('pageerror',e=>result.errors.push(e.message));", "p.on('pageerror',e=>result.errors.push(e.message));p.on('response',r=>{if(r.status()===404&&!new URL(r.url()).pathname.startsWith('/v1/'))result.errors.push('asset404:'+new URL(r.url()).pathname);});");
   source=source.replace('if(await later.isVisible())await later.click();',"if(await later.isVisible())await later.click();\n if(await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();");
   source=source.replace('viewport:{width:1280,height:850},serviceWorkers',"viewport:i>=2?{width:390,height:844}:{width:1280,height:850},isMobile:i>=2,hasTouch:i>=2,serviceWorkers");
   source=source.replace('timeout:120000','timeout:240000').replace('?quality=lite&qa=1&server=','?quality=lite&qa=1&assetsrc=pages&server=');
   if(mode==='talents'||mode==='wallet'||mode==='clubs'||mode==='content'||mode==='apps'){
    const start=source.indexOf(' for(const p of pages)await dismiss(p);'),end=source.indexOf("}catch(e){result.status='FAIL'");
    if(start<0||end<start)throw Error('Feature runner structure changed');
    const call=mode==='apps'?"await (await import('./ov7a_apps.mjs')).verifyPhoneApps({pages,out})":mode==='content'?"await (await import('./ov7a_content.mjs')).verifyOptionalContent({pages,fixture:f,db,out,relocate})":mode==='talents'?"await (await import('./ov3_talents.mjs')).verifyTalents({pages,fixture:f,db,out})":mode==='clubs'?"await (await import('./ov5_clubs.mjs')).verifyClubPhotos({pages,fixture:f,db,out,relocate})":"await (await import('./ov5_wallet.mjs')).verifyWorldWallet({pages,fixture:f,db,out,relocate})";
    source=source.slice(0,start)+` for(const p of pages)await dismiss(p); ${call};assert.deepEqual(result.errors,[]);result.status='PASS';\n`+source.slice(end);
   }else{
    source=source.replace(" assert.equal(new Set(result.flows.map(x=>x.kind)).size,5);", " await (await import('./ov5_wallet.mjs')).verifyWorldWallet({pages,fixture:f,db,out,relocate});\n assert.equal(new Set(result.flows.map(x=>x.kind)).size,5);");
    if(process.env.OV7A_PHONE_APPS==='1')source=source.replace("assert.deepEqual(result.errors,[]);result.status='PASS';", "await (await import('./ov7a_apps.mjs')).verifyPhoneApps({pages,out});assert.deepEqual(result.errors,[]);result.status='PASS';");
   }
  }
  if(name==='browser'&&process.env.OV10A2_REAL_WALK==='1')source=patchFeatureBrowser(source,mode);
  fs.writeFileSync(file,source);files.push(file);
 }
 const code=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[files[1]],{stdio:'inherit',windowsHide:true});p.once('error',reject);p.once('exit',resolve);});
 if(code!==0)throw Error(`OV5 ${mode} failed: exit ${code}`);
}finally{for(const file of files)fs.unlinkSync(file);}
