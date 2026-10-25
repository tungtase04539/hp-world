import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {openGame,args} from './qa/launch.mjs';
const A=args(), phase=A.get('phase','after'),out=A.get('out','C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/after');
fs.mkdirSync(out,{recursive:true});
const g=await openGame({port:A.get('port','10081'),quality:A.get('quality','full'),seed:20261025,software:A.has('software')});
try {
 if(!g.hpReadyMs)throw Error('game did not start: '+g.errors.join('\n'));
 const audit=await g.pg.evaluate(()=>({...window.__hp.world.placementAudit,rejected:window.__hp.world.props.stats.placementRejects,tier:window.__hp.tier,gpu:window.__hp.gpu}));
 for(const row of audit.rows) if(row.source) row.source=row.source
   .replace(/https?:\/\/[^/]+\//g,'')
   .replace(/(js\/world.js:)(\d+)/g,(_,p,n)=>p+(+n>668?+n-7:+n-1));
 audit.sourceHashes=Object.fromEntries(['world','props','clearance','streetlife','trees','parcels'].map(n=>
   [n,createHash('sha256').update(phase==='before'?execFileSync('git',['show',(process.env.FIXLAMPS_BASELINE||'4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481')+':js/'+n+'.js']):fs.readFileSync(new URL('../js/'+n+'.js',import.meta.url))).digest('hex')]));
 fs.writeFileSync(out+'/audit-'+phase+'.json',JSON.stringify(audit,null,2));
 const csv=['type,x,z,source,roadHits,grounding',...audit.rows.map(r=>[r.type,r.x,r.z,r.source,r.roadHits.length,r.grounding||0].map(s=>'"'+String(s??'').replaceAll('"','""')+'"').join(','))].join('\n');
 fs.writeFileSync(out+'/audit-'+phase+'.csv',csv);
 console.log(JSON.stringify({phase,checked:audit.checked,violations:audit.violations.length,grounding:audit.grounding.length,rejected:audit.rejected?.length,tier:g.tier,gpu:g.gpu}));
 if(A.has('capture')) {
 await g.cleanUI();
 let views=[{id:'owner',x:-187,z:112,yaw:-1.36}];
 const viewFile=out+'/views.json';
 if(fs.existsSync(viewFile))views=JSON.parse(fs.readFileSync(viewFile));
 else {
 const base=JSON.parse(fs.readFileSync('C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/probe.json')).audit;
 const bins=new Map();for(const r of base.violations){if(!r.type.startsWith('props_'))continue;const k=Math.floor(r.x/160)+','+Math.floor(r.z/160);let b=bins.get(k);if(!b)bins.set(k,b=[]);b.push(r);}
 for(const [key,rows] of [...bins].sort((a,b)=>b[1].length-a[1].length).slice(0,5)) {
 const row=rows[Math.floor(rows.length/2)],p=row.roadHits[0];
 const view=await g.pg.evaluate(async({x,z})=>{const {ROADS_DT}=await import('/js/mapdata.js');let best=null,bd=Infinity;for(const r of ROADS_DT)for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(!L)continue;const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(L*L))),qx=a[0]+t*dx,qz=a[1]+t*dz,d=Math.hypot(qx-x,qz-z);if(d<bd){bd=d;best={x:qx-dx/L*18,z:qz-dz/L*18,yaw:Math.atan2(-dx,-dz)};}}return best;},p);
 views.push({id:'hotspot-'+views.length,...view,count:rows.length,cell:key});
 }
 fs.writeFileSync(viewFile,JSON.stringify(views,null,2));
 }
 for(const view of views){await g.pg.evaluate(v=>{const h=window.__hp;h.setTime(.2);h.weather?.qa?.set?.('clear');h.teleport(v.x,v.z,v.yaw,.03,.1);},view);await g.pg.waitForTimeout(1500);await g.pg.screenshot({path:out+'/'+phase+'-'+view.id+'.png'});}
 }
 fs.writeFileSync(out+'/errors-'+phase+'.json',JSON.stringify(g.errors,null,2));
 console.log('JS errors',JSON.stringify(g.errors));
 if(A.has('strict')&&(audit.violations.length||audit.grounding.length||g.errors.length))process.exitCode=1;
} finally {await g.close();}
