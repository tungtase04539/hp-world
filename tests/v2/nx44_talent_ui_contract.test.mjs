import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mountTalentApp,registerTalentPhone,renderRoleBadge,renderTalentProfile,destroy} from '../../js/talent/ui/index.js';
import {validateCatalog,validateSnapshot,SOLO_KEY} from '../../js/talent/ui/model.js';
import {text,i18n} from '../../js/talent/ui/strings.js';
import {describeEffect,effectCopy,effectI18n} from '../../js/talent/ui/effects.js';
import {v2EffectText,V2_EFFECTS} from '../../js/shared/talent/v2.js';
import {talentDom,settle} from './fixtures/nx24/dom.mjs';
import {enabled,memory} from './fixtures/nx24/solo.mjs';

const catalog=JSON.parse(fs.readFileSync(new URL('../../phaseD/talent/impl/UI/catalog.fixture.json',import.meta.url)));
const snapshot=(extra={})=>({apiVersion:1,catalogVersion:'talent-1',revision:7,serverNow:1794300000000,
 level:20,xp:17200,xpTotal:17200,mastery:0,masteryRewards:[],nextXp:null,earnedPoints:20,spentPoints:1,
 unlockedBranches:['trade','drive','craft','social','river','heritage','sport','arts'],nodes:['trade.t1'],
 milestones:[1,2,3,4,5,6].map(n=>`story.${n}.3.claimed`),primaryRole:null,showRoleIcon:true,
 daily:{vnDay:'2026-11-10',xp:0,eligibleSeconds:0},rank:{},groupXpBonusPct:0,groupXpBonusUntil:null,
 respec:{fee:30000,lastAppliedAt:null},freeRespecAvailable:true,...extra});
const button=(host,lang,key)=>{
 const result=host.querySelectorAll('button').find(b=>b.textContent===text(lang,key));
 assert.ok(result,`missing ${key} button`);return result;
};
const consent=host=>host.querySelectorAll('input').find(e=>e.dataset.focus==='consent');
const confirm=host=>{const check=consent(host);assert.ok(check);check.checked=true;check.onchange();};

test('server free respec is presented as free',async()=>{
 await talentDom(async({document})=>{
  validateCatalog(catalog);assert.equal(catalog.nodes.length,40);
  const state=validateSnapshot(snapshot()),commands=[],host=document.createElement('div');
  const dispose=mountTalentApp(host,{lang:'vi',talents:{catalog:async()=>catalog,state:async()=>state,
   command:async body=>{commands.push(structuredClone(body));return {ok:false,code:'not_eligible'};}}});
  try{
   await settle(()=>host.querySelector('.talent-summary'));
   button(host,'vi','respec').click();
   assert.match(host.textContent,/miễn phí/i,'the mounted server offer must say free');
   assert.doesNotMatch(host.textContent,/30[.,]000/);
   assert.doesNotMatch(consent(host).parentNode.textContent,/\d|đ\b/);
   assert.equal(button(host,'vi','apply').disabled,true,'preview and consent are required');
   confirm(host);assert.equal(button(host,'vi','apply').disabled,true,'consent alone cannot apply');
   const check=consent(host);check.checked=false;check.onchange();
   button(host,'vi','preview').click();
   assert.equal(button(host,'vi','apply').disabled,true,'preview alone cannot apply');
   confirm(host);assert.equal(button(host,'vi','apply').disabled,false);
   assert.deepEqual(commands,[],'preview and consent never send a command');
  }finally{dispose();}
 });
});

const absent=extra=>{const value=snapshot(extra);delete value.freeRespecAvailable;return value;};
const formatFee=(fee,lang)=>new Intl.NumberFormat(lang==='vi'?'vi-VN':'en-US').format(fee)+'\u00a0đ';
const status=host=>host.querySelector('.talent-status')?.textContent;
const idle=host=>host.querySelector('.talent-app')?.getAttribute('aria-busy')==='false';
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const byFocus=(host,key)=>host.querySelectorAll('[data-focus]').find(e=>e.dataset.focus===key);

