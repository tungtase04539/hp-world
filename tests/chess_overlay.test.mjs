import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { newGame, play, notation, GLYPHS } from '../js/shared/xiangqi.js';
import { createChessPrediction, readLabels, saveLabels, LABEL_KEY } from '../js/ui3/chess-state.js';
import { resolvePhoneRoute } from '../js/phone/routes.js';

test('last and Vietnamese move log survive JSON, late reads, NPC replies and legacy games',()=>{
  let game=newGame(180000,100);
  assert.equal(game.last,null);
  game=play(game,54,45,200);
  assert.deepEqual(game.last,{from:54,to:45});assert.equal(game.moveLog[0].text,'Tốt 9 tiến 1');
  game=play(game,19,55,300);
  assert.deepEqual(game.last,{from:19,to:55});assert.equal(game.moveLog[1].text,'Pháo 2 tiến 4');
  assert.deepEqual(JSON.parse(JSON.stringify(game)).last,game.last);
  const legacy={...newGame()};delete legacy.last;delete legacy.moveLog;
  const next=play(legacy,64,1,100);
  assert.equal(next.moveLog[0].capture,'h');assert.equal(next.moveLog[0].text,'Pháo 8 tiến 7');
  assert.equal(next.board[1],'C');assert.equal(next.board[64],null);
});

test('notation handles both viewpoints, horizontal, retreat, diagonal and horse destinations',()=>{
  assert.equal(notation('c','black',25,61),'Pháo 8 tiến 4');
  assert.equal(notation('C','red',64,67),'Pháo 8 bình 5');
  assert.equal(notation('H','red',82,65),'Mã 8 tiến 7');
  assert.equal(notation('E','red',83,63),'Tượng 7 tiến 9');
  assert.equal(notation('r','black',45,27),'Xe 1 thoái 2');
});

test('optimistic move appears immediately, rejects double intent, and rolls back a rejection/transport loss',()=>{
  for(const response of [{ok:false,error:'illegal_move'},{ok:false,error:'network'},null]){
    const state=createChessPrediction(),game=newGame();state.sync(game);
    assert.equal(state.begin(54,45,'black'),null);
    assert.equal(state.begin(54,45,'red').board[45],'P');assert.equal(state.game.board[54],null);
    assert.equal(game.board[54],'P','prediction must never mutate the cached authority');
    assert.equal(state.begin(56,47,'red'),null);
    state.sync(game);assert.equal(state.game.board[45],'P','old poll cannot erase the animation');
    assert.equal(state.settle(response).board[54],'P');assert.equal(state.pending,false);
  }
});

test('acknowledgement accepts the NPC response and newer authority wins over a stale rollback',()=>{
  const state=createChessPrediction(),game=newGame();state.sync(game);state.begin(54,45,'red');
  const human=play(game,54,45),npc=play(human,27,36);state.sync(npc);
  assert.equal(state.game.ply,1);assert.deepEqual(state.settle({ok:true,game:npc}).last,{from:27,to:36});
  state.begin(56,47,'red');state.sync(npc);assert.equal(state.settle({ok:false}).ply,2);
});

test('piece labels persist, unknown storage values normalize, and denied storage stays usable',()=>{
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  assert.equal(readLabels(storage),'han');saveLabels(storage,'viet');assert.equal(values.get(LABEL_KEY),'viet');assert.equal(readLabels(storage),'viet');
  saveLabels(storage,'invalid');assert.equal(readLabels(storage),'han');
  const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
  assert.equal(saveLabels(denied,'viet'),'viet');assert.equal(readLabels(denied),'han');
});

test('the original leisure id redirects into the Activities directory',()=>{
  assert.deepEqual(resolvePhoneRoute('thu-vui',{leisure:'kite'}),{id:'activities',sourceId:'thu-vui',params:{leisure:'kite',activity:'thu-vui'}});
});

test('chess font is the licensed fourteen-character subset and colours remain DS generated',()=>{
  const manifest=JSON.parse(fs.readFileSync(new URL('../docs/brand/ui3-chess-font.json',import.meta.url)));
  assert.deepEqual(manifest.codepoints,[...new Set(Object.values(GLYPHS))].map(c=>c.codePointAt(0)).sort((a,b)=>a-b));
  for(const [file,hash] of [[manifest.file,manifest.sha256],[manifest.license,manifest.licenseSha256]])assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../'+file,import.meta.url))).digest('hex'),hash);
  const css=fs.readFileSync(new URL('../css/ui3/activity-overlay.css',import.meta.url),'utf8'),tokens=fs.readFileSync(new URL('../css/ui3/tokens.css',import.meta.url),'utf8');
  assert.doesNotMatch(css,/#[\da-f]{3,8}\b|rgba?\(|hsla?\(/i);
  for(const [,name] of css.matchAll(/var\(--([\w-]+)/g))assert.ok(['x','y','check-offset'].includes(name)||tokens.includes('--'+name+':'),name);
});

test('both piece colours exceed 4.5:1 over their approved cream text ground in both modes',()=>{
  const ds=JSON.parse(fs.readFileSync(new URL('../design/v3/ds/tokens.json',import.meta.url)));
  const luminance=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const value=(name,mode)=>ds.color.tokens.find(t=>t.name===name).value[mode];
  for(const mode of ['day','night'])for(const colour of ['chess-red','chess-black']){
    const ratio=(luminance(value('chess-piece-core',mode))+.05)/(luminance(value(colour,mode))+.05);
    assert.ok(ratio>=4.5,mode+' '+colour+' '+ratio);
  }
});
