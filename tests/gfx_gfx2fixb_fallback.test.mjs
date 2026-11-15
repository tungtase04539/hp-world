await import('./net/register.mjs');
const {default:test,before}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {nativeProbe}=await import('./fixtures/gfx2fixb/native.mjs');
// CI checks the same pixels on software; native visual acceptance opts in.
const native=process.env.GFX2FIXB_NATIVE==='1';

let probe;
before(async()=>{
 probe=await nativeProbe({native,visit:async({page})=>page.evaluate(async()=>{
  const {fallbackProbe}=await import('/tests/fixtures/gfx2fixb/fallback_probe.js');const rows=[];
  for(const profile of ['T3','T1'])for(const id of ['C1','C2','C6','C7'])rows.push(fallbackProbe(gfx2fixb.renderer,{id,profile,width:profile==='T3'?1280:1170,height:profile==='T3'?720:2532,dpr:profile==='T3'?1:3}));
  return rows;
 })});
 console.log('GFX2FIXbR fallback backend='+probe.backend+' renderer='+probe.identity.renderer);
 assert.equal(probe.backend,native?'native':'swiftshader');
},{timeout:1320000});
for(const profile of ['T3','T1'])for(const id of ['C1','C2','C6','C7'])test(`GFX2FIXbR ${profile}/${id} seed-1 fallback retains masses without isolated sub-10px bright flecks`,()=>{
 assert.deepEqual(probe.errors,[]);
 const row=probe.result.find(r=>r.profile===profile&&r.id===id),message=JSON.stringify({id,profile,smallBright:row.smallBright,components:row.components.length});
 assert.equal(row.smallBright,0,message);assert.ok(row.components.some(c=>c.width>=10&&c.height>=10),'Retain resolved cloud shapes: '+message);
});