// Every case mounts the real consumer against the frozen forty-node catalog.
// The online dependency traps also make any new local save or wallet read fail.
async function online(options,run){
 await talentDom(async context=>{
  const {document}=context,host=document.createElement('div'),lang=options.lang??'vi';
  let state=options.state??snapshot(),stateCalls=0;
  const commands=[],bodies=[];
  const h={...context,host,lang,commands,bodies,get stateCalls(){return stateCalls;},
   setState(next){state=next;},getState:()=>state,
   button:key=>button(host,lang,key),open:()=>button(host,lang,'respec').click(),
   preview:()=>button(host,lang,'preview').click(),confirm:()=>confirm(host),
   async reload(next=state){state=next;const count=stateCalls;await button(host,lang,'reload').onclick();await settle(()=>stateCalls>count&&idle(host));}};
  const talents={catalog:async()=>catalog,state:async()=>{stateCalls++;return options.read?options.read(h):structuredClone(state);},
   command:async body=>{bodies.push(body);commands.push(structuredClone(body));return options.command?options.command(body,h):{ok:false,code:'not_eligible'};}};
  const storage={getItem:()=>assert.fail('online storage read'),setItem:()=>assert.fail('online storage write')};
  const game={get wallet(){assert.fail('wallet read');},get money(){assert.fail('money read');}};
  const dispose=mountTalentApp(host,{lang,talents,storage,game,...options.deps});
  h.dispose=dispose;
  try{await settle(()=>host.querySelector('.talent-summary')&&idle(host));await run(h);}
  finally{dispose();}
 });
}

const quoteRows=[
 {name:'free with advertised paid fee',state:()=>snapshot(),kind:'free'},
 {name:'free without fee',state:()=>snapshot({respec:{lastAppliedAt:null}}),kind:'free'},
 {name:'free without respec row',state:()=>{const s=snapshot();delete s.respec;return s;},kind:'free'},
 {name:'free with null respec',state:()=>snapshot({respec:null}),kind:'free'},
 {name:'free with invalid paid fee',state:()=>snapshot({respec:{fee:'not a fee'}}),kind:'free'},
];
for(const flag of [false,'absent']){
 const state=extra=>flag==='absent'?absent(extra):snapshot({freeRespecAvailable:false,...extra});
 for(const fee of [0,1,30000,46250,Number.MAX_SAFE_INTEGER])quoteRows.push({name:`${flag} paid fee ${fee}`,state:()=>state({respec:{fee,lastAppliedAt:null}}),kind:'paid',fee});
 for(const [label,fee] of [['string','30000'],['NaN',NaN],['infinity',Infinity],['negative infinity',-Infinity],['negative',-1],['fraction',.5],['unsafe',Number.MAX_SAFE_INTEGER+1],['undefined',undefined],['null',null],['boolean',true],['object',{}],['array',[]],['bigint',30000n]]){
  quoteRows.push({name:`${flag} invalid ${label} fee`,state:()=>state({respec:{fee}}),kind:'unavailable'});
 }
 for(const [label,respec] of [['null',null],['undefined',undefined],['missing fee',{}],['scalar',30000]])quoteRows.push({name:`${flag} invalid respec ${label}`,state:()=>state({respec}),kind:'unavailable'});
 quoteRows.push({name:`${flag} absent respec`,state:()=>{const s=state();delete s.respec;return s;},kind:'unavailable'});
}
for(const [label,value] of [['undefined',undefined],['null',null],['string true','true'],['string false','false'],['zero',0],['one',1],['object',{}],['array',[]],['NaN',NaN]])quoteRows.push({name:`present non-boolean availability ${label}`,state:()=>snapshot({freeRespecAvailable:value}),kind:'unavailable'});

