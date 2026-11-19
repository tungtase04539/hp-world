// NQHUD1: audit recorded DOM geometry; world-space text is deliberately separate.
import fs from 'node:fs';
const file=process.argv[2];if(!file)throw Error('inventory.json required');
const data=JSON.parse(fs.readFileSync(file,'utf8')),rows=[];
for(const run of data.runs)for(const shot of run.shots){
  const phone=run.variant!=='pc',v=run.viewport,insets=run.safeArea?.insets??{top:0,bottom:0,left:0,right:0};
  const targets=shot.interactive.filter(r=>r.actionable),central={x:v.width*.3,y:v.height*.25,w:v.width*.4,h:v.height*.5};
  const overlaps=r=>r.x<central.x+central.w&&r.x+r.w>central.x&&r.y<central.y+central.h&&r.y+r.h>central.y;
  const centralHits=phone?shot.surfaces.filter(r=>!r.selector.includes('nq-context')&&overlaps(r)):[];
  const small=targets.filter(r=>r.w<44||r.h<44),unsafe=[...targets,...shot.surfaces].filter(r=>r.x<insets.left||r.y<insets.top||r.x+r.w>v.width-insets.right||r.y+r.h>v.height-insets.bottom);
  const hitFailures=targets.filter(r=>r.hit===false);
  const pass=(phone?targets.length<=6:shot.surfaces.length<=5)&&shot.textBlocks<=2&&!centralHits.length&&!small.length&&!unsafe.length&&!hitFailures.length;
  rows.push({device:run.variant,situation:shot.situation,targets:targets.length,groups:shot.surfaces.length,text:shot.textBlocks,small,unsafe,hitFailures,centralHits,pass});
}
const summary={dist:data.dist,errors:data.errors,complete:data.runs.length===3&&rows.length===18,pass:rows.every(r=>r.pass)&&data.errors.length===0,rows};
console.log(JSON.stringify(summary,null,2));if(!summary.complete||!summary.pass)process.exitCode=1;
