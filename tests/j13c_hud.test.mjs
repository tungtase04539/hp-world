import test from 'node:test';
import assert from 'node:assert/strict';
import {createBoardHUD} from '../js/act3d/board-hud.js';
import {createGame} from '../js/act3d/chess-game.js';
import {fakeHost} from './fixtures/j13b_host.mjs';

function dom(){
  function node(tag){
    const n={tagName:tag,children:[],style:{setProperty(){}},dataset:{},attributes:{},className:'',hidden:false,
      append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},setAttribute(k,v){this.attributes[k]=String(v);},remove(){},focus(){}};
    Object.defineProperties(n,{lastChild:{get(){return this.children.at(-1);}},firstChild:{get(){return this.children[0];}},textContent:{get(){return this.children.map(c=>c.textContent).join('');},set(s){this.children=[{textContent:String(s)}];}},classList:{get(){return {toggle:(c,on)=>{n.className=n.className.split(' ').filter(x=>x!==c).concat(on?[c]:[]).join(' ');},remove(){}};}}});return n;
  }return {createElement:node,createElementNS:(_ns,tag)=>node(tag),createTextNode:text=>({textContent:text}),body:node('body')};
}
const find=(node,cls)=>node.className?.split(' ').includes(cls)?node:(node.children||[]).map(n=>find(n,cls)).find(Boolean);
for(const lang of ['vi','en'])test('J13c chess HUD presents one turn status and a concise near-side label ('+lang+')',async()=>{
  const f=fakeHost({lang}),game=await createGame(f.host,{}),original=globalThis.document;
  globalThis.document=dom();let hud;
  try{
    hud=createBoardHUD({lang,isTouch:()=>false});f.host.status=text=>hud.status(text);
    hud.gameChanged(game);await game.start();hud.update(game,game.snapshot(),'playing');
    const own=find(hud.root,'b3-own'),player=find(own,'b3-player'),status=find(hud.root,'b3-status');
    assert.equal(game.labels.near[lang],lang==='vi'?'Gỗ sáng':'Light wood');
    assert.equal(player.textContent,lang==='vi'?'Lượt bạn · Gỗ sáng':'Your turn · Light wood');
    assert.equal(status.hidden,true,'duplicate adapter status must be hidden');
    hud.status('A distinct actionable notice');assert.equal(status.hidden,false);assert.equal(status.textContent,'A distinct actionable notice');
    hud.status(player.textContent);assert.equal(status.hidden,true);
    hud.thinking(true);assert.equal(status.hidden,false);hud.thinking(false);assert.equal(status.hidden,true);
  }finally{game.dispose();hud?.dispose();globalThis.document=original;}
});
