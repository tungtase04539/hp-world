await import('./net/register.mjs');
const {test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {TOUCH_TABS,touchTabFor,createTouchNavigation,bindTouchHistory}=await import('../js/phone/touch-tabs.js');
const {touchEntries,touchRouteController}=await import('../js/phone/touch-home.js');
const {PHONE_APPS,resolvePhoneRoute}=await import('../js/phone/routes.js');
const {V2_APPS}=await import('../js/phone/v2_apps.js');

test('the approved four sections cover every controller, legacy alias and wallet page',()=>{
  assert.deepEqual(TOUCH_TABS.map(t=>t.title.vi),['Bản đồ','Nhiệm vụ','Liên lạc','Thêm']);
  const sections={map:'map maps',quest:'quests story resident-guide tour-stamps street_news jobs4 so',
    contact:'contacts messages calls friends club groups chat community resident-social story-messages npc-contacts',
    more:'wallet wheel garage wardrobe home quan activities thu-vui photo talents guide settings feedback shop4 fleet house album rep origin'};
  for(const [tab,ids] of Object.entries(sections))for(const id of ids.split(' '))assert.equal(touchTabFor(id),tab,id);
  const apps=new Map(PHONE_APPS.map(a=>[a.id,{...a,unified:true,solo:a.id!=='club'}]));
  for(const [id,solo] of [['contacts',true],['calls',false],['groups',false],['resident-guide',true]])apps.set(id,{id,solo,title:{vi:id,en:id},icon:'guide'});
  const entries=(tab,offline)=>touchEntries(tab,apps,offline,()=>!offline);
  const locks=rows=>rows.filter(row=>row.locked).map(row=>row.id);
  assert.deepEqual(locks(entries('contact',true)).sort(),['calls','chat','club','groups']);
  assert.deepEqual(locks(entries('contact',false)),[]);
  // A disconnected player can reopen an existing feedback draft. Fresh solo
  // sessions have no feedback launcher and see the same lock as other online tools.
  assert.equal(touchEntries('more',apps,true,id=>id==='demoFeedbackButton').find(r=>r.id==='feedback').locked,false);
  const ids=()=>TOUCH_TABS.flatMap(t=>entries(t.id,true).map(row=>row.id));
  assert.ok(V2_APPS.every(a=>!ids().includes(a.id)));
  for(const a of V2_APPS)apps.set(a.id,{...a,solo:a.soloOk});
  assert.ok(V2_APPS.every(a=>ids().includes(a.id)));
  assert.deepEqual(locks(entries('more',true)),['wheel','garage','feedback','rep']);
  assert.equal(new Set(ids()).size,ids().length);
  for(const id of ['resident-guide','story-messages','calls','groups','contacts','street_news','jobs4','house']){
    const route=resolvePhoneRoute(id,{from:'notification'});assert.ok(touchRouteController(route,apps,false),id);
    assert.equal(route.params.from,'notification');assert.equal(touchTabFor(id),touchTabFor(route.id));
  }
});

test('deep links keep their source parameters and each section has a separate back stack',()=>{
  const nav=createTouchNavigation();assert.equal(nav.tab,'map');assert.equal(nav.current,undefined);
  nav.visit('wallet',{page:'garage'});nav.visit('quan');assert.equal(nav.tab,'more');
  nav.visit('story-messages',{who:{id:8}});assert.equal(nav.tab,'contact');
  assert.equal(nav.select('more').id,'quan');assert.deepEqual(nav.back(),{id:'wallet',params:{page:'garage'}});
  assert.deepEqual(nav.select('contact').params.who,{id:8});nav.visit('story-messages',{who:{id:9}});
  assert.equal(nav.back(),undefined);nav.select('more');nav.select('more');assert.equal(nav.current,undefined);
  nav.visit('resident-guide',{step:'map'});assert.equal(nav.tab,'quest');
  nav.visit('maps',{destination:{x:0,z:0}});assert.equal(nav.tab,'map');
  nav.reset();assert.equal(nav.tab,'map');assert.equal(nav.select('quest'),undefined);
});

test('browser Back first leaves the app then closes, even after closing and reopening in one event turn',()=>{
  const win=new EventTarget(),entries=[{city:true}];let pending=false,depth=2,backs=0;
  win.history={get state(){return entries.at(-1);},pushState(state){entries.push(state);},back(){pending=true;}};
  function pop(){entries.pop();pending=false;win.dispatchEvent(new Event('popstate'));}
  const sync=bindTouchHistory(win,()=>depth>0,()=>{depth--;backs++;});
  sync();assert.equal(entries.length,2);pop();assert.equal(depth,1);assert.equal(entries.length,2);
  pop();assert.equal(depth,0);assert.deepEqual(entries,[{city:true}]);assert.equal(backs,2);
  depth=1;sync();depth=0;sync();assert.ok(pending);depth=1;sync();pop();
  assert.equal(depth,1);assert.equal(entries.length,2);assert.equal(backs,2);
});

test('live street news uses the matching catalog copy for its title, benefit and zone',async t=>{
  const {readFile}=await import('node:fs/promises');
  const {touchNewsRows}=await import('../js/phone/street_news.js');
  const {uiPlain,isUiText}=await import('../js/shared/ui_text.js');
  const json=async url=>JSON.parse(await readFile(url,'utf8'));
  t.mock.method(globalThis,'fetch',async url=>({ok:true,json:()=>json(url)}));
  const copy=await json(new URL('../content/v2/world_copy.json',import.meta.url));
  const geo=await json(new URL('../content/v2/transit_geo.json',import.meta.url));
  const variant=copy.variants[0],zone=geo.zones[0];
  for(const lang of ['vi','en']){
    const row={type:variant.typeId,zone:zone.id,lead:variant.lead[lang],benefit:variant.benefit[lang],hoursLeft:2};
    const rows=await touchNewsRows([row,{...row,lead:'unregistered'}],lang);assert.equal(rows.length,1);
    for(const [field,value] of [['lead',row.lead],['benefit',row.benefit],['zoneLabel',zone.name[lang]]]){
      assert.ok(isUiText(rows[0][field]));assert.equal(uiPlain(rows[0][field]),value);
    }
  }
});
