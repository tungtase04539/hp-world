// Minimal DOM for behavioral/text-node tests; no layout or rendering claims.
export function createDom(){
 let doc;
 class Element extends EventTarget{
  constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.dataset={};this.style={setProperty(k,v){this[k]=v;}};this.className='';this._text='';this.width=64;this.height=64;this.hidden=false;
   this.classList={add:(...names)=>this.className=[...new Set(this.className.split(' ').filter(Boolean).concat(names))].join(' '),remove:(...names)=>this.className=this.className.split(' ').filter(n=>!names.includes(n)).join(' '),contains:n=>this.className.split(' ').includes(n)};
  }
  append(...nodes){for(const node of nodes){if(node==null)continue;const n=typeof node==='string'?doc.createTextNode(node):node;n.parentNode=this;this.children.push(n);}}
  appendChild(n){this.append(n);return n;}
  prepend(n){n.parentNode=this;this.children.unshift(n);}
  replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes);}
  set textContent(v){this.replaceChildren();this._text=String(v??'');}get textContent(){return this._text+this.children.map(n=>n.textContent??'').join('');}
  set innerHTML(_v){throw Error('unsafe_innerHTML');}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
  setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
  matches(s){if(s.startsWith('.'))return this.classList.contains(s.slice(1));if(s.startsWith('#'))return this.id===s.slice(1);if(s.startsWith('[')){const k=s.slice(1,-1).split('=')[0];return k.startsWith('data-')?this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]!==undefined:this.attrs[k]!==undefined;}return this.tagName.toLowerCase()===s.toLowerCase();}
  querySelectorAll(s){return this.children.flatMap(n=>[...(n.matches?.(s)?[n]:[]),...(n.querySelectorAll?.(s)??[])]);}querySelector(s){return this.querySelectorAll(s)[0]??null;}
  focus(){doc.activeElement=this;}click(){this.onclick?.({target:this,preventDefault(){},stopPropagation(){}});}
  getContext(){return new Proxy({measureText:s=>({width:String(s).length*8}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get(t,k){return t[k]??(()=>{});}});}
 }
 doc=new EventTarget();doc.createElement=tag=>new Element(tag);doc.createElementNS=(_ns,tag)=>new Element(tag);doc.createTextNode=text=>({textContent:String(text)});doc.head=new Element('head');doc.body=new Element('body');doc.documentElement={lang:'vi'};doc.querySelector=s=>doc.head.querySelector(s)??doc.body.querySelector(s);doc.getElementById=id=>doc.querySelector('#'+id);doc.activeElement=null;
 return doc;
}