for(const lang of ['vi','en'])for(const row of quoteRows)test(`${lang}: mounted quote ${row.name}`,async()=>{
 const state=row.state(),before=structuredClone(state);
 await online({lang,state},async h=>{
  h.open();
  const check=consent(h.host);assert.ok(check);
  if(row.kind==='free'){
   assert.match(h.host.textContent,lang==='vi' ? /một lần.*miễn phí/i : /one free.*change/i);
   assert.doesNotMatch(h.host.textContent,/30[.,]000/);
   assert.doesNotMatch(check.parentNode.textContent,/\d|(?:^|\s)đ(?:\s|[.,;:]|$)/u);
  }else if(row.kind==='paid'){
   const fee=formatFee(row.fee,lang);
   assert.ok(h.host.textContent.includes(text(lang,'respecPaid').replace('{fee}',fee)));
   assert.ok(check.parentNode.textContent.includes(fee),'consent shows the exact localized fee with NBSP');
   if(row.fee!==30000)assert.doesNotMatch(h.host.textContent,/30[.,]000/);
  }else{
   assert.ok(h.host.textContent.includes(text(lang,'respecUnavailable')));
   assert.ok(check.parentNode.textContent.includes(text(lang,'confirmUnavailable')));
   assert.doesNotMatch(check.parentNode.textContent,/\d|(?:^|\s)đ(?:\s|[.,;:]|$)/u);
   assert.equal(check.disabled,true);
  }
  assert.equal(h.button('apply').disabled,true);
  await h.button('apply').onclick();assert.deepEqual(h.commands,[],'a disabled handler cannot apply');
  h.preview();assert.ok(h.host.querySelector('.talent-tree'),'an unusable optional quote does not hide the tree');
  assert.equal(h.button('apply').disabled,true);
  h.confirm();assert.equal(h.button('apply').disabled,row.kind==='unavailable');
  if(row.kind==='unavailable')await h.button('apply').onclick();
  assert.deepEqual(h.commands,[]);assert.deepEqual(state,before);
  assert.doesNotMatch(h.host.textContent,/\{fee\}|\[object Object\]|NaN|Infinity/);
 });
});

for(const lang of ['vi','en'])for(const signal of [true,false,'absent','invalid'])test(`${lang}: server signal ${signal} is independent of client accessor`,async()=>{
 let accessorCalls=0,legacyCalls=0;
 const state=signal==='absent'?absent():snapshot({freeRespecAvailable:signal==='invalid'?'true':signal});
 await online({lang,state,deps:{game:{v2:{getV2Enabled(){accessorCalls++;return signal!==true;}}},describeEffect:effect=>{legacyCalls++;assert.notEqual(typeof signal,'boolean','v2 must not call legacy override');return describeEffect(effect,lang);}}},async h=>{
  h.open();assert.ok(h.host.textContent.includes(text(lang,signal===true?'respecFree':signal==='invalid'?'respecUnavailable':'respecPaid').replace('{fee}',formatFee(30000,lang))));
  h.preview();
  const panel=h.host.querySelector('.talent-detail');
  if(typeof signal==='boolean')assert.equal(panel.querySelectorAll('p')[0].textContent,v2EffectText('trade.t1',lang));
  else assert.ok(legacyCalls>0,'an absent or invalid signal retains legacy effect presentation');
  assert.equal(accessorCalls,0,'online presentation must never consult the client v2 accessor');
 });
});

for(const lang of ['vi','en'])for(const v2 of [false,true])for(const signal of [true,false,'absent'])test(`${lang}: solo ${v2?'v2':'legacy'} ${signal} is preview only`,async()=>{
 await talentDom(async({document,events})=>{
  const state=signal==='absent'?absent():snapshot({freeRespecAvailable:signal});
  const storage=memory([[SOLO_KEY,JSON.stringify(state)]]),before=[...storage.data],commands=[],host=document.createElement('div');
  const dispose=mountTalentApp(host,{lang,solo:true,soloCatalog:catalog,storage,
   game:{v2:{getV2Enabled:()=>v2},quest3Content:enabled.content},talents:{command:body=>commands.push(body)}});
  try{
   await settle(()=>events.some(e=>e.kind==='hp3d:talent-state')&&idle(host));
   button(host,lang,'respec').click();assert.ok(host.textContent.includes(text(lang,'respecLocal')));
   assert.doesNotMatch(host.textContent,/30[.,]000/);
   button(host,lang,'preview').click();confirm(host);
   assert.equal(button(host,lang,'apply').disabled,true);await button(host,lang,'apply').onclick();
   const panel=host.querySelector('.talent-detail');
   assert.equal(panel.querySelectorAll('p')[0].textContent,v2?v2EffectText('trade.t1',lang):catalog.nodes[0].description[lang]);
   assert.deepEqual(commands,[]);assert.deepEqual(storage.writes,[]);assert.deepEqual([...storage.data],before);
   assert.equal(events.filter(e=>e.kind==='hp3d:talent-state').length,1,'preview never publishes a changed solo snapshot');
  }finally{dispose();}
 });
});

