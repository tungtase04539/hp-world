// Recompute from the current production world, never from a historical snapshot.
await import('../../../tests/net/register.mjs');
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
const {exteriorPlan,serviceKerbPaths}=await import('../../../js/lm/lachtray_exterior.js');
const {roadFreeKerbRuns}=await import('../../../js/road_clearance.js');
const fs=await import('node:fs');
const log=console.log;console.log=console.warn=console.info=()=>{};
const {world}=await fullWorld();
const round=v=>Math.round(v*1e5)/1e5;
const rows=serviceKerbPaths(exteriorPlan()).map(({a,b,halfWidth})=>{
 const stations=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25);
 const runs=roadFreeKerbRuns(a,b,halfWidth,world.roadNet.surfaceAt).map(pair=>pair.map(t=>Math.round(t*stations)));
 return {a:a.map(round),b:b.map(round),halfWidth,stations,runs};
});
const file=new URL('../../../js/lm/lachtray_exterior.js',import.meta.url),source=fs.readFileSync(file,'utf8');
const pattern=/(\/\/ ROADCLEAR4_BAKE_BEGIN[^\n]*\n)export const ROADCLEAR4_SERVICE_KERBS = [^\n]*;\n(\/\/ ROADCLEAR4_BAKE_END)/;
if(!pattern.test(source))throw Error('missing bake block');
const next=source.replace(pattern,(_,a,b)=>a+'export const ROADCLEAR4_SERVICE_KERBS = '+JSON.stringify(rows)+';\n'+b);
if(process.argv.includes('--write'))fs.writeFileSync(file,next);
else if(source!==next)throw Error('stale kerb bake; run roadclear4_bake.mjs --write');
log('ROADCLEAR4_BAKE '+JSON.stringify(rows));process.exit(0);
