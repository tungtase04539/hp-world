import {test} from 'node:test';
import assert from 'node:assert/strict';
import {available,apiVersion,createGame} from '../js/act3d/chess-game.js';
import {fakeHost,until} from './fixtures/j13b_host.mjs';
import {parseSquare as sq} from '../js/shared/chess_rules.js';
const gameFor=async(o={})=>{const f=fakeHost(o),g=await createGame(f.host,{tableId:'chess-opera',seat:0,online:false});return {...f,g};};
const quiet=async g=>until(()=>g.snapshot().result||g.canSelect(g.snapshot().pieces.find(p=>p.side===g.nearSide)?.cell));
test('API v1 shape, fixed coordinates for both orientations, stable starting ids and labels',async()=>{
  assert.equal(available,true);assert.equal(apiVersion,1);
  for(const side of ['light','dark']){
    const f=await gameFor(),g=f.g;g.setOption('side',side);await g.start();
    assert.equal(g.apiVersion,1);assert.equal(g.grid.apiVersion,1);assert.equal(g.pieceSet.apiVersion,1);assert.equal(g.id,'chess');
    assert.equal(g.grid.kind,'squares');assert.equal(g.grid.surface,'fold');assert.equal(g.grid.pitchM,.075);
    for(let c=0;c<64;c++){assert.deepEqual(g.grid.toFR(c),[c%8,Math.floor(c/8)]);assert.equal(g.grid.fromFR(...g.grid.toFR(c)),c);}
    assert.equal(g.nearSide,side);assert.equal(g.farSide,side==='light'?'dark':'light');assert.equal(g.labels.near.vi,side==='light'?'Gỗ sáng':'Gỗ tối');assert.match(g.labels.far.vi,/Ông cụ/);
    assert.equal(g.snapshot().pieces.length,32);assert.equal(g.snapshot().pieces.find(p=>p.cell===0).id,'wRa');assert.equal(g.snapshot().pieces.find(p=>p.cell===63).id,'bRh');
    if(side==='dark'){assert.equal(g.snapshot().turn,'far');await quiet(g);assert.equal(f.events('animateMove').length,1);assert.match(f.events('animateMove')[0].args[0].pieceId,/^w/);}
    assert.equal(g.clocks().near,null);g.dispose();
  }
});
test('tap targets, one reply, thinking surrounds the reply and lasts at least 450ms',async()=>{
  const f=await gameFor(),g=f.g;await g.start();assert.ok(g.canSelect(sq('e2')));assert.equal(g.canSelect(sq('e7')),false);
  assert.deepEqual(g.targets(sq('e2')).map(x=>x.to),[sq('e3'),sq('e4')]);assert.equal(g.targets(sq('e2'))[0].captureCell,null);
  assert.deepEqual(await g.move(sq('e2'),sq('e4')),{ok:true});assert.equal(g.canSelect(sq('d2')),false);await quiet(g);
  const t=f.events('thinking'),a=f.events('animateMove');assert.equal(a.length,2);assert.equal(t[0].args[0],true);assert.equal(t.at(-1).args[0],false);
  assert.ok(t.at(-1).at-t[0].at>=449);assert.ok(a[1].at>=t[0].at);assert.ok(a[1].at<=t.at(-1).at);assert.match(f.events('announce')[0].args[0],/Tốt e4/);
  assert.equal(f.store.get('chess').moves.length,2);g.dispose();
});
test('EP target and effect capture the pawn on its actual square',async()=>{
  const f=await gameFor(),g=f.g;await g.qaLoad({fen:'7k/8/8/3pP3/8/8/8/K7 w - d6 0 1'});
  const target=g.targets(sq('e5')).find(t=>t.to===sq('d6'));assert.equal(target.capture,true);assert.equal(target.captureCell,sq('d5'));
  await g.move(sq('e5'),sq('d6'));const a=f.events('animateMove')[0].args[0];assert.deepEqual(a.capture,{pieceId:'bPd',cell:sq('d5')});assert.equal(g.snapshot().pieces.some(p=>p.id==='bPd'),false);g.dispose();
});
test('promotion selection, cancellation, typed underpromotion and absent-picker Queen fallback',async()=>{
  for(const choice of ['q','r','b','n',null,'fallback','typed']){
    const f=await gameFor({choice:choice==='typed'?'q':choice}),g=f.g;if(choice==='fallback')delete f.host.pickPromotion;
    await g.qaLoad({fen:'7k/P7/8/8/8/8/8/7K w - - 0 1'});const before=g.snapshot();
    if(choice==='typed')assert.deepEqual(g.parseTyped('a8=N'),{apiVersion:1,from:sq('a7'),to:sq('a8'),promo:'n'});
    const r=await g.move(sq('a7'),sq('a8'));
    if(choice===null){assert.deepEqual(r,{ok:false,error:'cancelled'});assert.deepEqual(g.snapshot(),before);assert.equal(f.events('animateMove').length,0);}
    else{assert.equal(r.ok,true);const promoted=g.snapshot().pieces.find(p=>p.id==='wPa');assert.equal(promoted.kind,choice==='fallback'?'q':choice==='typed'?'n':choice);assert.equal(f.events('animateMove')[0].args[0].promote,promoted.kind);if(choice==='fallback')assert.ok(f.events('status').some(c=>c.args[0].includes('tự phong Hậu')));}
    if(choice!=='fallback'&&choice!=='typed')assert.deepEqual(f.events('pickPromotion')[0].args[1].map(x=>x.kind),['q','r','b','n']);g.dispose();
  }
});
test('castling sends the delayed rook and knight checks send the long-axis elbow',async()=>{
  const f=await gameFor(),g=f.g;await g.qaLoad({fen:'4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'});await g.move(sq('e1'),sq('g1'));
  assert.deepEqual(f.events('animateMove')[0].args[0].also,[{pieceId:'wRh',from:7,to:5,delayMs:120}]);
  await g.qaLoad({fen:'6k1/8/8/7N/8/8/8/KR6 w - - 0 1'});await g.move(sq('h5'),sq('f6'));
  assert.deepEqual(f.events('animateMove').at(-1).args[0].check.path,[sq('f6'),sq('f8'),sq('g8')]);g.dispose();
});
test('terminal rules report player-relative outcomes, labels, mating word and record keys',async()=>{
  for(const [fen,reason,outcome] of [
    ['7k/6Q1/6K1/8/8/8/8/8 b - - 0 1','checkmate','win'],
    ['rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3','checkmate','lose'],
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1','stalemate','draw'],
    ['7k/8/8/8/8/8/8/K7 w - - 0 1','insufficient','draw']
  ]){
    const f=await gameFor(),g=f.g;assert.equal(await g.qaLoad({fen}),true);const r=g.snapshot().result;assert.equal(r.apiVersion,1);assert.equal(r.reason,reason);assert.equal(r.outcome,outcome);assert.ok(r.reasonText.vi&&r.reasonText.en);
    assert.equal(r.matingWord?.vi??null,reason==='checkmate'?'Chiếu hết!':null);assert.ok(Number.isInteger(r.kingCell.near)&&Number.isInteger(r.kingCell.far));
    assert.match(f.events('record')[0].args[0].key,new RegExp('^chess\\|[0-9.]+\\|0\\|'+reason+'$'));assert.equal(f.store.get('chess'),null);assert.equal(await g.resume(),false);g.dispose();
  }
});
test('automatic fifty rule and threefold from forced replies flow through host.result',async()=>{
  const f=await gameFor(),g=f.g;await g.qaLoad({fen:'6k1/8/8/8/8/8/P7/R5K1 w - - 99 1'});await g.move(0,1);assert.equal(g.snapshot().result.reason,'fifty');
  await g.qaLoad({fen:'5Nk1/8/5K1B/8/8/8/8/7R w - - 0 1'});
  for(let i=0;i<4;i++){assert.equal((await g.move(i%2?6:7,i%2?7:6)).ok,true);await quiet(g);}
  assert.equal(g.snapshot().result.reason,'threefold');assert.equal(g.snapshot().result.moves,4);assert.match(f.events('record').at(-1).args[0].key,/\|8\|threefold$/);g.dispose();
});
test('timed clocks flag on tick outside frame work, including insufficient opponent material',async()=>{
  for(const [fen,reason] of [[null,'timeout'],['7k/8/8/8/8/8/8/KR6 w - - 0 1','timeout_insufficient']]){
    const f=await gameFor({manual:true}),g=f.g;g.setOption('clock',300000);if(fen)await g.qaLoad({fen});else await g.start();
    assert.equal(g.clocks().running,'near');g.tick(f.advance(100));assert.equal(g.clocks().near,299900);g.tick(f.advance(300000));await until(()=>!!g.snapshot().result);
    assert.equal(g.snapshot().result.reason,reason);assert.equal(g.snapshot().result.outcome,reason==='timeout'?'lose':'draw');assert.equal(g.clocks().near,0);assert.equal(g.clocks().running,null);assert.doesNotThrow(()=>g.tick(NaN));g.dispose();
  }
});
test('save/resume validates every move, clocks and original piece ids; future options do not corrupt an active save',async()=>{
  const f=await gameFor(),g=f.g;g.setOption('clock',600000);await g.start();await g.move(12,28);await quiet(g);const before=g.snapshot();
  g.setOption('clock',0);g.dispose();const saved=f.store.get('chess');assert.equal(saved.v,1);assert.equal(saved.options.clock,600000);assert.ok(JSON.stringify(saved).length<=16384);
  const h=await gameFor({store:f.store});assert.equal(await h.g.resume(),true);assert.deepEqual(h.g.snapshot(),before);h.g.dispose();
  for(const mutate of [s=>s.moves.push('a1a8'),s=>s.startFen='bad',s=>s.v=99,s=>s.clocks.near=-1,s=>s.moves=Array(601).fill('e2e4')]){const copy=structuredClone(saved);mutate(copy);const j=await gameFor({store:new Map([['chess',copy]])});assert.equal(await j.g.resume(),false);assert.equal(j.store.get('chess'),null);j.g.dispose();}
});
test('offer draw accepts a losing elder, politely declines equality early and rate limits repeated offers',async()=>{
  const f=await gameFor(),g=f.g;await g.start();assert.deepEqual(await g.offerDraw(),{accepted:false});assert.ok(f.events('status').some(e=>e.args[0]==='Ông cụ: Chưa đâu, đánh tiếp đã.'));const n=f.events('thinking').length;
  assert.deepEqual(await g.offerDraw(),{accepted:false});assert.equal(f.events('thinking').length,n);
  await g.qaLoad({fen:'7k/8/8/8/8/8/8/KQ6 w - - 0 1'});assert.deepEqual(await g.offerDraw(),{accepted:true});assert.equal(g.snapshot().result.reason,'agreed');assert.equal(f.events('sound.play').at(-1).args[0],'draw');g.dispose();
});
test('resign/dispose cancel in-flight work, including a promotion picker; missing host helpers and broken storage are safe',async()=>{
  const f=await gameFor(),g=f.g;let choose;
  f.host.pickPromotion=()=>new Promise(r=>choose=r);await g.qaLoad({fen:'7k/P7/8/8/8/8/8/7K w - - 0 1'});
  const moving=g.move(sq('a7'),sq('a8'));await g.resign();choose('q');assert.equal((await moving).ok,false);assert.equal(g.snapshot().result.reason,'resign');assert.equal(g.snapshot().pieces.find(p=>p.id==='wPa').kind,'p');assert.equal(f.events('record').length,1);g.dispose();
  const minimal={tier:0,now:()=>performance.now(),store:{get(){throw new Error('private');},set(){throw new Error('quota');}}};const m=await createGame(minimal,{});assert.equal(await m.resume(),false);await m.start();assert.equal((await m.move(12,28)).ok,true);m.dispose();m.dispose();m.tick(1000);
  const d=await gameFor();await d.g.start();await d.g.move(12,28);const count=d.events('animateMove').length;d.g.dispose();await new Promise(r=>setTimeout(r,500));assert.equal(d.events('animateMove').length,count);
});