test('new apply requires preview and current consent, allows empty allocation and suppresses duplicates',async()=>{
 const reply=deferred();
 await online({command:()=>reply.promise},async h=>{
  h.open();const before=h.getState();
  const beforePreview=h.button('apply').onclick();assert.deepEqual(h.commands,[]);await beforePreview;
  h.confirm();const withoutPreview=h.button('apply').onclick();assert.deepEqual(h.commands,[]);await withoutPreview;
  h.preview();h.confirm();const apply=h.button('apply'),sending=apply.onclick();
  await apply.onclick();await h.button('apply').onclick();
  assert.equal(h.commands.length,1);const body=h.commands[0];
  assert.deepEqual(Object.keys(body).sort(),['apiVersion','expectedRevision','kind','nodes','primaryRole','reqId'].sort());
  assert.equal(body.apiVersion,1);assert.equal(body.expectedRevision,7);assert.equal(body.kind,'respec_apply');
  assert.match(body.reqId,/^[0-9a-f-]{36}$/);assert.deepEqual(body.nodes,[]);assert.equal(body.primaryRole,null);
  assert.equal(consent(h.host).disabled,true);assert.equal(h.button('apply').disabled,true);
  assert.deepEqual(h.getState(),before,'preview and pending commands do not mutate the server snapshot');
  const next=snapshot({revision:8,nodes:[],spentPoints:0,freeRespecAvailable:false});
  reply.resolve({ok:true,reqId:body.reqId,snapshot:next});await sending;
  assert.equal(status(h.host),text(h.lang,'saved'));assert.equal(consent(h.host),undefined);
  await apply.onclick();assert.equal(h.commands.length,1,'a stale apply closure cannot send after success');
  h.open();assert.equal(consent(h.host).checked,false);assert.equal(h.button('apply').disabled,true);
 });
});

test('preview allocation and learning retain their API v1 payloads',async()=>{
 await online({},async h=>{
  h.open();h.preview();
  for(const id of ['trade.t1','trade.t2']){
   byFocus(h.host,id).click();byFocus(h.host,'confirm').click();
  }
  assert.deepEqual(h.commands,[]);h.confirm();await h.button('apply').onclick();
  assert.deepEqual(h.commands[0].nodes,['trade.t1','trade.t2']);assert.equal(h.commands[0].primaryRole,null);
  assert.deepEqual(h.getState().nodes,['trade.t1']);
 });
 await online({},async h=>{
  byFocus(h.host,'trade.t2').click();await byFocus(h.host,'confirm').onclick();
  const body=h.commands[0];assert.deepEqual(Object.keys(body).sort(),['apiVersion','expectedRevision','kind','nodeId','reqId'].sort());
  assert.equal(body.kind,'learn');assert.equal(body.nodeId,'trade.t2');assert.equal(body.expectedRevision,7);
 });
});

