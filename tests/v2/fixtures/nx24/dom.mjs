import {createDom} from '../g12_dom.mjs';

// Exercise the production talent mount; this DOM models behavior, not layout.
export async function talentDom(run) {
 const saved={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch};
 const document=createDom(),create=document.createElement;
 document.createElement=tag=>{
  const node=create(tag);
  node.contains=other=>node===other||node.children.some(c=>c===other||c.contains?.(other));
  return node;
 };
 document.createElementNS=(_namespace,tag)=>document.createElement(tag);
 const window=new EventTarget(),events=[];
 for(const kind of ['hp3d:talent-state','hp3d:talent:chosen'])window.addEventListener(kind,e=>events.push({kind,detail:e.detail}));
 Object.assign(globalThis,{document,window,fetch:()=>{throw Error('unexpected_fetch');}});
 try{return await run({document,window,events});}
 finally{Object.assign(globalThis,saved);}
}
export async function settle(predicate) {
 for(let n=0;n<100;n++){
  if(predicate())return;
  await new Promise(resolve=>setImmediate(resolve));
 }
 throw Error('talent_mount_did_not_settle');
}