test('the elder pays the time spent considering a draw, then the player clock resumes',async()=>{
  const f=await gameFor({manual:true}),g=f.g;g.setOption('clock',300000);await g.start();g.tick(f.advance(100));
  const offer=g.offerDraw();assert.equal(g.clocks().running,'far');g.tick(f.advance(500));
  assert.deepEqual(await offer,{accepted:false});assert.equal(g.clocks().near,299900);assert.equal(g.clocks().far,299500);assert.equal(g.clocks().running,'near');g.dispose();
});

test('draw-offer cooldown survives leaving and resuming the same v1 game',async()=>{
  const f=await gameFor();await f.g.start();assert.deepEqual(await f.g.offerDraw(),{accepted:false});f.g.dispose();
  assert.equal(f.store.get('chess').lastOfferPly,0);const resumed=await gameFor({store:f.store});assert.equal(await resumed.g.resume(),true);
  assert.deepEqual(await resumed.g.offerDraw(),{accepted:false});assert.equal(resumed.events('thinking').length,0);resumed.g.dispose();
  const afterTen=structuredClone(f.store.get('chess'));afterTen.moves=['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','d2d3','f8c5','b1c3','d7d6'];const allowed=await gameFor({store:new Map([['chess',afterTen]])});assert.equal(await allowed.g.resume(),true);await allowed.g.offerDraw();assert.equal(allowed.events('thinking').length,2);allowed.g.dispose();
  delete afterTen.lastOfferPly;const old=await gameFor({store:new Map([['chess',afterTen]])});assert.equal(await old.g.resume(),true);old.g.dispose();
});
test('a clock flag already detected takes precedence over a same-frame resign',async()=>{
  for(const side of ['light','dark']){const f=await gameFor({manual:true}),g=f.g;g.setOption('clock',300000);g.setOption('side',side);await g.start();g.tick(f.advance(300001));await g.resign();assert.equal(g.snapshot().result.reason,'timeout');assert.equal(g.snapshot().result.outcome,side==='light'?'lose':'win');g.dispose();}
});

