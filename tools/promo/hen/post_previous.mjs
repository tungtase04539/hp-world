// Reconstruct the comparison stills when the release MP4 is unavailable.
// Only the released MP4, checked by its digest, can provide exact before frames.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {session,sharedRoot} from './session.mjs';

const base='c1d09e54d16d337a3023a92ab335ebfad6d406a0',revision='e575d408f2437135ca8c08ccea98d34ef5f4a406';
const previous=name=>execFileSync('git',['show',base+':tools/promo/hen/'+name],{encoding:'utf8'});
const {edit}=await import('data:text/javascript;base64,'+Buffer.from(previous('post_cut.mjs')).toString('base64'));
const timeline=JSON.parse(fs.readFileSync(path.join(sharedRoot,'promo/hen/ep3/timeline.json')));
const {shots}=edit(timeline),out=path.resolve('E/ep3/before');
const sharp=createRequire(path.resolve('server/package.json'))('sharp');
fs.mkdirSync(out,{recursive:true});
await session(1080,1920,new Set(),async(page,gpu,errors)=>{
  await page.route('**/__hen/*.mjs',async route=>{
    const name=path.basename(new URL(route.request().url()).pathname);
    if(name==='post_double.mjs')return route.fallback();
    let source=previous(name);
    if(name==='post_stage.mjs'){
      // HENEP3F used the original HENEP3 camera for the step insert. Its
      // conform subsequently applied a portrait crop from post_conform.mjs.
      source="import {loadStageDouble} from './post_double.mjs';\n"+source
        .replace('await loadHen(await window.postHenDescriptor(),soleSet)','await loadStageDouble(r)')
        .replace('shot=s;settings=shotSetup(s,site,floor);',"$&if(s.name==='stepBite')settings.offset-=.045;")
        .replace('a.blocking.face(m.face,m.pitch);','$&a.dress?.();');
    }
    return route.fulfill({contentType:'text/javascript',body:source});
  });
  await page.evaluate(async tl=>{window.post=await import('/__hen/post_stage.mjs');await post.init(tl);},timeline);
  for(const f of [150,600,990,1800,2040,2640,2880,3750,3930,4170]){
    const s=shots.find(s=>s.start<=f&&f<s.end);
    const image=await page.evaluate(async({s,f})=>{await post.prepare(s,false);post.startTake();post.expose(f,0);return post.still();},{s,f});
    let picture=sharp(Buffer.from(image,'base64'));
    const u=(f-s.start)/(s.end-s.start-1),shift=Math.round(.045*1920*(1.018+.018*u*u*(3-2*u)));
    const gate={stepBite:[630,350,928],wave:[590,96-shift,1424],lane:[540,98-shift,1360]}[s.name];
    if(gate){
      const [cx,top,height]=gate,width=height*9/16;
      picture=picture.extract({left:Math.round(cx-width/2),top,width,height}).resize(1080,1920);
    }
    if(s.name==='smile')picture=picture.modulate({saturation:.84});
    await picture.png().toFile(path.join(out,f+'.png'));
  }
  if(errors.length)throw Error(errors.join('\n'));
},{build:path.resolve('E/live'),revision,flags:{gfx2:'light',qaProfile:'T3'}});
process.exit(0);
