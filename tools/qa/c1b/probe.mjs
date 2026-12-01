import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {withOnlineFixture} from './online_fixture.mjs';
import {openGame} from '../launch.mjs';
const http=spawn('python',['-m','http.server','9740','--bind','127.0.0.1'],{cwd:process.cwd(),stdio:'ignore',windowsHide:true});
let g;const samples=[];
try {await withOnlineFixture(async f=>{
 const who=f.minor,id=who.account.id;
 const point=f.app.get('quest3World').resolveTarget({landmarkId:'postoffice'});
 await f.app.db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1',[id,point.x,point.z]);
 await f.app.db.query('INSERT INTO onboarding(account_id,step,started_at) VALUES($1,11,now())',[id]);
 g=await openGame({port:9740,quality:'full',extra:'&quest3=1&server='+encodeURIComponent(f.origin),initialStorage:{'hp3d.server':f.origin,'hp3d.mp.v1':JSON.stringify({[f.origin]:{refreshToken:who.refreshToken,account:who.account}})}});
 await g.pg.waitForFunction(()=>__hp.net?.quest3?.enabled(),{timeout:45000});
 await g.pg.waitForTimeout(3000);
 g.pg.on('response',async r=>{if(r.url().endsWith('/v1/quest3/ride'))console.log('HTTP',r.status(),await r.text());});
 await g.pg.locator('[data-practice-action="ride"]').click();
 await g.pg.waitForSelector('[data-tutorial-ride]');
 const sample=()=>{const s=f.app.get('sessions').byAccount.get(id);const row={at:Date.now(),id:s?.id,state:s?.state,epoch:s?.corrEpoch,lastAcceptAgo:Date.now()-s?.lastAcceptT,pending:s?.v?.pending,entity:s?.entity&&{x:s.x,z:s.z,mode:s.mode},ride:s?.tutorial3Ride&&{...s.tutorial3Ride},counts:s?.v?.counts};samples.push(structuredClone(row));console.log(JSON.stringify(row));};
 sample();await g.pg.waitForTimeout(7000);f.disconnect(who);
 for(let i=0;i<17;i++){await g.pg.waitForTimeout(5000);sample();}
 });}finally {if(g)await g.close();http.kill();fs.writeFileSync('phaseD/c1b-probe.json',JSON.stringify(samples,null,2));}

// Keep one GPU allocation for the quick probe and the required full journey.
process.argv.push('full','--human');
await import('./browser_online_full.mjs');
