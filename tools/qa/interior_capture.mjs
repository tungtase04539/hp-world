import {openGame} from './launch.mjs';
import fs from 'node:fs';
const out='C:/Users/Admin/hp-world-work/phaseD/ld/interior_review';
const report=[];
for(const quality of ['lite','full']){
 const g=await openGame({port:10100,quality,viewport:{width:1280,height:850}});
 try{await g.pg.addStyleTag({content:'body::after{transition:none!important}'});for(const kind of ['shop','mall']){await g.pg.evaluate(async kind=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();const p=__hp.interior.places.find(p=>p.kind===kind);__hp.teleport(p.x,p.z,0);await __hp.interior.enter(p);},kind);await g.pg.waitForFunction(()=>__hp.interior.active&&getComputedStyle(document.body,'::after').opacity==='0');await g.pg.waitForTimeout(200);await g.pg.screenshot({path:out+'/game-'+quality+'-'+kind+'.png'});report.push(await g.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,calls:__hp.interior.calls,triangles:__hp.interior.triangles,enterMs:__hp.interior.enterMs})));await g.pg.evaluate(()=>__hp.interior.leave());}if(g.errors.length)throw Error(g.errors.join('\n'));}finally{await g.close();}
}
fs.writeFileSync(out+'/captures-final.json',JSON.stringify(report,null,2));