const consentChanges=[
 {name:'revision',start:snapshot(),next:snapshot({revision:8})},
 {name:'free to paid',start:snapshot(),next:snapshot({freeRespecAvailable:false})},
 {name:'paid to free',start:snapshot({freeRespecAvailable:false}),next:snapshot()},
 {name:'fee',start:snapshot({freeRespecAvailable:false}),next:snapshot({freeRespecAvailable:false,respec:{fee:46250}})},
 {name:'unavailable quote',start:snapshot(),next:snapshot({freeRespecAvailable:null})},
];
for(const change of consentChanges)test(`a snapshot changing ${change.name} invalidates old consent and stale handlers`,async()=>{
 await online({state:change.start},async h=>{
  h.open();h.preview();h.confirm();const apply=h.button('apply'),oldCheck=consent(h.host);
  assert.equal(apply.disabled,false);await h.reload(change.next);
  assert.equal(consent(h.host).checked,false);assert.equal(h.button('apply').disabled,true);
  oldCheck.checked=true;oldCheck.onchange();await apply.onclick();await h.button('apply').onclick();
  assert.equal(consent(h.host).checked,false);assert.deepEqual(h.commands,[]);
  h.confirm();assert.equal(h.button('apply').disabled,change.name==='unavailable quote');
 });
});
test('a snapshot retaining revision, kind and fee retains consent even when v2 becomes legacy',async()=>{
 await online({state:snapshot({freeRespecAvailable:false})},async h=>{
  h.open();h.preview();h.confirm();await h.reload(absent({serverNow:1794300001000}));
  assert.equal(consent(h.host).checked,true);assert.equal(h.button('apply').disabled,false);assert.deepEqual(h.commands,[]);
 });
});

for(const code of ['revision_conflict','req_reused','active_session','other_409'])test(`${code} refreshes without resubmitting and clears consent`,async()=>{
 await online({command:(_body,h)=>{
  h.setState(snapshot({revision:8,freeRespecAvailable:false,respec:{fee:46250}}));
  return {ok:false,code:code==='other_409'?'not_eligible':code,...(code==='other_409'?{status:409}:{})};
 }},async h=>{
  h.open();h.preview();h.confirm();const apply=h.button('apply');await apply.onclick();
  assert.equal(h.commands.length,1);assert.equal(h.stateCalls,2);
  assert.ok(status(h.host).startsWith(text(h.lang,'refresh')));
  assert.equal(consent(h.host).checked,false);assert.equal(h.button('apply').disabled,true);
  assert.ok(h.host.textContent.includes(formatFee(46250,h.lang)));
  await apply.onclick();assert.equal(h.commands.length,1,'conflict is never automatically resubmitted');
 });
});
test('a conflict clears consent even when the refreshed key is unchanged',async()=>{
 await online({command:()=>({ok:false,code:'revision_conflict'})},async h=>{
  h.open();h.preview();h.confirm();await h.button('apply').onclick();
  assert.equal(h.commands.length,1);assert.equal(consent(h.host).checked,false);assert.equal(h.button('apply').disabled,true);
 });
});

for(const failure of ['transport','mismatched acknowledgement','malformed result','service_unavailable','retryable'])test(`uncertain ${failure} retries the identical request and allocation without new consent`,async()=>{
 await online({command:(body,h)=>{
  if(h.commands.length>1)return {ok:true,reqId:body.reqId,snapshot:snapshot({revision:8,nodes:body.nodes,spentPoints:3,freeRespecAvailable:false})};
  if(failure==='transport')throw Error('connection_lost');
  if(failure==='mismatched acknowledgement')return {ok:true,reqId:'another-request',snapshot:snapshot({revision:8})};
  if(failure==='malformed result')return {};
  return {ok:false,code:failure==='retryable'?'error':'service_unavailable',retryable:failure==='retryable'};
 }},async h=>{
  h.open();h.preview();for(const id of ['trade.t1','trade.t2']){byFocus(h.host,id).click();byFocus(h.host,'confirm').click();}
  h.confirm();await h.button('apply').onclick();
  assert.equal(h.commands.length,1);assert.ok(status(h.host).startsWith(text(h.lang,'unknown')));
  assert.equal(h.button('apply').disabled,true);assert.equal(consent(h.host).disabled,true);
  // A later read can invalidate new-apply consent; replay still belongs to the
  // original command, with its captured allocation, revision and request id.
  await h.reload(snapshot({revision:8,freeRespecAvailable:null}));
  assert.equal(consent(h.host).checked,false);assert.equal(h.button('apply').disabled,true);
  const retry=h.button('retry');await retry.onclick();
  assert.equal(h.commands.length,2);assert.deepEqual(h.commands[1],h.commands[0]);
  assert.equal(h.bodies[1],h.bodies[0],'pending reuses the same body object');
  assert.deepEqual(h.commands[1].nodes,['trade.t1','trade.t2']);assert.equal(h.commands[1].expectedRevision,7);
  assert.equal(status(h.host),text(h.lang,'saved'));
  await retry.onclick();assert.equal(h.commands.length,2,'a stale retry cannot create a new command');
 });
});

