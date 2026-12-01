import assert from 'node:assert/strict';
import {CLOTHES, VEHICLES} from '../../../../js/shared/economy.js';

export class Element {
  constructor(tag) {
    this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;
    this.dataset={};this.style={};this.attributes={};this.events=new Map();
    this.className='';this.ownText='';this.disabled=false;this.hidden=false;
    this.classList={
      add:(...names)=>{this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),...names])].join(' ');},
      toggle:(name,force)=>{const names=new Set(this.className.split(/\s+/).filter(Boolean));const on=force??!names.has(name);if(on)names.add(name);else names.delete(name);this.className=[...names].join(' ');return on;},
      contains:name=>this.className.split(/\s+/).includes(name),
    };
  }
  get textContent(){return this.ownText+this.children.map(n=>n.textContent).join('');}
  set textContent(value){this.replaceChildren();this.ownText=String(value);}
  append(...nodes){for(const node of nodes){node.remove();node.parentNode=this;this.children.push(node);}}
  prepend(...nodes){for(const node of nodes.reverse()){node.remove();node.parentNode=this;this.children.unshift(node);}}
  insertBefore(node,before){if(!before){this.append(node);return;}node.remove();const i=this.children.indexOf(before);assert.notEqual(i,-1);node.parentNode=this;this.children.splice(i,0,node);}
  replaceChildren(...nodes){for(const child of this.children)child.parentNode=null;this.children=[];this.ownText='';this.append(...nodes);}
  remove(){if(this.parentNode){const peers=this.parentNode.children;peers.splice(peers.indexOf(this),1);this.parentNode=null;}}
  setAttribute(key,value){this.attributes[key]=String(value);}
  getAttribute(key){return this.attributes[key]??null;}
  removeAttribute(key){delete this.attributes[key];}
  addEventListener(type,fn){const handlers=this.events.get(type)??[];handlers.push(fn);this.events.set(type,handlers);}
  querySelectorAll(selector){
    const matches=node=>selector==='button[data-page]'?node.tagName==='BUTTON'&&!!node.dataset.page
      :selector.startsWith('.')?node.classList.contains(selector.slice(1))
      :selector==='[role=status]'?node.getAttribute('role')==='status':node.tagName===selector.toUpperCase();
    return this.children.flatMap(node=>[...(matches(node)?[node]:[]),...node.querySelectorAll(selector)]);
  }
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
  // Expose the real listener promise so even the unfixed wallet's rejection is observed.
  invoke(){const fn=this.events.get('click')?.[0]??this.onclick;assert.equal(typeof fn,'function','real click handler exists');return fn({stopPropagation(){}});}
  click(){if(!this.disabled)return this.invoke();}
}

export function installDOM(t) {
  const previous=new Map(['document','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const storage=new Map(),writes=[],removes=[],reads=[];
  const document={head:new Element('head'),body:new Element('body'),createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),querySelector:selector=>selector==='link[data-pc-economy]'?document.head.children.find(n=>n.dataset.pcEconomy):null};
  globalThis.document=document;
  globalThis.sessionStorage={getItem:key=>{reads.push(key);return storage.get(key)??null;},setItem:(key,value)=>{writes.push({key,value});storage.set(key,value);},removeItem:key=>{removes.push(key);storage.delete(key);}};
  t.after(()=>{for(const [key,descriptor] of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}});
  return {document,storage,writes,removes,reads};
}

export const flush=()=>new Promise(resolve=>setImmediate(resolve));
export function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
export const walletState=(overrides={})=>({balance:9999999,items:[],equipped:0,vehicles:[],titles:[],wheels:[],history:[],free:false,...overrides});
export const accepted=(overrides={})=>({ok:true,data:walletState(overrides)});
export const pendingKey=account=>'hp3d.economy.pending.'+account;
export const buttons=root=>root.querySelectorAll('button');
export const button=(root,label)=>buttons(root).find(b=>b.textContent===label);
export function requiredButton(root,label){const result=button(root,label);assert.ok(result,`control exists: ${label}`);return result;}
export const buy=(root,item=CLOTHES[0])=>buttons(root).find(b=>b.dataset.coach==='wallet.action.buy.'+item.id);
export const notice=root=>root.querySelector('[role=status]').textContent;
export {CLOTHES,VEHICLES};

export function createPort(account='wallet-A') {
  const calls=[],reads=[],posts=[],readQueue=[],postQueue=[];
  let identity=account;
  const net={economyAccountId:()=>identity,economy(method,body,accountId){
    const call={method:method??'GET',body:body&&structuredClone(body),accountId};calls.push(call);
    const queue=method==='POST'?postQueue:readQueue;(method==='POST'?posts:reads).push(call);
    const next=queue.shift();return typeof next==='function'?next(call):next??Promise.resolve(accepted());
  }};
  return {net,calls,reads,posts,readQueue,postQueue,setAccount:value=>{identity=value;}};
}
