await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const flag=await import('../../js/match4v4/flag.js');
const {init,early}=await import('../../js/match4v4/index.js');
const {emit}=await import('../../js/gamehooks.js');
test('client and penalty default OFF, penalty is subordinate to the main flag',()=>{
  assert.equal(flag.LT4V4_DEFAULT,false);assert.equal(flag.LT4V4_PENALTY_DEFAULT,false);
  for(const search of ['', '?lt4v4=0','?lt4v4pk=1','?lt4v4=bad','?lt4v4=0&lt4v4pk=1']){assert.equal(flag.lt4v4Enabled(search),false);assert.equal(flag.lt4v4PenaltyEnabled(search),false);}
  assert.equal(flag.lt4v4Enabled('?lt4v4=1'),true);assert.equal(flag.lt4v4PenaltyEnabled('?lt4v4=1'),false);
  assert.equal(flag.lt4v4PenaltyEnabled('?lt4v4=1&lt4v4pk=1'),true);
});
test('OFF/offline/no proof builds and fetches nothing; repeated init remains inert',()=>{
  const old=globalThis.fetch;let fetched=0,enabled=0;globalThis.fetch=()=>{fetched++;throw Error('unexpected fetch');};
  const ctx={net:{match:{supported:()=>false,enable(){enabled++;}}},scene:{add(){assert.fail('stage added without proof');}}};
  try{early(ctx);assert.equal(init(ctx),undefined);assert.equal(init({net:null}),undefined);assert.equal(enabled,0);
    location.search='?lt4v4=1';const off=init(ctx);for(let i=0;i<10;i++)emit('frame',.016,0,ctx);off();assert.equal(fetched,0);
  }finally{location.search='';globalThis.fetch=old;}
});
test('only one ONLINE row changed; solo list and static imports are byte-identical to base',()=>{
  const {execFileSync}=requireNode();const current=fs.readFileSync(new URL('../../js/dot1.js',import.meta.url),'utf8');
  const base=execFileSync('git',['show','f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43:js/dot1.js'],{encoding:'utf8'});
  assert.equal(current.replace("  ['match4v4', () => import('./match4v4/index.js')],\n",''),base);
  assert.equal((current.match(/match4v4\/index\.js/g)||[]).length,1);
});
const child=await import('node:child_process');function requireNode(){return child;}
test('registry loads tug and null penalty safely; flag OFF never requests a penalty edge',async()=>{
  const {createRegistry,checkMode}=await import('../../js/match4v4/modes/index.js');
  const off=await createRegistry('?lt4v4=1');assert.deepEqual(off.map(m=>m.id),['tug']);assert.ok(checkMode(off[0]));
  const on=await createRegistry('?lt4v4=1&lt4v4pk=1');assert.deepEqual(on.map(m=>m.id),['tug']);
  const s=fs.readFileSync(new URL('../../js/match4v4/modes/index.js',import.meta.url),'utf8');assert.match(s,/if\(lt4v4PenaltyEnabled\(search\)\)[\s\S]*import\('\.\/penalty\.js'\)/);
  assert.equal(fs.readFileSync(new URL('../../js/match4v4/modes/penalty.js',import.meta.url),'utf8').trim(),'export default null; // LT4V4B');
});
test('mode registry contract is usable by a generic stage, HUD and input owner',async()=>{
  const {createRegistry}=await import('../../js/match4v4/modes/index.js');
  for(const mode of await createRegistry('?lt4v4=1&lt4v4pk=1')){
    assert.equal(typeof mode.id,'string');assert.ok(Number.isInteger(mode.modeId));
    for(const optional of ['install','uninstall'])assert.ok(mode[optional]===undefined||typeof mode[optional]==='function');
    const instance=mode.create({match:{serverNow:()=>10000,send(){assert.fail('a spectator cannot emit match inputs');}}},{mySeat:-1,netIds:Array(8).fill(0),npcMask:255,slot:0,matchRef:1,startAt:10000});
    for(const key of ['tick','event','key','frame','hud','tutorialSteps','dispose'])assert.equal(typeof instance[key],'function',mode.id+'.'+key);
    assert.equal(instance.key({type:'keydown',code:'Space'}),false);instance.frame(1/60,10000);
    assert.equal(typeof instance.hud(),'object');assert.ok(instance.tutorialSteps().every(key=>typeof key==='string'&&contentKey(key)));
    instance.dispose();assert.equal(instance.key({type:'keydown',code:'Space'}),false);
  }
});
function contentKey(key){return /^[ABC]-T[123]$/.test(key);}
