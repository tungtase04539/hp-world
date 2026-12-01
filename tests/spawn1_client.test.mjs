await import('./net/register.mjs');
const {beforeCamkeys1}=await import('./staircam1_oracles.mjs'); // CAMKEYS1 exact undo, composed after SPAWN1.
if(process.env.SPAWN1_BASE==='1'){const {register}=await import('node:module');register('../tools/qa/spawn1/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const S=await import('../js/shared/spawns.js');
const {inYard}=await import('../js/nq/site.js');
const {beforeSPAWN1}=await import('./spawn1_oracles.mjs');
const proof=JSON.parse(readFileSync(new URL('../tools/qa/spawn1/provenance.json',import.meta.url)));
const source=file=>readFileSync(new URL('../'+(process.env.SPAWN1_BASE==='1'?'E/base/':'')+file,import.meta.url),'utf8');
test('SPAWN1 fallback at line 408 uses the shared event window and server switch, faces the stage',async()=>{
  const line=source('js/main.js').split('\n')[407],AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
  for(const policy of [undefined,{...S.NQYARD_EVENT,enabled:false},{...S.NQYARD_EVENT,endMs:0}]){
    const hooks=[],gamehooks={on:(name,fn)=>{assert.equal(name,'worldReady');hooks.push(fn);}},cam={yaw:0};
    const run=new AsyncFunction('shared','net','gamehooks','cam',line.replace("(await import('./shared/spawns.js'))",'shared')+'\nreturn SPAWN;');
    const shared={...S,soloSpawn:p=>S.soloSpawn(p,Date.parse('2026-11-20T10:00:00+07:00'))};
    const p=await run(shared,{mode:'solo',spawnPolicy:async()=>policy},gamehooks,cam);
    if(policy)assert.deepEqual(p,{x:15,z:80});
    else{assert.equal(p.id,'nqyard');assert.ok(inYard(p.x,p.z));const g={pState:{yaw:Math.PI}};hooks.forEach(f=>f(g));assert.equal(g.pState.yaw,p.yaw);assert.equal(cam.yaw,p.yaw-Math.PI);}
  }
});
test('SPAWN1 reviewed fallback replacement preserves all other 1798 lines byte for byte',()=>{
  const s=source('js/main.js');assert.equal(s.split('\n').length-1,1798);
  assert.equal(createHash('sha256').update(beforeCamkeys1(beforeSPAWN1(s,'js/main.js'),'js/main.js')).digest('hex'),proof.baseSha256); // CAMKEYS1 landed before SPAWN1 was integrated
  assert.throws(() => beforeSPAWN1(s.replace('soloSpawn(', 'badSpawn('), 'js/main.js'));
});
