import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as kit from '../../js/ui/v2kit.js';
import {withTestDOM,deferred,turn} from '../../tools/qa/i1d_test_support.mjs';
import {mount,repViewModel} from '../../js/phone/rep.js';
import {createCupsTab,cupsViewModel,strongestViewModel} from '../../js/v2/cups_tab.js';
import {WEEKLY_CUPS} from '../../js/shared/v2/rep.js';
import {loadTables} from './harness.mjs';
import {AT,POSITIONS,boardFixture,cupsFixture,sessionFixture} from './fixtures/nx56/data.mjs';

const namedImages=(root,name)=>root.querySelectorAll('[role="img"]').filter(el=>el.getAttribute('aria-label')===name);
for(const lang of ['vi','en']){
  test(`NX56 real rep through I1/G14 exposes ordinal standing (${lang})`,()=>withTestDOM(async({host})=>{
    const f=sessionFixture({lang}),stop=mount(host,f.ctx);
    try{
      await stop.ready;assert.ok(f.readyCalls>0);assert.ok(host.querySelector('[data-app="rep"]'));
      assert.ok(host.textContent.includes(lang==='vi'?'Bạn · hạng 214 · 1,04 · 24 ca':'You · rank 214 · 1.04 · 24 shifts'));
      assert.ok(namedImages(host,lang==='vi'?'Hạng 214':'Rank 214').length>=2,'real rep row and pinned standing need a semantic ordinal badge');
    }finally{stop();}
  }));
  test(`NX56 real cups through I1/G14 exposes canonical division (${lang})`,()=>withTestDOM(async({host})=>{
    const f=sessionFixture({lang}),cups=createCupsTab(f.ctx);cups.show(host,'cups');
    try{
      await cups.refresh();assert.ok(f.readyCalls>0);assert.ok(host.querySelector('[data-app="cups"]'));
      assert.ok(host.textContent.includes(lang==='vi'?'Hội bạn đang thứ 4 / 37':'Your club is 4 / 37'));
      assert.ok(namedImages(host,lang==='vi'?'Bảng Tân binh':'Division Rookie').length>=2,'real current cup and chess need a semantic division badge');
    }finally{cups.dispose();}
  }));
}

const invalid=[undefined,null,0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'214',{},[]];
const ordinalName=(n,lang)=>Number.isSafeInteger(n)&&n>=1?`${lang==='en'?'Rank':'Hạng'} ${n}`:lang==='en'?'Unranked':'Chưa xếp hạng';
const divisionName=(row,lang)=>row?`${lang==='en'?'Division':'Bảng'} ${row.title[lang]}`:lang==='en'?'Division unavailable':'Bảng chưa rõ';
function frozen(value){if(value&&typeof value==='object'){assert.ok(Object.isFrozen(value));for(const child of Object.values(value))frozen(child);}}
function semantic(el,name,value){
  assert.equal(el.tagName,'SECTION');assert.equal(el.getAttribute('role'),'img');assert.equal(el.getAttribute('aria-label'),name);
  assert.equal(el.getAttribute('title'),name);assert.equal(el.textContent,value);assert.equal(el.querySelector('button,[role="button"],a,input'),null);
  assert.equal(el.querySelector('[aria-label]'),null,'one accessible name per badge');
  assert.equal(el.querySelector('[data-rank]'),null);assert.equal(el.dataset.rank,undefined);
  for(const g of el.querySelectorAll('svg'))assert.equal(g.getAttribute('aria-hidden'),'true');
  for(const use of el.querySelectorAll('use'))assert.doesNotMatch(use.getAttribute('href'),/d1-rank-/);
}
const noCareer=root=>{
  assert.equal(root.querySelector('[data-component="RankBadge"],[data-rank]'),null);
  for(const use of root.querySelectorAll('use'))assert.doesNotMatch(use.getAttribute('href'),/d1-rank-/);
};

