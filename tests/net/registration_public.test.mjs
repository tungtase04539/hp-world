import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { publicRegistration } from '../../js/net/registration.js';
function dom(year) {
  const previous=globalThis.document;
  const make=tag=>({tag,children:[],value:'',append(...nodes){this.children.push(...nodes);},remove(){this.removed=true;},focus(){}});
  const body=make('body');
  body.append=overlay=>{
    queueMicrotask(()=>{
      const form=overlay.children[0];
      if(year===null) form.children[2].onclick();
      else {form.children[0].children[0].value=String(year);form.onsubmit({preventDefault(){}});}
    });
  };
  globalThis.document={createElement:make,body};
  return ()=>{globalThis.document=previous;};
}
test('public form returns ephemeral birth year and valid bounded PoW, never ageBand override',async()=>{
  const reset=dom(new Date().getFullYear()-16);
  try{
    const nonce='a'.repeat(48), r=await publicRegistration({open:true,proof:{nonce,bits:8}});
    assert.equal(r.birthYear,new Date().getFullYear()-16); assert.equal(r.ageBand,undefined);
    assert.equal(crypto.createHash('sha256').update(nonce+':'+r.proofAnswer).digest()[0],0);
  }finally{reset();}
});
test('public form refuses under16 and closed registration; cancel creates no proof',async()=>{
  let reset=dom(new Date().getFullYear()-15);
  try {await assert.rejects(publicRegistration({open:true}),/16/);}finally{reset();}
  await assert.rejects(publicRegistration({open:false}),/closed/);
  reset=dom(null);try{assert.equal(await publicRegistration({open:true}),null);}finally{reset();}
});
