await import('../net/register.mjs');
const THREE=await import('three');
const {SITE}=await import('../../js/nq/site.js');
const {makeHumanoid}=await import('../../js/character.js');

export const flush=()=>new Promise(resolve=>setImmediate(resolve));
export const photoView=(id,shootAt)=>({id,hostNetId:1,joinUntil:0,shootAt,participants:[{netId:1,pose:'wave',slot:0}],self:{slot:0,pose:'wave'}});
export function photoHost({online=true,search='?nq2011sync=1'}={}) {
  const events=new Map(),providers=[],downloads=[],revoked=[],requests=[];
  const all=node=>[node,...node.children.flatMap(all)];
  class Element {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attributes={};this.listeners=new Map();this.hidden=false;this.textContent='';}
    append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
    appendChild(node){this.append(node);return node;}
    replaceChildren(...nodes){for(const node of this.children)node.parentNode=null;this.children=[];this.append(...nodes);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
    setAttribute(key,value){this.attributes[key]=String(value);}
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
    removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
    dispatchEvent(event){for(const fn of [...this.listeners.get(event.type)??[]])fn(event);}
    click(){if(this.disabled)return;this.dispatchEvent({type:'click',target:this});this.onclick?.();if(this.download)downloads.push(this.download);}
    contains(node){return all(this).includes(node);}
    focus(){doc.activeElement=this;}
    querySelector(selector){return all(this).find(node=>selector==='button'?node.tagName==='BUTTON':node.dataset.classphotoControl===/="([^"]+)"/.exec(selector)?.[1]);}
    getContext(){return new Proxy({createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)}),measureText:text=>({width:text.length*12})},{get:(target,key)=>target[key]??(()=>{})});}
    toBlob(fn,type){fn(new Blob(['fixture PNG'],{type}));}
  }
  const doc=new Element('document');doc.head=new Element('head');doc.body=new Element('body');doc.activeElement=doc.body;doc.createElement=tag=>new Element(tag);doc.fonts={load:async()=>{}};
  const win={URL:{createObjectURL:()=> 'blob:nqfix1f-'+downloads.length,revokeObjectURL:url=>revoked.push(url)}};
  const hooks={on(type,fn){if(!events.has(type))events.set(type,new Set());events.get(type).add(fn);return()=>events.get(type).delete(fn);},emit(type,...args){for(const fn of [...events.get(type)??[]])fn(...args);},addInteraction(fn){providers.push(fn);return()=>providers.splice(providers.indexOf(fn),1);}};
  let at=0,reply=()=>({ok:true,data:{enabled:true,now:at,session:null,nearby:[]}}),target=null;
  const net={online,conn:online?'live':'offline',social:{myNetId:()=>1},photoStage:()=>true,ra:()=>({positions:()=>[]}),
    async nqClassPhotoApi(method='GET',body){requests.push({method,body});return reply(method,body);}};
  const game={scene:new THREE.Scene(),player:makeHumanoid({hat:null}),net,pState:{pos:{...SITE.photo,y:2}},interior:{active:false},photoMode:null,releaseKeys(){},
    renderer:{domElement:{width:390,height:844},outputColorSpace:THREE.SRGBColorSpace,toneMapping:THREE.NoToneMapping,toneMappingExposure:1,
      getRenderTarget:()=>target,setRenderTarget:value=>target=value,render(){},readRenderTargetPixels(){}}};
  game.scene.add(game.player.group);
  const options={game,hooks,doc,win,site:SITE,anchors:{photo:SITE.photo},tier:1,search,now:()=>at,getPosition:()=>game.pState.pos,net,makeHumanoid,lang:()=> 'vi'};
  return {game,hooks,doc,win,options,all,downloads,revoked,requests,now:()=>at,setNow:value=>at=value,advance:ms=>at+=ms,setReply:fn=>reply=fn,
    frame(){hooks.emit('frame',.1);hooks.emit('rendered');},
    cleanup(){game.player.mesh.geometry.dispose();game.player.mesh.skeleton?.dispose();game.player.blob.geometry.dispose();game.player.blob.material.dispose();}};
}
