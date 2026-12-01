// Minimal controlled DOM/kit ports copied from the NX66 fixture; no test modules are imported.
// Host bounds and DOM style writes are observable; no renderer is needed here.
export function foodEnvironment(width = 390, height = 844) {
  const counts = { listeners:0, frames:0, timers:0, quality:0, updates:[], styleWrites:0, hostReads:0, layoutReads:0 };
  class Target extends EventTarget {
    addEventListener(t,f,o) { counts.listeners++; super.addEventListener(t,f,o); }
    removeEventListener(t,f,o) { counts.listeners--; super.removeEventListener(t,f,o); }
  }
  class El extends Target {
    constructor(tag, doc) {
      super(); this.nodeType=1;this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.dataset={};this.attributes={};this.className='';this._text='';
      this.style=new Proxy({setProperty(k,v){this[k]=v;}},{set(target,key,value){counts.styleWrites++;target[key]=value;return true;}});
      this.classList={add:(...v)=>{this.className+=' '+v.join(' ');},remove:(v)=>{this.className=this.className.split(' ').filter(s=>s!==v).join(' ');},contains:v=>this.className.split(' ').includes(v)};
    }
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
    getBoundingClientRect() {
      if(this===root)counts.hostReads++;
      const positioned=this.style.left!==undefined;
      const left=positioned?parseFloat(this.style.left):0,top=positioned?parseFloat(this.style.top):0;
      const w=positioned?parseFloat(this.style.width):width,h=positioned?parseFloat(this.style.height):height;
      return { left,top,width:w,height:h,right:left+w,bottom:top+h };
    }
    click() { if(!this.disabled)this.dispatchEvent(new Event('click')); }
    setPointerCapture() {} releasePointerCapture() {} hasPointerCapture(){return true;}
    focus() { this.ownerDocument.activeElement=this; }
  }
  const win=new Target();win.CustomEvent=class extends Event {constructor(type,init){super(type);this.detail=init.detail;}};
  win.matchMedia=()=>({matches:false});
  const doc={defaultView:win,documentElement:{lang:''}};doc.createElement=t=>new El(t,doc);doc.createElementNS=(_ns,t)=>new El(t,doc);doc.head=doc.createElement('head');
  doc.querySelector=s=>doc.head.querySelector(s);
  const root=doc.createElement('main');let time=1000;
  const labels={fair:{vi:'Tạm được',en:'Fair'},ok:{vi:'Ổn',en:'OK'},skilled:{vi:'Khéo',en:'Skilled'},verySkilled:{vi:'Rất khéo',en:'Very skilled'},leave:{vi:'Bỏ ca',en:'Leave shift'}};
  const word=q=>q===null?'—':(q<0.9?labels.fair:q<1.05?labels.ok:q<1.15?labels.skilled:labels.verySkilled).vi;
  const render={
    ShiftTimer(p){counts.timers++;const e=doc.createElement('div');e.className='v2k-shift-timer';e.props=p;return e;},
    QualityMeter(p){counts.quality++;const e=doc.createElement('div');e.className='v2k-quality-meter';const state=doc.createElement('p');state.className='v2k-state';state.textContent=word(p.value);const title=doc.createElement('p');title.className='v2k-title';title.textContent='Kit quality';e.append(title,state);e.props=p;return e;},
    MiniGameFrame(p){counts.frames++;const e=doc.createElement('section');e.className='v2k-mini-game-frame';const header=doc.createElement('div');header.className='v2k-mini-header';header.append(render.ShiftTimer({remainingMs:p.remainingMs}),render.QualityMeter({value:p.quality}));const actions=doc.createElement('div');actions.className='v2k-actions';const leave=doc.createElement('button');leave.dataset.action='abandon';leave.textContent=labels.leave.vi;actions.append(leave);e.append(header,p.bodyElement,actions);return e;}
  };
  const kit={render,ensureCss(){},glyph(){return doc.createElement('svg');},update(e,p){counts.updates.push(p);e.props={...e.props,...p};if(e.classList.contains('v2k-quality-meter'))e.querySelector('.v2k-state').textContent=word(p.value);}};
  const intents=[],bridge=intent=>root.dispatchEvent(new win.CustomEvent('food-action',{detail:intent}));
  const listener=e=>intents.push(e.detail);root.addEventListener('food-action',listener);let cleaned=false;
  return {root,doc,win,counts,kit,clock:{now:()=>time},setTime:t=>{time=t;},setBounds:(w,h)=>{width=w;height=h;},onAction:bridge,intents,cleanup:()=>{if(!cleaned){cleaned=true;root.removeEventListener('food-action',listener);}}};
}
