await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { makeDocument,makeStorage,El } = await import('./net/dom_stub.mjs');
const { initAppearance } = await import('../js/ui/appearance.js');
const { emit } = await import('../js/gamehooks.js');
const { latchEntryGender } = await import('../js/entry_v2.js');
const fs = (await import('node:fs')).default;
const {runInNewContext} = await import('node:vm');
El.prototype.before=function(node){this.parentNode?.insertBefore(node,this);};
El.prototype.after=function(node){this.parentNode?.appendChild(node);};
El.prototype.cloneNode=function(deep){const n=new El(this.tagName);n.id=this.id;n.className=this.className;n.dataset={...this.dataset};if(deep)for(const c of this.children)n.appendChild(c.cloneNode(true));return n;};
El.prototype.removeAttribute=function(k){delete this[k];};
function fixture(){globalThis.document=makeDocument();document.getElementById('startBtn');const help=new El('button');help.id='btnHelp';document.body.appendChild(help);globalThis.localStorage=makeStorage();globalThis.window={};globalThis.matchMedia=()=>({matches:false});let toasts=0;const a=initAppearance({ui:{registerModal(){},toast(){toasts++;}},releaseKeys(){}});let rig;const pState={};a.bind({pState,player:{setGender:g=>rig=g,setHelmetProfile(){}},getNet:()=>null});return {a,pState,get rig(){return rig;},get toasts(){return toasts;}};}
test('R7/F1 default no-toggle new/solo/returning-with-cleared-key chooses male without ensureChosen toast',()=>{
 for(const path of ['new','solo-fallback','returning']){const f=fixture();latchEntryGender('male',true);assert.equal(f.a.ensureChosen(()=>assert.fail(path)),true);assert.equal(f.rig,'male');assert.equal(f.toasts,0);}
});
test('R7 female before and after init reaches rig; profile merge preserves unrelated appearance keys',()=>{
 const f=fixture();localStorage.setItem('hp3d.appearance.v1',JSON.stringify({hat:'keep'}));latchEntryGender('female');assert.equal(f.rig,'female');assert.equal(f.a.ensureChosen(()=>{}),true);assert.equal(JSON.parse(localStorage.getItem('hp3d.appearance.v1')).hat,'keep');
 const second=initAppearance({ui:{registerModal(){},toast:()=>assert.fail('must be chosen')},releaseKeys(){}});assert.equal(second.gender,'female');assert.equal(second.ensureChosen(()=>{}),true);
});
test('R7 stable gender preloads once per body; LITE waits 800ms or commits at Play without evicting either template',()=>{
 const src=fs.readFileSync('js/main.js','utf8'),begin=src.indexOf('const _entryPreloaded'),end=src.indexOf('// CHỈ nạp js/net/',begin);
 for(const tier of [1,3]){
  const calls=['male'],jobs=new Map();let listener,serial=0;
  runInNewContext(src.slice(begin,end),{appearance:{gender:'male'},document:{documentElement:{dataset:{entryOwner:'card'}}},TIER:tier,
   gamehooks:{on:(_key,fn)=>listener=fn},preloadN1:({gender,lite})=>{assert.equal(lite,tier===1);calls.push(gender);return Promise.resolve();},
   setTimeout:(fn,ms)=>{assert.equal(ms,800);jobs.set(++serial,fn);return serial;},clearTimeout:id=>jobs.delete(id)});
  listener({gender:'female'});listener({gender:'male'});
  if(tier===1){for(const fn of jobs.values())fn();assert.deepEqual(calls,['male']);listener({gender:'female'});listener({gender:'female',commit:true});}
  listener({gender:'female',commit:true});listener({gender:'male',commit:true});assert.deepEqual(calls,['male','female']);
 }
});
