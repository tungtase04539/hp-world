await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';

const {Scene}=await import('three');
const {SITE}=await import('../../js/nq/site.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');

class Target {
  listeners=new Map();
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
  removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
  count(){return [...this.listeners.values()].reduce((n,rows)=>n+rows.size,0);}
}

function idleHost(){
  const created=[],events=new Map(),providers=new Set();
  class Element extends Target {
    constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};created.push(this);}
    append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
    setAttribute(){}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(node=>node!==this);this.parentNode=null;}
  }
  const doc=new Target();doc.head=new Element('head');doc.body=new Element('body');doc.createElement=tag=>new Element(tag);
  const hooks={
    on(type,fn){if(!events.has(type))events.set(type,new Set());events.get(type).add(fn);return()=>events.get(type).delete(fn);},
    addInteraction(fn){providers.add(fn);return()=>providers.delete(fn);}
  };
  const game={scene:new Scene(),pState:{pos:{...SITE.photo}},photoMode:null};
  return {doc,created,providers,events,options:{game,hooks,doc,win:{},site:SITE,anchors:{photo:SITE.photo},
    makeHumanoid:()=>assert.fail('an unopened photo must not allocate NPCs')}};
}

test('CIFIX129 unopened class photo releases every dock, document and hook listener on dispose',()=>{
  const h=idleHost();
  for(let i=0;i<3;i++){
    const ui=createClassPhoto(h.options);
    try{
      const dock=h.doc.body.children.find(node=>node.dataset.nqClassphoto==='countdown-dock');
      const cancel=dock.children.find(node=>node.tagName==='BUTTON');
      assert.equal(cancel.count(),1);
      assert.equal(h.providers.size,1);
      ui.dispose();ui.dispose();
      assert.equal(h.doc.body.children.length,0);
      assert.equal(h.doc.head.children.length,0);
      assert.equal(h.doc.count(),0);
      assert.equal(h.providers.size,0);
      assert.equal([...h.events.values()].reduce((n,rows)=>n+rows.size,0),0);
      assert.equal(h.created.reduce((n,node)=>n+node.count(),0),0,'detached controls must release their listeners');
    }finally{ui.dispose();}
  }
});

test('CIFIX129 live default uses shared photos and explicit sync off uses the same five-second SOLO countdown',async()=>{
  for(const search of ['', '?nq2011sync=1', '?nq2011sync=0']){
    const calls=[],remote={id:'shared-photo',hostNetId:1,joinUntil:0,shootAt:5000,
      participants:[{netId:1,pose:'wave',slot:0}],self:{pose:'wave',slot:0}};
    const net={online:true,conn:'live',social:{myNetId:()=>1},async nqClassPhotoApi(method,body){
      calls.push({method,body});return {ok:true,data:{enabled:true,now:0,session:remote,nearby:[]}};
    }};
    const session=createClassPhotoSession({net,search,now:()=>0,getPosition:()=>SITE.photo,site:SITE});
    try{
      assert.equal(await session.act('start'),true);
      const snap=session.snapshot(),solo=search==='?nq2011sync=0';
      assert.equal(snap.solo,solo);
      assert.equal(snap.session.id,solo?'solo':'shared-photo');
      assert.equal(snap.state,'countdown');assert.equal(snap.seconds,5);
      assert.deepEqual(calls.filter(call=>call.method==='POST'),solo?[]:[{method:'POST',body:{op:'start',pose:'wave'}}]);
    }finally{session.dispose();}
    if(search==='?nq2011sync=0')assert.deepEqual(calls,[],'SOLO must stay local, including disposal');
  }
});
