import path from 'node:path';
import {game,cli,OUT,save,shot,health} from './act1_common.mjs';
const revision=cli.get('revision','final'),rows=[];let g;
try{
  g=await game('portrait',10);const p=g.pg,cdp=await g.ctx.newCDPSession(p);
  await p.evaluate(()=>{__hp.resident.coach.setEnabled(true);__hp.resident.practice('walk');});await p.waitForTimeout(7000);
  const start=Date.now(),capture=async label=>{const rect=await p.locator('#coach-overlay .coach-tip').boundingBox();rows.push({label,ms:Date.now()-start,rect,file:await shot(g,revision+'-coach-transition-'+label)});};
  await capture('idle');const r=await p.locator('#joystick').boundingBox(),origin={x:r.x+r.width/2,y:r.y+r.height/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...origin}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:origin.x,y:origin.y-25}]});
  for(let i=0;i<5;i++){await capture('touch-'+i);await p.waitForTimeout(25);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(7000);await capture('released');
  save(path.join(OUT,'evidence',revision+'-coach-strip.json'),{revision,rows,...health(g),note:'Screenshots perturb capture cadence; separate per-rAF transition probe supplies motion gates.'});
}finally{if(g)await g.close();}
