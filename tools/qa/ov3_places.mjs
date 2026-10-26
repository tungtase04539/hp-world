// Reuse the real G2 authority/receipt assertions against OV3's release build.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
const mode=process.env.OV3_PLACES_MODE||'places';
if(!['places','talents'].includes(mode))throw Error('Unknown verification mode');
const out=path.resolve('phaseD/qa/ov3/'+mode).replaceAll('\\','/');
fs.mkdirSync(out,{recursive:true});
const created=[];
try{
 for(const name of ['browser','compose']){
  const target=`tools/qa/.ov3-places-${process.pid}-${name}.mjs`;
  let source=fs.readFileSync(`tools/qa/g2_places_${name}.mjs`,'utf8')
   .replaceAll('C:/Users/Admin/hp-world-work/phaseD/c2/g2-places',out)
   .replaceAll('11640','10923').replaceAll('11641','10924').replaceAll('11642','10925')
   .replaceAll('hp-g2-places','hp-ov3-places');
  if(name==='compose')source=source.replaceAll('hp-ov3-places:local','hp-online-verify:local').replaceAll('tools/qa/g2_places_browser.mjs',created[0]);
  if(name==='browser'&&mode==='talents'){
   const start=source.indexOf(' for(const p of pages)await dismiss(p);'),end=source.indexOf("}catch(e){result.status='FAIL'");
   if(start<0||end<start)throw Error('G2 browser structure changed');
   source=source.slice(0,start)+" await (await import('./ov3_talents.mjs')).verifyTalents({pages,fixture:f,db,out});assert.deepEqual(result.errors,[]);result.status='PASS';\n"+source.slice(end);
  }
  fs.writeFileSync(target,source);created.push(target);
 }
 const code=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[created[1]],{stdio:'inherit',windowsHide:true});
  child.once('error',reject);child.once('exit',resolve);
 });
 if(code!==0)throw Error(`OV3 places failed: exit ${code}`);
}finally{for(const file of created)fs.unlinkSync(file);}