for(const lang of ['vi','en'])for(const retry of [false,true])test(`${lang}: insufficient money reports the consented fee ${retry?'after retry':'before clearing pending'}`,async()=>{
 await online({lang,state:snapshot({freeRespecAvailable:false,respec:{fee:54321}}),command:(_body,h)=>h.commands.length===1&&retry?{ok:false,code:'service_unavailable'}:{ok:false,code:'insufficient_money'}},async h=>{
  h.open();h.preview();h.confirm();await h.button('apply').onclick();
  if(retry){await h.reload(snapshot({revision:8,freeRespecAvailable:false,respec:{fee:98765}}));await h.button('retry').onclick();}
  assert.equal(status(h.host),text(lang,'insufficientMoneyFee').replace('{fee}',formatFee(54321,lang)));
  assert.doesNotMatch(status(h.host),/30[.,]000|98[.,]765/);
  if(retry){assert.deepEqual(h.commands[1],h.commands[0]);assert.equal(h.button('apply').disabled,true);}
 });
});

test('an account change stops command publication, stale applies and stale reloads',async()=>{
 await online({command:()=>({ok:false,code:'account_changed'})},async h=>{
  h.open();h.preview();h.confirm();const apply=h.button('apply'),reload=h.button('reload');await apply.onclick();
  assert.equal(status(h.host),text(h.lang,'account_changed'));assert.equal(h.host.querySelector('.talent-summary'),null);
  assert.equal(consent(h.host),undefined);assert.equal(h.host.querySelector('.talent-detail'),null);
  await apply.onclick();await reload.onclick();assert.equal(h.commands.length,1);assert.equal(h.stateCalls,1);
 });
});
test('account_changed during refresh clears the old account instead of keeping its tree',async()=>{
 await online({read:h=>h.stateCalls>1?{ok:false,code:'account_changed'}:snapshot()},async h=>{
  h.open();h.preview();h.confirm();const apply=h.button('apply');await h.reload();
  assert.equal(status(h.host),text(h.lang,'account_changed'));assert.equal(h.host.querySelector('.talent-summary'),null);
  await apply.onclick();assert.deepEqual(h.commands,[]);
 });
});

for(const lang of ['vi','en'])for(const availability of [true,false])test(`${lang}: all forty v2 detail panels use one exact shared effect (${availability})`,async()=>{
 let legacyCalls=0;
 await online({lang,state:snapshot({freeRespecAvailable:availability}),deps:{describeEffect:()=>{legacyCalls++;return 'legacy override';}}},async h=>{
  assert.equal(Object.keys(V2_EFFECTS).length,40);
  for(const node of catalog.nodes){
   byFocus(h.host,'branch-'+node.branchId).click();byFocus(h.host,node.id).click();
   const panel=h.host.querySelector('.talent-detail'),paragraphs=panel.querySelectorAll('p'),expected=v2EffectText(node.id,lang);
   assert.equal(typeof expected,'string');assert.equal(paragraphs.length,2,node.id);
   assert.deepEqual(panel.children.map(e=>e.tagName),['DIV','P','P','BUTTON']);
   assert.equal(panel.querySelector('h3').textContent,node.name[lang]);
   assert.equal(panel.querySelector('.talent-tier').textContent,`${lang==='vi'?'Bậc':'Tier'} ${node.tier}`);
   assert.equal(paragraphs[0].textContent,expected,node.id);assert.ok(paragraphs[1].textContent.startsWith(text(lang,'gate')));
   assert.equal(panel.textContent.split(expected).length-1,1,'the shared effect appears exactly once');
   assert.ok(!paragraphs.some(p=>p.textContent===node.description[lang]),node.id+' omits talent-1 catalog prose');
   for(const effect of node.effects)assert.ok(!paragraphs.some(p=>p.textContent===describeEffect(effect,lang)),node.id+' omits legacy effect paragraphs');
   assert.doesNotMatch(panel.textContent,/legacy override/);
  }
  assert.equal(legacyCalls,0);assert.deepEqual(h.commands,[]);
 });
});

