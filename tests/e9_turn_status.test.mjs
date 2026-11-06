import test from 'node:test';
import assert from 'node:assert/strict';
import {createBoardHUD} from '../js/act3d/board-hud.js';
import {copy} from '../js/act3d/board-copy.js';
function dom(){
 function node(tag){const n={tagName:tag,children:[],style:{setProperty(){}},dataset:{},attributes:{},className:'',hidden:false,append(...a){this.children.push(...a);},replaceChildren(...a){this.children=a;},setAttribute(k,v){this.attributes[k]=String(v);},remove(){},focus(){}};
 Object.defineProperties(n,{lastChild:{get(){return this.children.at(-1);}},firstChild:{get(){return this.children[0];}},textContent:{get(){return this.children.map(c=>c.textContent).join('');},set(s){this.children=[{textContent:String(s)}];}},classList:{get(){return {toggle(c,on){n.className=n.className.split(' ').filter(x=>x!==c).concat(on?[c]:[]).join(' ');},remove(){}};}}});return n;}
 return {createElement:node,createElementNS:(_ns,t)=>node(t),createTextNode:s=>({textContent:s}),body:node('body')};
}
function visibleTurns(n,prefix,hidden=false){hidden ||=n.hidden||n.className?.split(' ').includes('b3-sr');if(hidden)return 0;const elements=(n.children||[]).filter(c=>c.tagName);return (!elements.length&&n.tagName&&n.textContent.startsWith(prefix)?1:0)+elements.reduce((s,c)=>s+visibleTurns(c,prefix,hidden),0);}
for(const lang of ['vi','en'])for(const id of ['chess','xiangqi'])for(const size of [[1280,720],[390,844],[844,390]])test(`E9 one turn ${id}/${lang}/${size.join('x')}`,()=>{
 const prior=globalThis.document;globalThis.document=dom();const hud=createBoardHUD({lang,isTouch:()=>size[0]<500||size[1]<500}),game={id,started:false,nearSide:'light',farSide:'dark',labels:{near:{vi:id==='chess'?'Gỗ sáng':'Đỏ',en:id==='chess'?'Light wood':'Red'},far:{vi:'Ông cụ',en:'Elder'}},options:[],clocks:()=>({near:null,far:null})};
 const prefix=copy('yourTurn',lang);let snapshot;
 function state(name,turn,phase='playing',result=null){snapshot={turn,result};hud.update(game,snapshot,phase);const n=visibleTurns(hud.root,prefix),expected=turn==='near'&&!result&&phase==='playing'?1:0;assert.equal(n,expected,name);}
 function emit(turn){hud.status(copy(turn==='near'?'yourTurn':'theirTurn',lang)+' · '+game.labels.near[lang]);}
 try{
 state('choosing','far','choosing');game.started=true;emit('near');state('after start','near');emit('far');state('elder turn','far');emit('near');state('elder reply','near');hud.status(lang==='vi'?'Thông báo riêng':'Separate notice');state('notice','near');emit('far');state('next turn after notice','far');hud.thinking(true);state('thinking on','far');hud.thinking(false);emit('near');state('thinking off/player','near');
 for(const [w,h]of [[390,844],[844,390],[1280,720]]){void w;void h;state('live resize','near');}
 const result={outcome:'win',reasonText:{vi:'Chiếu bí',en:'Checkmate'},moves:12};hud.status(copy('win',lang));state('result','near','result',result);hud.showResult(result,true);assert.equal(visibleTurns(hud.root,prefix),0);hud.clearResult();game.nearSide='dark';game.farSide='light';game.labels.near={vi:id==='chess'?'Gỗ tối':'Đen',en:id==='chess'?'Dark wood':'Black'};game.started=false;emit('far');state('side swap choosing','far','choosing');game.started=true;state('restart elder first','far');emit('near');state('elder reply after swap','near');
 }finally{hud.dispose();globalThis.document=prior;}
});
