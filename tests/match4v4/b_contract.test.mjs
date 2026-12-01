await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const file=path=>new URL('../../'+path,import.meta.url);
test('LT4V4B primary: deterministic penalty rules and closed-form ball replay are delivered',async()=>{
 assert.ok(fs.existsSync(file('js/shared/match4v4/penalty.js')),'LT4V4B pure penalty rules are required');
 const {ballAt,PK}=await import('../../js/shared/match4v4/penalty.js');assert.equal(typeof ballAt,'function');assert.deepEqual(PK.sigma,[.12,.45,1.10]);
});
test('LT4V4B primary: server penalty implementation exists with its five reserved inputs',async()=>{
 assert.ok(fs.existsSync(file('server/src/game/match4v4/modes/penalty.js')),'LT4V4B server mode is required');
 const {default:mode}=await import('../../server/src/game/match4v4/modes/penalty.js');assert.equal(mode.modeId,2);assert.deepEqual([...mode.inputs],[24,25,26,27,28]);
});
test('LT4V4B primary: client stub has been replaced by the actual flag-gated mode',async()=>{
 const source=fs.readFileSync(file('js/match4v4/modes/penalty.js'),'utf8');assert.match(source,/id:'penalty',modeId:2/,'R1 requires replacing the stub');
 const {default:mode}=await import('../../js/match4v4/modes/penalty.js');assert.equal(mode.id,'penalty');assert.equal(typeof mode.install,'function');
});
test('LT4V4B primary: goal furniture is absent while the penalty flag is off',async()=>{
 assert.ok(fs.existsSync(file('js/match4v4/pitch_goals.js')),'LT4V4B furniture builder is required');
 const {createPitchGoals}=await import('../../js/match4v4/pitch_goals.js');let added=0;assert.equal(createPitchGoals({scene:{add(){added++;}},penalty:false}),null);assert.equal(added,0);
});
test('OFF registry never requests the penalty module or its furniture; lobby offers only Kéo Co',async()=>{
 const {execFileSync}=await import('node:child_process');
 const code=`import {registerHooks} from 'node:module';
 registerHooks({load(url,ctx,next){if(/\\/(?:modes\\/penalty|pitch_goals)\\.js$/.test(url))throw Error('OFF requested penalty: '+url);return next(url,ctx);}});
 const {createRegistry}=await import('./js/match4v4/modes/index.js');
 const modes=await createRegistry('?lt4v4=1');if(modes.length!==1||modes[0].id!=='tug')throw Error('OFF lobby modes');`;
 execFileSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',code],{cwd:new URL('../../',import.meta.url),timeout:30000,stdio:'pipe'});
});