for(const lang of ['vi','en'])for(const override of [false,true])test(`${lang}: legacy keeps all forty catalog descriptions and effect helpers ${override?'with override':'with fallback'}`,async()=>{
 const calls=[];
 await online({lang,state:absent(),deps:{describeEffect:(effect,context)=>{calls.push({effect,context});return override?'Local effect override.':'';}}},async h=>{
  for(const node of catalog.nodes){
   byFocus(h.host,'branch-'+node.branchId).click();byFocus(h.host,node.id).click();
   const panel=h.host.querySelector('.talent-detail'),paragraphs=panel.querySelectorAll('p');
   assert.equal(paragraphs.length,2+node.effects.length);assert.equal(paragraphs[0].textContent,node.description[lang]);
   for(const [index,effect] of node.effects.entries()){
    assert.equal(paragraphs[index+2].textContent,override?'Local effect override.':describeEffect(effect,lang));
    assert.equal(describeEffect(effect,lang),effectCopy[effect.key][lang]);
    assert.equal(effectI18n[lang]['talent.ui.effect.'+effect.key],effectCopy[effect.key][lang]);
   }
   assert.equal(calls.at(-1).context.lang,lang);assert.equal(calls.at(-1).context.node.id,node.id);
   assert.equal(calls.at(-1).context.snapshot.revision,7);
  }
  assert.deepEqual(h.commands,[]);
 });
});

test('non-string shared helper output renders neutral unavailable copy in both languages',()=>{
 const result=spawnSync(process.execPath,['--import',fileURLToPath(new URL('../net/register.mjs',import.meta.url)),fileURLToPath(new URL('./fixtures/nx44/invalid_effect_case.mjs',import.meta.url))],{encoding:'utf8',timeout:120000});
 assert.equal(result.status,0,result.stdout+result.stderr);
 assert.match(result.stdout,/INVALID_EFFECT_OK cases=14/);
});

test('new and existing UI keys resolve in both languages and fixed warning/consent/errors have no numbers',()=>{
 assert.deepEqual(Object.keys(i18n.vi).sort(),Object.keys(i18n.en).sort());
 const source=fs.readFileSync(new URL('../../js/talent/ui/index.js',import.meta.url),'utf8');
 const keys=new Set([...source.matchAll(/\bt\(['"]([^'"]+)['"]\)/g)].map(m=>m[1]));
 for(const key of ['respecFree','respecPaid','respecUnavailable','respecLocal','confirmFree','confirmPaid','confirmUnavailable','confirmLocal','insufficientMoneyFee','effectUnavailable'])keys.add(key);
 for(const lang of ['vi','en']){
  for(const key of keys){assert.ok(i18n[lang]['talent.ui.'+key],`${lang} ${key}`);assert.equal(text(lang,key),i18n[lang]['talent.ui.'+key]);}
  for(const key of ['warning','confirm','insufficient_money'])assert.doesNotMatch(text(lang,key),/\d/);
  for(const key of ['respecPaid','confirmPaid','insufficientMoneyFee'])assert.equal(text(lang,key).split('{fee}').length-1,1);
 }
});