test('NX56 descriptors preserve every existing component and export, career models and fmtMoney exactly',()=>{
  const preserved=JSON.parse(fs.readFileSync(new URL('./fixtures/nx56/preserved.json',import.meta.url),'utf8')),tables=loadTables();
  assert.deepEqual(Object.keys(kit).filter(k=>!['OrdinalRankBadgeModel','CupDivisionBadgeModel'].includes(k)),preserved.exports);
  assert.deepEqual(kit.KIT_COMPONENTS.filter(c=>!['OrdinalRankBadge','CupDivisionBadge'].includes(c.name)),preserved.descriptors);
  for(const {lang,rank,state,model}of preserved.career)assert.deepEqual(kit.RankBadgeModel({rank,state},{tables,lang}),model);
  for(const {lang,value,result}of preserved.money)assert.equal(kit.fmtMoney(value,lang),result);
  assert.deepEqual(kit.KIT_COMPONENTS.find(c=>c.name==='OrdinalRankBadge'),{name:'OrdinalRankBadge',d1:'§9',states:['default','small','podium'],provisional:false});
  assert.deepEqual(kit.KIT_COMPONENTS.find(c=>c.name==='CupDivisionBadge'),{name:'CupDivisionBadge',d1:'§10',states:['default','unknown'],provisional:false});
});

