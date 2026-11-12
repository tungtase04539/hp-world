// Minimal DOM/kit/clock ports copied from g4b_hud.test.mjs; no test imports.
import * as THREE from 'three';

// EventTarget dispatch is real; only element layout/creation and G14 painting are doubled.
export function foodEnvironment(width = 390, height = 844) {
  const counts = { listeners:0, frames:0, timers:0, quality:0, updates:[] };
  class Target extends EventTarget {
    addEventListener(t,f,o) { counts.listeners++; super.addEventListener(t,f,o); }
    removeEventListener(t,f,o) { counts.listeners--; super.removeEventListener(t,f,o); }
  }
  class El extends Target {
    constructor(tag, doc) { super(); this.nodeType=1;this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.attributes={};this.className='';this._text='';this.style={setProperty(k,v){this[k]=v;}};
      this.classList={add:(...v)=>{this.className+=' '+v.join(' ');},remove:(v)=>{this.className=this.className.split(' ').filter(s=>s!==v).join(' ');},contains:v=>this.className.split(' ').includes(v)}; }
    append(...nodes) { for(const n of nodes){n.remove();n.parentNode=this;this.children.push(n);} }
    replaceChildren(...nodes) { for(const n of this.children)n.parentNode=null;this.children=[];this._text='';this.append(...nodes); }
    remove() { if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null; }
    set textContent(v) { this.replaceChildren();this._text=String(v??''); }
    get textContent() { return this._text+this.children.map(n=>n.textContent).join(''); }
    setAttribute(k,v) { this.attributes[k]=String(v); }
    getAttribute(k) { return this.attributes[k]??null; }
    removeAttribute(k) { delete this.attributes[k]; }
    matches(s) { const m=s.match(/^\[data-([\w-]+)(?:="([^"]+)")?\]$/),key=m?.[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());return s[0]==='.'?this.classList.contains(s.slice(1)):m?this.dataset[key]!==undefined&&(m[2]===undefined||this.dataset[key]===m[2]):s===this.tagName.toLowerCase(); }
    querySelectorAll(s) { return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)]); }
    querySelector(s) { return this.querySelectorAll(s)[0]??null; }
    closest(s) { return this.matches(s)?this:this.parentNode?.closest(s); }
    contains(n) { return n===this||this.children.some(c=>c.contains(n)); }
    getBoundingClientRect() { return { left:0,top:0,width,height,right:width,bottom:height }; }
    click() { if(!this.disabled)this.dispatchEvent(new Event('click')); }
    setPointerCapture() {} releasePointerCapture() {} hasPointerCapture(){return true;}
    focus() { this.ownerDocument.activeElement=this; }
  }
  const win=new Target();win.CustomEvent=class extends Event {constructor(type,init){super(type);this.detail=init.detail;}};
  win.matchMedia=()=>({matches:false});
  const doc={defaultView:win};doc.createElement=t=>new El(t,doc);doc.createElementNS=(_ns,t)=>new El(t,doc);doc.head=doc.createElement('head');
  const root=doc.createElement('main');let time=1000;
  const copy={fair:{vi:'Tạm được',en:'Fair'},okay:{vi:'Ổn',en:'Okay'},skillful:{vi:'Khéo',en:'Skillful'},verySkillful:{vi:'Rất khéo',en:'Very skillful'}};
  const word=q=>q===null?'—':(q<0.9?copy.fair:q<1.05?copy.okay:q<1.15?copy.skillful:copy.verySkillful).vi;
  const render={
    ShiftTimer(p){counts.timers++;const e=doc.createElement('div');e.className='v2k-shift-timer';e.props=p;return e;},
    QualityMeter(p){counts.quality++;const e=doc.createElement('div');e.className='v2k-quality-meter';const state=doc.createElement('p');state.className='v2k-state';state.textContent=word(p.value);e.append(state);e.props=p;return e;},
    MiniGameFrame(p){counts.frames++;const e=doc.createElement('section');e.className='v2k-mini-game-frame';const header=doc.createElement('div');header.className='v2k-mini-header';header.append(render.ShiftTimer({remainingMs:p.remainingMs}),render.QualityMeter({value:p.quality}));const actions=doc.createElement('div');actions.className='v2k-actions';const leave=doc.createElement('button');leave.dataset.action='abandon';leave.textContent=({vi:'Bỏ ca',en:'Leave shift'}).vi;actions.append(leave);e.append(header,p.bodyElement,actions);return e;}
  };
  const kit={render,ensureCss(){},glyph(){return doc.createElement('svg');},update(e,p){counts.updates.push(p);e.props={...e.props,...p};if(e.classList.contains('v2k-quality-meter'))e.querySelector('.v2k-state').textContent=word(p.value);}};
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,width/height,0.01,200);camera.position.set(5,6,7);camera.lookAt(1,2,3);camera.updateMatrixWorld();
  const renderer={info:{render:{calls:0,triangles:0}},domElement:{width,height,clientWidth:width,clientHeight:height}};
  const intents=[],bridge=intent=>root.dispatchEvent(new win.CustomEvent('food-action',{detail:intent}));
  const listener=e=>intents.push(e.detail);root.addEventListener('food-action',listener);
  return {root,doc,win,counts,scene,camera,renderer,kit,clock:{now:()=>time},setTime:t=>{time=t;},onAction:bridge,intents,cleanup:()=>root.removeEventListener('food-action',listener)};
}
