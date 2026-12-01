import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS,gameTime} from '../../js/shared/v2/clock.js';
import {activeStreetEvents,eventPresentation,startStreetEvents} from '../../js/v2/street_events.js';
import {streetScheduleForDay} from '../../js/shared/v2/world/street.js';
import {renderPhoneHome} from '../../js/phone/home.js';
import {PHONE_APPS} from '../../js/phone/routes.js';

await import('../net/register.mjs');
const {startI1World}=await import('../../js/v2/integration/world.js');
const {host:worldHost,worldHarness,deferred}=await import('./fixtures/nx34b/host.mjs');
const news=()=>import('../../js/phone/street_news.js');
const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const tables=Object.fromEntries(['events','world_copy','transit_geo','world_v2'].map(name=>
  [name,JSON.parse(readFileSync(new URL(`../../content/v2/${name}.json`,import.meta.url),'utf8'))]));
const instant=(day,hour)=>Math.floor(V2_CLOCK_EPOCH_MS+(day+hour/24)*GAME_DAY_S*1000);
const instants=[instant(10,15.25),instant(11,3.25)];
const presentations=now=>activeStreetEvents(tables,now).map(event=>eventPresentation(tables,event,now));
const zoneName=zone=>tables.transit_geo.zones.find(row=>row.id===zone)?.name.vi;
const options=(nowMs=instants[0],playerZone='K4',limit=3)=>({nowMs,playerZone,zoneName,limit});

