// DOM behavior only. The static Chromium gallery supplies layout evidence.
export function createTestDocument() {
  let doc;
  const observers=new Set();
  const changed=target=>{for(const o of observers){if(o.target!==target&&(!o.subtree||!o.target.contains(target)))continue;if(o.pending)continue;o.pending=true;queueMicrotask(()=>{o.pending=false;if(observers.has(o))o.callback([{type:'childList',target}],o);});}};
  class Element extends EventTarget {
    constructor(tag) {
      super(); this.tagName = tag.toUpperCase(); this.nodeType = 1; this.ownerDocument = doc;
      this.children = []; this.dataset = {}; this.attrs = {}; this.style = {setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};
      this.className = ''; this._text = ''; this.scrollTop = 0; this.clientWidth = 358; this.clientHeight = 480;
      this.classList = {add:(...a)=>{this.className=[...new Set(this.className.split(' ').filter(Boolean).concat(a))].join(' ');},remove:(...a)=>{this.className=this.className.split(' ').filter(x=>!a.includes(x)).join(' ');},contains:a=>this.className.split(' ').includes(a)};
    }
    append(...nodes) { for (let n of nodes) { if(n==null)continue;if(typeof n==='string')n=doc.createTextNode(n);n.remove?.();n.parentNode=this;this.children.push(n); } changed(this); }
    appendChild(n){this.append(n);return n;}
    prepend(n){n.remove?.();n.parentNode=this;this.children.unshift(n);}
    replaceChildren(...nodes){for(const n of this.children)n.parentNode=null;this.children=[];this._text='';this.append(...nodes);}
    remove(){const parent=this.parentNode;if(parent)parent.children=parent.children.filter(x=>x!==this);this.parentNode=null;if(parent)changed(parent);}
    set textContent(v){this.replaceChildren();this._text=String(v??'');}
    get textContent(){return this._text+this.children.map(x=>x.textContent??'').join('');}
    get parentElement(){return this.parentNode;}
    get isConnected(){return this===doc.head||this===doc.body||!!this.parentNode?.isConnected;}
    contains(n){return n===this||this.children.some(x=>x.contains?.(n));}
    setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=String(v);}
    getAttribute(k){return k==='class'?this.className:this.attrs[k]??null;}
    removeAttribute(k){delete this.attrs[k];}
    matches(selector){
      return selector.split(',').some(selector=>{
        const s=selector.trim();if(s==='*')return true;
        if(s.includes(' ')){const parts=s.split(/\s+/),last=parts.pop();return this.matches(last)&&!!this.parentNode?.closest(parts.join(' '));}
        const simple=s.replace(/\[[^\]]*\]/g,'');
        const tag=/^[\w-]+/.exec(simple)?.[0];if(tag&&this.tagName.toLowerCase()!==tag)return false;
        for(const [,name]of simple.matchAll(/\.([\w-]+)/g))if(!this.classList.contains(name))return false;
        if(s.startsWith('#')&&this.id!==s.slice(1))return false;
        for(const [,key,want]of s.matchAll(/\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]/g)){
          const value=key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:this.getAttribute(key);
          if(value==null||want!==undefined&&String(value)!==want)return false;
        }return true;
      });
    }
    querySelectorAll(s){return this.children.flatMap(x=>[...(x.matches?.(s)?[x]:[]),...(x.querySelectorAll?.(s)??[])]);}
    querySelector(s){return this.querySelectorAll(s)[0]??null;}
    closest(s){return this.matches(s)?this:this.parentNode?.closest(s);}
    focus(){doc.activeElement=this;}
    click(){if(this.disabled)return;const e=new Event('click',{bubbles:true});this.dispatchEvent(e);this.onclick?.({target:this,preventDefault(){},stopPropagation(){}});}
    get options(){return this.children.filter(x=>x.tagName==='OPTION');}
    getBoundingClientRect(){return {x:0,y:0,top:0,bottom:this.clientHeight,width:this.clientWidth,height:this.clientHeight};}
    scrollTo(o){this.scrollTop=o.top??this.scrollTop;this.scrollLeft=o.left??0;}
    decode(){return Promise.resolve();} showModal(){this.open=true;} close(){this.open=false;}
  }
  doc=new EventTarget();doc.createElement=tag=>new Element(tag);doc.createElementNS=(_ns,tag)=>new Element(tag);
  doc.createTextNode=text=>({nodeType:3,textContent:String(text)});doc.documentElement={dataset:{motion:'reduced'},lang:'vi'};
  doc.head=doc.createElement('head');doc.body=doc.createElement('body');doc.querySelector=s=>doc.head.querySelector(s)??doc.body.querySelector(s);doc.querySelectorAll=s=>[...doc.head.querySelectorAll(s),...doc.body.querySelectorAll(s)];doc.getElementById=id=>doc.querySelector('#'+id);
  doc.importNode=n=>n;doc.defaultView=new EventTarget();doc.defaultView.innerWidth=390;doc.defaultView.innerHeight=844;doc.defaultView.matchMedia=()=>({matches:true});
  doc.defaultView.MutationObserver=class {constructor(callback){this.callback=callback;}observe(target,{subtree=false}={}){this.target=target;this.subtree=subtree;observers.add(this);}disconnect(){observers.delete(this);}};
  return doc;
}
export const turn=()=>new Promise(resolve=>setImmediate(resolve));
export const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
export async function withTestDOM(fn){
  const names=['document','window','localStorage','sessionStorage'],old=names.map(n=>globalThis[n]),doc=createTestDocument(),data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
  Object.assign(globalThis,{document:doc,window:doc.defaultView,localStorage:storage,sessionStorage:storage});
  const host=doc.createElement('main');doc.body.append(host);
  try{return await fn({doc,host,storage});}finally{for(let i=0;i<names.length;i++)if(old[i]===undefined)delete globalThis[names[i]];else globalThis[names[i]]=old[i];}
}