for(const lang of ['vi','en']){
  test(`NX56 ordinal models/render/update accept safe standings without career inference (${lang})`,()=>withTestDOM(async({doc})=>{
    const tables={get ranks(){assert.fail('ordinal/division models must never read career tables');}},ui=kit.createV2Kit({doc,lang,tables});
    const el=ui.render.OrdinalRankBadge({position:1,podium:true});let events=0;el.addEventListener('click',()=>events++);
    for(const position of [...POSITIONS,...invalid])for(const podium of [true,false]){
      const name=ordinalName(position,lang),value=Number.isSafeInteger(position)&&position>=1?String(position):'—';
      const model=kit.OrdinalRankBadgeModel({position,podium},{lang,tables});frozen(model);assert.equal(model.position,value==='—'?null:position);
      assert.equal(model.stateWord,name);assert.equal(model.value,value);assert.deepEqual(model.aria,{role:'img'});assert.deepEqual(model.buttons,[]);
      assert.equal(model.glyph,podium&&position===1?'d1-cup':null);assert.equal(model.rank,undefined);
      assert.equal(ui.update(el,{position,podium}),el);semantic(el,name,value);
      assert.equal(el.querySelectorAll('use').length,podium&&position===1?1:0);
      if(podium&&position===1)assert.match(el.querySelector('use').getAttribute('href'),/#d1-cup$/);
    }
    el.dispatchEvent(new Event('click'));assert.equal(events,1,'update retains the caller element and listeners');
    for(const state of ['default','small','podium'])for(const props of [null,NaN,{}, {position:NaN}]){
      const model=kit.OrdinalRankBadgeModel({...props,state},{lang,tables});frozen(model);assert.equal(model.state,state);assert.ok(model.stateWord.trim());
      semantic(ui.render.OrdinalRankBadge({...props,state}),ordinalName(null,lang),'—');
    }
  }));
  test(`NX56 canonical and malformed division models/render/update (${lang})`,()=>withTestDOM(async({doc})=>{
    const malformed=[null,{},[],{id:'rookie'}, {id:'Rookie',title:{vi:'Tân binh',en:'Rookie'}},
      {id:'rookie-1',title:{vi:'Tân binh',en:'Rookie'}},{id:'rookie',title:{vi:' ',en:'Rookie'}},
      {id:'rookie',title:{vi:'Tân binh',en:''}}, {id:'rookie',title:{vi:'Tân binh'}},{id:'rookie',title:{vi:5,en:'Rookie'}}];
    const ui=kit.createV2Kit({doc,lang}),el=ui.render.CupDivisionBadge({division:WEEKLY_CUPS.divisions[0]});
    for(const division of [...WEEKLY_CUPS.divisions,...malformed])for(const state of ['default','unknown']){
      const valid=WEEKLY_CUPS.divisions.includes(division),name=divisionName(valid?division:null,lang);
      const props={division,state},model=kit.CupDivisionBadgeModel(props,{lang});frozen(model);assert.equal(model.state,state);
      assert.equal(model.stateWord,name);assert.equal(model.value,name);assert.deepEqual(model.aria,{role:'img'});assert.deepEqual(model.buttons,[]);
      assert.deepEqual(model.division,valid?division:null);ui.update(el,props);semantic(el,name,name);assert.equal(el.querySelector('svg'),null);
    }
    const supplied={id:'local_division',title:{vi:'Tên bảng do bên gọi cung cấp',en:'Caller supplied division title'}};
    const before=structuredClone(supplied),model=kit.CupDivisionBadgeModel({division:supplied},{lang});frozen(model);
    assert.equal(model.stateWord,divisionName(supplied,lang));assert.deepEqual(supplied,before);assert.equal(Object.isFrozen(supplied),false,'kit copies caller data before freezing');
    for(const props of [null,NaN,{}]){const m=kit.CupDivisionBadgeModel(props,null);frozen(m);assert.ok(m.stateWord.trim());assert.deepEqual(m.buttons,[]);}
  }));

  test(`NX56 rep slots use actual DTO ranks, including invalid and out of order rows (${lang})`,()=>withTestDOM(async({host})=>{
    const positions=[214,4,2,1,3,Number.MAX_SAFE_INTEGER,0,-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1],board=boardFixture(positions),f=sessionFixture({lang,board});
    const before=JSON.stringify(board),stop=mount(host,f.ctx);try{
      await stop.ready;noCareer(host);
      const vm=repViewModel(board,{lang}),rows=host.querySelectorAll('.v2-rep-rows li'),podium=host.querySelectorAll('.v2-rep-podium-item');
      assert.equal(rows.length,positions.length);assert.equal(podium.length,3);
      for(const [i,row]of rows.entries()){
        const el=row.querySelector('[data-component="OrdinalRankBadge"]');assert.ok(el);semantic(el,ordinalName(vm.rows[i].rank,lang),vm.rows[i].rank?String(vm.rows[i].rank):'—');
        assert.equal(el.querySelector('svg'),null);assert.ok(row.textContent.endsWith(vm.rows[i].valueText));
      }
      for(const [i,row]of podium.entries()){const el=row.querySelector('[role="img"]');semantic(el,ordinalName(positions[i],lang),String(positions[i]));assert.equal(el.querySelector('svg'),null,'first array entry is not inferred to be first place');}
      const pinned=host.querySelector('.v2-rep-pinned');assert.equal(vm.pinnedRank,214);assert.equal(pinned.childNodes.at(-1).textContent,vm.pinned);
      assert.equal(pinned.querySelectorAll('[role="img"]').length,1);assert.equal(JSON.stringify(board),before);
    }finally{stop();}
  }));

  test(`NX56 cups uses canonical DTO divisions and strongest list slots (${lang})`,()=>withTestDOM(async({host})=>{
    for(const id of [...WEEKLY_CUPS.divisions.map(d=>d.id),'unknown','rookie-1',null]){
      const api=cupsFixture(id),f=sessionFixture({lang,cups:api}),cups=createCupsTab(f.ctx),before=JSON.stringify(api);cups.show(host,'cups');
      try{
        await cups.refresh();noCareer(host);const vm=cupsViewModel(api,{lang,nowMs:AT}),canonical=WEEKLY_CUPS.divisions.find(d=>d.id===id)??null;
        assert.deepEqual(vm.current.divisionRow,canonical);assert.deepEqual(vm.chessDivisionRow,canonical);frozen(vm);
        const badges=host.querySelectorAll('[data-component="CupDivisionBadge"]');assert.equal(badges.length,id===null?0:2);
        for(const el of badges)semantic(el,divisionName(canonical,lang),divisionName(canonical,lang));
        assert.equal(host.querySelector('.v2-cups-position').tagName,'P');assert.equal(host.querySelector('.v2-cups-position').textContent,vm.current.position);
        assert.equal(vm.current.position,lang==='vi'?'Hội bạn đang thứ 4 / 37':'Your club is 4 / 37');
        assert.deepEqual(vm.lastWeek,[lang==='vi'?'Câu cá · Hội Bến Sông hạng 1 · 18,4 kg':'Fishing · Club Bến Sông place 1 · 18.4 kg']);
        assert.ok(host.textContent.includes(vm.lastWeek[0]));for(const chip of host.querySelectorAll('.v2-cups-chip'))assert.equal(chip.tagName,'SPAN');
        cups.show(host,'ranking',{fetch:false});await cups.refresh();noCareer(host);
        const rows=host.querySelectorAll('.v2-cups-ranking li'),strongest=strongestViewModel(api,{lang}),expected=[...strongest.allTime,...strongest.form];
        assert.equal(rows.length,expected.length);
        for(const [i,row]of rows.entries()){
          const rank=row.querySelector('span.v2-cups-rank'),badge=rank.querySelector('[data-component="OrdinalRankBadge"]');
          semantic(badge,ordinalName(expected[i].rank,lang),String(expected[i].rank));assert.equal(rank.textContent,String(expected[i].rank));
          assert.equal(row.querySelector('.v2-cups-name').textContent,expected[i].name);assert.equal(row.querySelector('.v2-cups-value').textContent,expected[i].value);
        }
        assert.equal(JSON.stringify(api),before);
      }finally{cups.dispose();}
    }
  }));
}

test('NX56 pinned prose stays exact for ranked/unranked/invalid DTOs',()=>{
  for(const lang of ['vi','en'])for(const rank of [214,0,NaN]){
    const board=boardFixture();board.me.rank=rank;const vm=repViewModel(board,{lang});
    const n=rank===214?214:0;assert.equal(vm.pinned,lang==='vi'?`Bạn · hạng ${n} · 1,04 · 24 ca`:`You · rank ${n} · 1.04 · 24 shifts`);assert.equal(vm.pinnedRank,n||null);
  }
  const board=boardFixture();board.me={unranked:true,need:20,have:19};
  assert.equal(repViewModel(board).pinned,'Bạn chưa vào bảng · cần 20 ca nghề này');assert.equal(repViewModel(board).pinnedRank,null);
});

test('NX56 real actions, refresh, focus, scroll, account swap and synchronous cleanup remain valid',()=>withTestDOM(async({doc,host})=>{
  const launcher=doc.createElement('button');doc.body.append(launcher);launcher.focus();
  const f=sessionFixture(),stop=mount(host,f.ctx,{tab:'nice_home'});await stop.ready;
  const root=host.querySelector('[data-app="rep"]');root.scrollTop=123;host.scrollTop=64;
  const vote=host.querySelectorAll('button').find(b=>b.textContent==='Bầu');vote.focus();await vote.onclick();
  const action=f.calls.find(r=>r.path==='/v1/rep/vote');assert.equal(action.method,'POST');assert.equal(action.body.target,'home-a');assert.match(action.body.reqId,/^[a-f0-9-]{36}$/);
  assert.equal(doc.activeElement.textContent,'Bầu');assert.equal(root.scrollTop,123);assert.equal(host.scrollTop,64);
  await host.querySelector('.v2-rep-club-link').onclick();assert.deepEqual(f.opened,[['club',{tab:'ranking'}]]);
  stop();assert.equal(host.children.length,0);assert.equal(doc.activeElement,launcher);assert.equal(doc.head.children.length,0);
  const cups=createCupsTab(f.ctx);cups.show(host,'cups');await cups.refresh();
  await host.querySelector('.v2-cups-current button').onclick();assert.deepEqual(f.opened.at(-1),['jobs4']);
  f.setCups(cupsFixture('expert'));await cups.refresh();assert.equal(namedImages(host,'Bảng Cao thủ').length,2);
  f.setAccount('nx56-b');await cups.refresh();assert.equal(host.children.length,0,'old account view closes before repaint');
  cups.show(host,'cups');await cups.refresh();assert.equal(namedImages(host,'Bảng Cao thủ').length,2);cups.dispose();assert.equal(doc.head.children.length,0);
}));

test('NX56 flag-off, solo, unranked and delayed close never create an online standing',()=>withTestDOM(async({host,doc})=>{
  for(const options of [{enabled:false},{online:false}]){
    const f=sessionFixture(options),stop=mount(host,f.ctx);await stop.ready;assert.equal(f.calls.length,0);assert.equal(host.querySelector('[data-component="OrdinalRankBadge"]'),null);stop();
    const cups=createCupsTab(f.ctx);cups.show(host,'cups');await cups.refresh();assert.equal(f.calls.length,0);assert.equal(host.querySelector('[data-component="CupDivisionBadge"]'),null);cups.dispose();
  }
  const board=boardFixture();board.me={unranked:true,need:20,have:19};const f=sessionFixture({board}),stop=mount(host,f.ctx);await stop.ready;
  assert.equal(host.querySelector('.v2-rep-pinned').textContent,'Bạn chưa vào bảng · cần 20 ca nghề này');assert.equal(host.querySelector('.v2-rep-pinned [role="img"]'),null);stop();
  for(const app of ['rep','cups']){
    const waiting=deferred(),g=sessionFixture();g.game.v2.whenV2Ready=()=>waiting.promise;
    let off,ready;if(app==='rep'){off=mount(host,g.ctx);ready=off.ready;}else{const cups=createCupsTab(g.ctx);cups.show(host,'cups');off=()=>cups.dispose();}
    off();host.textContent='closed view';waiting.resolve({enabled:true});await ready;await turn();assert.equal(host.textContent,'closed view');assert.equal(g.calls.length,0);host.replaceChildren();
  }
  assert.equal(doc.head.children.length,0);
}));