// Minimal DOM owned by this test. It records text, attributes and child order;
// no browser, rasterisation, external fixture or layout engine is involved.
class FakeNode {
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attributes={};this.dataset={};this.style={};this.className='';this.scrollTop=0;this._text='';this._html='';}
  get classList(){return {add:(...names)=>{this.className=[...new Set([...this.className.split(' ').filter(Boolean),...names])].join(' ');},contains:name=>this.className.split(' ').includes(name)};}
  set textContent(value){this.children.forEach(child=>child.parentNode=null);this.children=[];this._text=String(value);this._html='';}
  get textContent(){return this._text+this.children.map(child=>child.textContent).join('');}
  set innerHTML(value){this.children=[];this._text='';this._html=String(value);}
  get innerHTML(){return this._html;}
  setAttribute(key,value){this.attributes[key]=String(value);if(key==='class')this.className=String(value);}
  getAttribute(key){return this.attributes[key]??null;}
  append(...nodes){for(const node of nodes){node.remove();node.parentNode=this;this.children.push(node);}}
  appendChild(node){this.append(node);return node;}
  replaceChildren(...nodes){for(const child of this.children)child.parentNode=null;this.children=[];this._text='';this._html='';this.append(...nodes);}
  remove(){if(this.parentNode){const siblings=this.parentNode.children;siblings.splice(siblings.indexOf(this),1);this.parentNode=null;}}
  after(node){const parent=this.parentNode;node.remove();node.parentNode=parent;parent.children.splice(parent.children.indexOf(this)+1,0,node);}
  replaceWith(node){this.after(node);this.remove();}
  get lastElementChild(){return this.children.at(-1);}
  contains(node){return this===node||this.children.some(child=>child.contains(node));}
  descendants(){return this.children.flatMap(child=>[child,...child.descendants()]);}
  querySelectorAll(selector){return this.descendants().filter(node=>selector[0]==='.'?node.classList.contains(selector.slice(1)):selector==='[data-focus]'?node.dataset.focus!==undefined:node.tagName===selector.toUpperCase());}
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
  click(){this.onclick?.();}
  focus(){document.activeElement=this;}
}
function fakeDOM(t){
  const prior={document:globalThis.document,localStorage:globalThis.localStorage};
  globalThis.document={createElement:tag=>new FakeNode(tag),createElementNS:(_,tag)=>new FakeNode(tag),documentElement:{lang:'vi',dataset:{theme:'day'}},activeElement:null,getElementById:()=>null};
  globalThis.localStorage={getItem:()=>null};
  t.after(()=>Object.assign(globalThis,prior));
  return new FakeNode('main');
}
function serialize(node){
  const properties=Object.fromEntries(['id','type','src','alt','width','height','title','hidden'].filter(key=>node[key]!==undefined).map(key=>[key,node[key]]));
  const attributes=Object.fromEntries(Object.entries(node.attributes).map(([key,value])=>[key,key==='href'?value.replace(/^.*\/assets\//,'assets/'):value]));
  return JSON.stringify([node.tagName,node.className,attributes,node.dataset,node.style,properties,node._text,node._html,node.children.map(child=>JSON.parse(serialize(child)))]);
}
const homeOptions=(lang='vi',native=false)=>({game:{net:{online:true},dayNight:{clockString:'08:00'},weather:{current:{state:'cold',temperatureBand:'cold'}}},apps:PHONE_APPS,lang,native,stampTotal:2,summary:{balance:1234,friends:2},notices:[],open(){},badge:()=>0});

test('NX212 Provides source contracts and module version are real exports',async()=>{
  const contracts=[
    ['js/phone/street_news.js',/export const PHONE_STREET_NEWS_VERSION\s*=\s*1\b/],
    ['js/phone/street_news.js',/export function streetNewsRows\(/],
    ['js/phone/street_news.js',/export function renderStreetNews\(/],
    ['js/v2/integration/world.js',/v2StreetNews/],
    ['js/phone/home.js',/renderStreetNews/],
  ];
  for(const [file,pattern]of contracts)assert.match(read(file),pattern,file);
  const module=await news();assert.equal(module.PHONE_STREET_NEWS_VERSION,1);
  assert.equal(typeof module.streetNewsRows,'function');assert.equal(typeof module.renderStreetNews,'function');
});

test('NX212 real seeded events at two fixed instants sort here, hours, then id and obey limits deterministically',async()=>{
  const {streetNewsRows}=await news();
  const expected=[['k4.10.1','k2.10.1','k5.10.0','k3.10.0'],['k6.11.0','k1.11.0','k5.11.0']];
  for(const [i,now]of instants.entries()){
    const input=presentations(now),before=structuredClone(input),opts=options(now,i===0?'K4':'K6');
    input.forEach(Object.freeze);Object.freeze(input);
    const rows=streetNewsRows(input,opts);
    assert.deepEqual(rows.map(row=>row.id),expected[i].slice(0,3));
    assert.deepEqual(rows,streetNewsRows(input,opts),'same instant twice');
    assert.deepEqual(rows,streetNewsRows([...input].reverse(),opts),'input order cannot change ranking');
    assert.deepEqual(input,before,'formatting must not mutate presentations');
    assert.deepEqual(streetNewsRows(input,{...opts,limit:10}).map(row=>row.id),expected[i]);
    assert.deepEqual(streetNewsRows(input,{...opts,limit:1}),rows.slice(0,1));
    assert.deepEqual(streetNewsRows(input,{...opts,limit:0}),[]);
    assert.deepEqual(streetNewsRows(input,{nowMs:now,playerZone:opts.playerZone,zoneName}),rows,'default limit is three');
    assert.ok(Object.isFrozen(rows));assert.equal(rows[0].here,true);
    assert.deepEqual(rows.map(row=>row.hoursLeft),i===0?[3,1,1]:[2,2,2]);
    for(const row of rows){
      const source=input.find(event=>event.id===row.id);
      assert.deepEqual(Object.keys(row).sort(),['id','type','zone','zoneLabel','lead','benefit','hoursLeft','position','icon','here'].sort());
      assert.ok(Object.isFrozen(row));assert.equal(row.zoneLabel,zoneName(row.zone));
      assert.equal(row.lead,source.lead);assert.equal(row.benefit,source.benefit);assert.equal(row.icon,source.icon);
      assert.deepEqual(row.position,source.position);assert.equal(row.here,row.zone===opts.playerZone);
    }
  }
});

test('NX212 rows accept only active occurrences, including exact start/end and the current game day',async()=>{
  const {streetNewsRows}=await news(),now=instants[0],time=gameTime(now);
  const schedule=tables.transit_geo.zones.flatMap(zone=>streetScheduleForDay(tables,zone.id,time.day));
  const all=schedule.map(event=>eventPresentation(tables,event,now));
  assert.ok(all.length>presentations(now).length,'fixture includes upcoming and expired events');
  assert.deepEqual(streetNewsRows(all,options(now,'K4',100)),streetNewsRows(presentations(now),options(now,'K4',100)));
  const occurrence=activeStreetEvents(tables,now)[0];
  for(const [hour,visible]of [[occurrence.startHour,true],[occurrence.endHour,false]]){
    const at=Math.ceil(V2_CLOCK_EPOCH_MS+(occurrence.gameDay+hour/24)*GAME_DAY_S*1000),row=eventPresentation(tables,occurrence,at);
    assert.equal(streetNewsRows([row],options(at)).length,visible?1:0);
  }
  assert.deepEqual(streetNewsRows(presentations(now),options(instant(time.day+1,15.25))),[]);
  const none=instant(10,21.25);assert.equal(presentations(none).length,0);assert.deepEqual(streetNewsRows([],options(none)),[]);
});

test('NX212 invalid or missing inputs never throw or expose malformed rows',async()=>{
  const {streetNewsRows}=await news(),input=presentations(instants[0]);
  for(const value of [undefined,null,{},'events',[null],[{}]])assert.deepEqual(streetNewsRows(value,options()),[]);
  for(const opts of [undefined,null,{},options(NaN),options(Infinity),options('now'),options(-1),options(instants[0],'K4',-1),options(instants[0],'K4',1.5)])assert.deepEqual(streetNewsRows(input,opts),[]);
  assert.deepEqual(streetNewsRows(input,{...options(),zoneName(){throw Error('zone unavailable');}}),[]);
  assert.deepEqual(streetNewsRows([{get id(){throw Error('bad presentation');}}],options()),[]);
});

test('NX212 empty news appends nothing; live rows render localized copy and 44px directions using presentation positions',async t=>{
  const host=fakeDOM(t),{streetNewsRows,renderStreetNews}=await news(),rows=streetNewsRows(presentations(instants[0]),options());
  host.append(new FakeNode('aside'));const before=serialize(host);
  for(const value of [[],null,undefined])renderStreetNews(host,value,{lang:'vi'});
  assert.equal(serialize(host),before);
  for(const lang of ['vi','en']){
    host.replaceChildren();const destinations=[];
    renderStreetNews(host,rows,{lang,onDirections:position=>destinations.push(position)});
    const section=host.querySelector('.phoneStreetNews');assert.ok(section.classList.contains('phoneGlass'));
    assert.equal(host.querySelectorAll('.phoneStreetNews').length,1);assert.equal(section.querySelector('h2').textContent,lang==='en'?'Street news':'Tin phố');
    assert.equal(section.querySelectorAll('.phoneStreetNewsRow').length,rows.length);
    for(const [i,item]of section.querySelectorAll('.phoneStreetNewsRow').entries()){
      for(const text of [rows[i].lead,rows[i].benefit,rows[i].zoneLabel,lang==='en'?`${rows[i].hoursLeft} h left`:`còn ${rows[i].hoursLeft} giờ`])assert.ok(item.textContent.includes(text),text);
      const button=item.querySelector('button');assert.equal(button.textContent,lang==='en'?'Directions':'Chỉ đường');
      assert.equal(button.style.height,'44px');assert.equal(button.style.minWidth,'44px');button.click();
      assert.equal(destinations.at(-1),rows[i].position);assert.deepEqual(destinations.at(-1),presentations(instants[0]).find(p=>p.id===rows[i].id).position);
    }
    assert.equal(section.querySelector('text'),null,'UI copy must remain outside SVG');
  }
});

test('NX212 absent positions have no directions and unsupported event glyphs fall back silently to phone icons',async t=>{
  const host=fakeDOM(t),{streetNewsRows,renderStreetNews}=await news();
  const input=presentations(instants[0]),rows=streetNewsRows(input,options());
  renderStreetNews(host,[{...rows[0],position:null,icon:'evt-not-in-phone'},{...rows[1],icon:'bell'}],{lang:'vi'});
  assert.equal(host.querySelectorAll('button').length,1);assert.equal(host.querySelectorAll('.phoneStreetNewsRow').length,2);
  assert.ok(host.querySelectorAll('use').every(node=>/icons\.svg#u3-(bell|navigate)$/.test(node.getAttribute('href'))));
});

test('NX212 home flag-off serialized DOM is unchanged for missing, null and empty news in both languages/layouts',t=>{
  const host=fakeDOM(t),hashes={};
  for(const lang of ['vi','en'])for(const native of [false,true]){
    const opts=homeOptions(lang,native);renderPhoneHome(host,opts);const before=serialize(host);
    hashes[`${lang}:${native}`]=createHash('sha256').update(before).digest('hex');
    for(const streetNews of [undefined,null,[]]){renderPhoneHome(host,{...opts,streetNews});assert.equal(serialize(host),before);}
    assert.equal(host.querySelector('.phoneStreetNews'),null);
  }
  // Captured before production edits; sprite URLs are relative in serialize().
  assert.deepEqual(hashes,{
    'vi:false':'dfc13aff17334ce065d70eeca150a91718506d7a1903180d73c21466f5d226be',
    'vi:true':'75c6b45f99461d37b24fe81578d9f21ea9f01b6e25505adf33b039454f0eb604',
    'en:false':'e9488bc215bcc417f84253f33e01c50d6168cd5db6504075c78a42ef9e9c9b4e',
    'en:true':'8aa4a5167914ff092e17d72a02573d87b165bf2a83594add492f3a075a8409a9',
  });
});

test('NX212 solo without a V2 world preserves the pinned home DOM in both languages/layouts',t=>{
  const host=fakeDOM(t),hashes={};
  for(const lang of ['vi','en'])for(const native of [false,true]){
    const opts=homeOptions(lang,native);opts.game.net.online=false;opts.game.v2={search:'?v2=0'};
    renderPhoneHome(host,opts);const before=serialize(host);
    // WALLETFIX1 changes only fresh solo money; retain every other byte of the historical DOM pin.
    const format=value=>new Intl.NumberFormat(lang==='en'?'en-US':'vi-VN').format(value)+(native?' đ':'');
    const fresh=JSON.stringify(format(40000)),historical=JSON.stringify(format(150000));
    assert.equal(before.split(fresh).length-1,1,'the fresh wallet amount appears exactly once');
    hashes[`${lang}:${native}`]=createHash('sha256').update(before.replace(fresh,historical)).digest('hex');
    renderPhoneHome(host,{...opts,streetNews:[]});assert.equal(serialize(host),before);
    assert.equal(host.querySelector('.phoneStreetNews'),null);
  }
  assert.deepEqual(hashes,{
    'vi:false':'c78c05d52c0cc4800264aed8c55f35e5dc440db3e49a605e4fef5d32481c5de4',
    'vi:true':'4c786f6b7a0e768c9dcd3cf0f2460c47884a83abc2266b57fbfaa3cef71c9464',
    'en:false':'8b092d3ba1388493d0d2dd3b15033c13c4e6db7bea644ccc10ac800f4e3bcd19',
    'en:true':'097e62768c70a56a5ba46869214ba11e5a8a46cc898845930219a96dbc0b09de',
  });
});

test('NX212 home inserts exactly one card between bento and notices and routes directions through the current accessor',async t=>{
  const host=fakeDOM(t),{streetNewsRows}=await news(),rows=streetNewsRows(presentations(instants[0]),options());
  for(const native of [false,true]){
    const opts=homeOptions('vi',native),destinations=[];opts.game.v2StreetNews={directions:p=>destinations.push(p)};
    renderPhoneHome(host,opts);const before=serialize(host);
    renderPhoneHome(host,{...opts,streetNews:rows});const card=host.querySelector('.phoneStreetNews');assert.ok(card);
    const index=host.children.indexOf(card);assert.ok(host.children[index-1].classList.contains('phoneBento'));assert.ok(host.children[index+1].classList.contains('phoneNotices'));
    card.querySelector('button').click();assert.equal(destinations[0],rows[0].position);
    opts.game.v2StreetNews={directions:p=>destinations.push(p.id)};card.querySelector('button').click();assert.equal(destinations[1],rows[0].position.id);
    delete opts.game.v2StreetNews;assert.doesNotThrow(()=>card.querySelector('button').click());
    card.remove();assert.equal(serialize(host),before,'adding the card must not change existing home DOM');
  }
});

test('NX212 registry source guards the missing accessor and its real renderHome call passes at most three live rows',async t=>{
  const home=fakeDOM(t),source=read('js/phone/registry.js'),{streetNewsRows}=await news(),rows=streetNewsRows(presentations(instants[0]),options());
  const body=source.slice(source.indexOf('function renderHome(){'),source.indexOf('function scheduleHome()'));
  assert.match(body,/game\??\.v2StreetNews\?\.rows\?\.\(3\)\s*\?\?\s*null/,'missing game.v2StreetNews must produce no card');
  const base=homeOptions(),context={...base,objective:{},talent:null,home,host:{hidden:false},active:null,tray:{native:false},updateLauncher(){},renderDock(){},visiblePhoneApps:()=>base.apps,lang:()=>base.lang,openPhone(){},badgeCount:()=>0,renderPhoneHome};
  const render=runInNewContext(`(${body})`,context);render();const before=serialize(home);assert.equal(home.querySelector('.phoneStreetNews'),null);
  context.game.v2StreetNews={rows(limit){assert.equal(limit,3);return rows;},directions(){}};render();assert.ok(home.querySelector('.phoneStreetNews'));
  context.game.v2StreetNews={rows(){throw Error('optional world unavailable');}};assert.doesNotThrow(render);assert.equal(serialize(home),before);
  delete context.game.v2StreetNews;render();assert.equal(serialize(home),before);
});

function harness({game=worldHost().game,now=instants[0]}={}){
  const h=worldHarness(),load=h.loadModules,destinations=[];
  game.pState.pos.x=tables.transit_geo.zones.find(row=>row.id==='K4').seeds[0][0];
  game.pState.pos.z=tables.transit_geo.zones.find(row=>row.id==='K4').seeds[0][1];
  h.options.now=()=>now;h.options.installVehicles=()=>({dispose(){}});
  h.options.loadModules=async()=>{
    const modules=await load();modules[5].setDestination=position=>{destinations.push(position);return true;};
    modules[1]={startStreetEvents(ctx,options){const events=startStreetEvents(ctx,{...options,document:null});return {...events,dispose(){h.counts.events++;events.dispose();}};}};
    return modules;
  };
  return {...h,game,destinations};
}

test('NX212 real I1 seam publishes a frozen read-only accessor using the world clock, player zone, names and active events',async()=>{
  const h=harness(),{streetNewsRows}=await news(),session=await startI1World(h.game,h.options);
  try{
    const accessor=h.game.v2StreetNews,descriptor=Object.getOwnPropertyDescriptor(h.game,'v2StreetNews');
    assert.equal(accessor.version,1);assert.ok(Object.isFrozen(accessor));assert.equal(typeof descriptor.get,'function');assert.equal(descriptor.set,undefined);
    assert.throws(()=>{h.game.v2StreetNews={};},TypeError);
    assert.deepEqual(accessor.rows(3),streetNewsRows(presentations(instants[0]),options()));
    assert.deepEqual(accessor.rows(),accessor.rows(3));assert.equal(accessor.rows(1).length,1);
    const position=accessor.rows(1)[0].position;accessor.directions(position);assert.equal(h.destinations[0],position);
    h.game.pState.pos.x=tables.transit_geo.zones.find(row=>row.id==='K2').seeds[0][0];h.game.pState.pos.z=tables.transit_geo.zones.find(row=>row.id==='K2').seeds[0][1];
    assert.equal(accessor.rows(1)[0].zone,'K2','zone is sampled at each phone opening');
    session.dispose();assert.equal(Object.hasOwn(h.game,'v2StreetNews'),false);assert.deepEqual(accessor.rows(),[]);assert.deepEqual(accessor.directions(position),[]);
    assert.equal(h.counts.events,1);assert.equal(h.counts.objects,1);assert.equal(h.counts.meshes,1);
  }finally{session.dispose();}
});

test('NX212 optional accessor calls fail closed if producers, time, player or map become unavailable',async()=>{
  const h=harness(),session=await startI1World(h.game,h.options);
  try{
    const accessor=h.game.v2StreetNews;assert.ok(accessor);
    for(const [object,key]of [[session.world.events,'active'],[session.world.ctx,'nowMs'],[session.world.ctx.player,'pos']]){
      const original=object[key];object[key]=()=>{throw Error('unavailable');};assert.deepEqual(accessor.rows(),[]);object[key]=original;
    }
    session.world.ctx.map.setDestination=()=>{throw Error('map unavailable');};assert.deepEqual(accessor.directions({x:0,z:0}),[]);
  }finally{session.dispose();}
});

test('NX212 accessor restores exact prior data/getter descriptors on disposal and rejected startup',async()=>{
  for(const reject of [false,true])for(const descriptor of [
    {value:{previous:true},writable:true,configurable:true,enumerable:false},
    {get:()=>({previous:true}),set(){},configurable:true,enumerable:false},
  ]){
    const h=harness();Object.defineProperty(h.game,'v2StreetNews',descriptor);
    if(reject){h.tables.running=null;await assert.rejects(startI1World(h.game,h.options),/vehicle_state_ports_required/);}
    else{const session=await startI1World(h.game,h.options);assert.equal(h.game.v2StreetNews.version,1);session.dispose();session.dispose();}
    assert.deepEqual(Object.getOwnPropertyDescriptor(h.game,'v2StreetNews'),descriptor);
    assert.equal(Object.hasOwn(h.game,'worldV2Ports'),false);assert.equal(h.counts.events,1);
  }
  const h=harness();h.tables.running=null;await assert.rejects(startI1World(h.game,h.options),/vehicle_state_ports_required/);
  assert.equal(Object.hasOwn(h.game,'v2StreetNews'),false);
});

test('NX212 cleanup preserves a foreign replacement and never resurrects an already disposed accessor',async()=>{
  const h=harness(),first=await startI1World(h.game,h.options);
  const next=harness({game:h.game}),second=await startI1World(next.game,next.options);
  first.dispose();assert.equal(h.game.v2StreetNews.version,1);second.dispose();assert.equal(Object.hasOwn(h.game,'v2StreetNews'),false);
  const foreign=harness(),session=await startI1World(foreign.game,foreign.options),replacement={foreign:true};
  Object.defineProperty(foreign.game,'v2StreetNews',{value:replacement,writable:true,configurable:true});session.dispose();assert.equal(foreign.game.v2StreetNews,replacement);
});

test('NX212 V2-off and aborted/rejected world startup publish no street news',async()=>{
  const off=harness();off.game.v2={search:'?v2=0'};const session=await startI1World(off.game,off.options);
  assert.equal(session.world.enabled,false);assert.equal(Object.hasOwn(off.game,'v2StreetNews'),false);session.dispose();
  const h=harness(),controller=new AbortController(),entered=deferred(),held=deferred(),load=h.options.loadModules;
  const pending=startI1World(h.game,{...h.options,signal:controller.signal,loadModules:async()=>{entered.resolve();await held.promise;return load();}});
  await entered.promise;controller.abort();held.resolve();await assert.rejects(pending,/session_unavailable/);
  assert.equal(Object.hasOwn(h.game,'v2StreetNews'),false);assert.equal(Object.hasOwn(h.game,'worldV2Ports'),false);
  const rejected=harness();await assert.rejects(startI1World(rejected.game,{...rejected.options,loadModules:async()=>{throw Error('producer rejected');}}),/producer rejected/);
  assert.equal(Object.hasOwn(rejected.game,'v2StreetNews'),false);
});