test('FENs with several Queens on the same rank get distinct, persistent host ids',async()=>{
  const f=await gameFor(),g=f.g;await g.qaLoad({fen:'2k5/8/8/8/1Q5Q/8/8/K6Q w - - 0 1'});
  const before=g.snapshot().pieces;assert.equal(new Set(before.map(p=>p.id)).size,before.length);const queen=before.find(p=>p.cell===sq('h4'));
  assert.equal((await g.move(sq('h4'),sq('e1'))).ok,true);assert.equal(f.events('animateMove')[0].args[0].pieceId,queen.id);assert.equal(g.snapshot().pieces.find(p=>p.id===queen.id).cell,sq('e1'));g.dispose();
});
test('review: snapshot keeps identity between changes; start position shows before Start without input, clock or save',async()=>{
  const f=await gameFor(),g=f.g;assert.equal(await g.resume(),false);
  assert.equal(f.events('setPieces').length,1);assert.equal(f.events('setPieces')[0].args[0].length,32);
  assert.equal(g.canSelect(sq('e2')),false);assert.deepEqual(g.targets(sq('e2')),[]);assert.equal((await g.move(sq('e2'),sq('e4'))).ok,false);
  const s0=g.snapshot();assert.equal(g.snapshot(),s0);assert.equal(g.labels,g.labels);assert.equal(s0.pieces.length,32);
  await g.start();const s1=g.snapshot();assert.notEqual(s1,s0);assert.equal(g.snapshot(),s1);
  assert.deepEqual(await g.move(sq('e2'),sq('e4')),{ok:true});assert.notEqual(g.snapshot(),s1);await quiet(g);
  const s2=g.snapshot();g.tick(performance.now());g.clocks();assert.equal(g.snapshot(),s2);assert.equal(s2.moveNo,2);
  g.dispose();assert.equal(f.store.get('chess').moves.length,2);
  const h=await gameFor();assert.equal(await h.g.resume(),false);h.g.dispose();assert.equal(h.store.has('chess'),false);
});
test('review: errors use the host vocabulary; a failed elder search falls back to a legal reply instead of hanging',async()=>{
  const f=await gameFor(),g=f.g;await g.start();
  assert.deepEqual(await g.move(sq('e2'),sq('e5')),{ok:false,error:'illegal_move'});assert.deepEqual(f.events('error').map(e=>e.args[0]),['illegal_move']);
  assert.deepEqual(await g.move(sq('e7'),sq('e5')),{ok:false,error:'illegal_move'});
  let boom=false;const tier=f.host.tier;Object.defineProperty(f.host,'tier',{get(){if(boom)throw new Error('search setup failed');return tier;}});
  boom=true;assert.deepEqual(await g.move(sq('e2'),sq('e4')),{ok:true});await quiet(g);
  assert.equal(f.events('animateMove').length,2);assert.equal(f.events('thinking').at(-1).args[0],false);assert.match(f.events('status').at(-1).args[0],/^Lượt bạn/);
  assert.deepEqual(f.events('error').map(e=>e.args[0]),['illegal_move']);assert.equal(g.snapshot().turn,'near');assert.equal(g.snapshot().moveNo,2);g.dispose();
});
