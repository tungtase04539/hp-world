// Read-only instrumentation of the actual builder; never replaces runtime files.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),{pathToFileURL}=await import('node:url');
const {production,read,ROOT}=await import('../centralstrip/fixture.mjs');
const {BRIDGE_WAYS,T,hits}=await import('./audit.mjs'),terrain=await production('js/terrain.js');
const {ROADS_DT}=await production('js/mapdata.js'),xs=await production('js/xsection.js');
const {execFileSync}=await import('node:child_process');
let s=(process.argv.includes('--base')?execFileSync('git',['show','32ef7417e4f04e4e05337fb98557b674cb937056:js/bridges.js'],{encoding:'utf8',timeout:30000}):read('js/bridges.js')).replace(/from '(\.\.?\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(ROOT+'/js/bridges.js')).href+"'");
s=s.replace('function cyl(B, cx, cz, y0, y1, r0, r1, n, col) {','function cyl(B, cx, cz, y0, y1, r0, r1, n, col) { globalThis.__lampSupportAudit.push({x:cx,z:cz,y:y0,height:y1-y0,r:r0,kind:r0>.4?"pier/portal-leg":"lamp"});');
const rows=[];globalThis.__lampSupportAudit=rows;
const {buildBridges}=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const scene=new T.Scene();buildBridges(scene,{ways:BRIDGE_WAYS,ROADS_DT,groundHeightNoDeck:terrain.groundHeightNoDeck,isWater:terrain.isWater,hw:xs.roadHW,sw:xs.sidewalkW,arch:{z0:-1018,z1:-1200,h:40},lift:{x:-33.5,z:-995}});
delete globalThis.__lampSupportAudit;
const steel=scene.getObjectByName('hvt1_turnaround_steel').geometry.attributes.position;
for(let i=0;i<steel.count;i+=36){const x=[],y=[],z=[];for(let k=i;k<i+36;k++){x.push(steel.getX(k));y.push(steel.getY(k));z.push(steel.getZ(k));}rows.push({kind:'closed-boundary sign leg',x:(Math.min(...x)+Math.max(...x))/2,z:(Math.min(...z)+Math.max(...z))/2,y:Math.min(...y),height:Math.max(...y)-Math.min(...y),r:.06,closedBoundary:true});}
const supports=rows.filter(p=>p.kind!=='lamp').map(p=>({...p,collider:false,hits:p.closedBoundary?[]:hits(p,p.r+.3)}));
fs.writeFileSync(process.argv[2],JSON.stringify({source:ROOT,supports,binh:terrain.BRIDGES.slice(1),note:'Cầu Bính uses the analytic world.js bridge builder: no lamp or utility-pole row is created there; structural pylons are outside its |across| < 10 m supported carriageway.'},null,2));
console.log('HVTLAMP_SUPPORTS '+JSON.stringify({n:supports.length,violations:supports.filter(p=>p.hits.length)}));
