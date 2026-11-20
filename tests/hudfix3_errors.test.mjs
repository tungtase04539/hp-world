await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {host}=await import('../tools/qa/hudfix3/ui_host.mjs');
test('HUDFIX3-2 errors expire from the shared lane, retain a local copy and yield to safety',()=>{
  const h=host();try{
    const dismiss=h.kit.toast(h.root,'error',{error:true});
    assert.equal(h.center.snapshot().active.source,'port-kit');
    const safety=h.doc.createElement('aside');h.center.enqueueNode(safety,{ms:500,priority:100,source:'safety'});
    assert.equal(h.center.snapshot().active.source,'safety','safety immediately preempts an API error');
    const next=h.doc.createElement('aside');h.center.enqueueNode(next,{ms:500,source:'next'});
    h.advance(10000);assert.equal(h.center.snapshot().outstanding,0);
    const local=h.root.querySelector('.pc-toasts');assert.ok(local?.children.length,'sticky local error survives');
    dismiss();assert.equal(local.children.length,0);
  }finally{h.center.dispose();}
});