test('public profile and role badge retain bilingual signatures and hide private respec data',async()=>{
 await talentDom(async({document})=>{
  for(const lang of ['vi','en']){
   const host=document.createElement('div'),profile={level:20,mastery:2,showRoleIcon:true,primaryRole:'trade',
    roleTitle:{vi:'Vai thử',en:'Practice role'},titles:['trade.t5','invalid.t5'],respec:{fee:87654},freeRespecAvailable:true,
    masteryRewards:[{bound:true,rank:1,kind:'name_frame',name:{vi:'Khung thử',en:'Practice frame'}}]};
   const remove=renderTalentProfile(host,profile,{lang});assert.ok(host.textContent.includes(text(lang,'level')));
   assert.ok(host.textContent.includes(profile.roleTitle[lang]));assert.doesNotMatch(host.textContent,/87[.,]?654|freeRespecAvailable/);
   assert.equal(host.querySelector('.talent-public').dataset.masteryFrame,'1');remove();assert.equal(host.children.length,0);
   const unbadge=renderRoleBadge(host,profile,{lang});assert.ok(host.querySelector('.talent-role-badge'));unbadge();
   renderRoleBadge(host,{...profile,showRoleIcon:false},{lang});assert.equal(host.children.length,0);
   renderRoleBadge(host,{...profile,primaryRole:'invalid'},{lang});assert.equal(host.children.length,0);
  }
 });
});

test('phone unmount, reopen, params and destroy prevent late commands from publishing into a new mount',async()=>{
 await talentDom(async({document,events})=>{
  let app,unregistered=0;const host=document.createElement('div'),reply=deferred(),oldCommands=[],newCommands=[];
  const oldAdapter={catalog:async()=>catalog,state:async()=>snapshot(),command:body=>{oldCommands.push(body);return reply.promise;}};
  const fresh=snapshot({revision:2,freeRespecAvailable:false,respec:{fee:46250}});
  const nextAdapter={catalog:async()=>catalog,state:async()=>fresh,command:body=>{newCommands.push(body);return {ok:false,code:'not_eligible'};}};
  const unregister=registerTalentPhone(value=>{app=value;return ()=>{unregistered++;};});
  try{
   app.mount(host,{lang:'en',net:{talents:oldAdapter}},{tab:'respec'});await settle(()=>consent(host)&&idle(host));
   button(host,'en','preview').click();confirm(host);const oldApply=button(host,'en','apply'),sending=oldApply.onclick();
   assert.equal(oldCommands.length,1);app.unmount();assert.equal(host.children.length,0);
   app.mount(host,{lang:'en',net:{talents:nextAdapter}},{tab:'respec'});await settle(()=>consent(host)&&idle(host));
   assert.equal(consent(host).checked,false);assert.ok(host.textContent.includes(formatFee(46250,'en')));
   const current=host.querySelector('.talent-app'),before=host.textContent;
   reply.resolve({ok:true,reqId:oldCommands[0].reqId,snapshot:snapshot({revision:8,nodes:[],spentPoints:0})});await sending;
   await oldApply.onclick();assert.equal(host.querySelector('.talent-app'),current);assert.equal(host.textContent,before);
   assert.equal(oldCommands.length,1);assert.deepEqual(newCommands,[]);assert.deepEqual(events,[]);
   app.onParams({branchId:'drive',nodeId:'drive.t2'});await settle(()=>byFocus(host,'drive.t2')&&idle(host));
   assert.equal(host.querySelector('.talent-detail').querySelector('p').textContent,v2EffectText('drive.t2','en'));
   destroy();assert.equal(host.children.length,0);assert.equal(unregistered,1);destroy();unregister();assert.equal(unregistered,1);
  }finally{unregister();}
 });
});

test('disposing an unresolved load prevents late tree and solo snapshot publication',async()=>{
 await talentDom(async({document,events})=>{
  const host=document.createElement('div'),reply=deferred();
  const dispose=mountTalentApp(host,{solo:true,soloCatalog:()=>reply.promise,storage:memory(),game:{v2:{getV2Enabled:()=>false}}});
  dispose();reply.resolve(catalog);await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));
  assert.equal(host.children.length,0);assert.deepEqual(events,[]);
 });
});
