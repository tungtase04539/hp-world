await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {host}=await import('../tools/qa/hudfix3/ui_host.mjs');
test('HUDFIX3-4 dialog and phone success feedback is visible locally with pause/close',()=>{
  for(const tag of ['dialog','phone','platform']){
    const h=host();try{
      const owner=h.doc.createElement(tag==='phone'?'section':'dialog');if(tag==='phone')owner.id='phone';else owner.open=true;
      if(tag==='platform')h.root.append(owner);else{h.doc.body.append(owner);owner.append(h.root);}
      const dismiss=h.kit.toast(h.root,'sent',{duration:1000});
      const local=h.root.querySelector('.pc-toasts');assert.ok(local?.children.length,'success renders while its owner is open');
      assert.ok(owner.contains(local),'native modal keeps its feedback actionable');
      assert.equal(h.center.snapshot().outstanding,0,'no delayed duplicate after close');
      const item=local.children[0];h.advance(200);item.onmouseenter();h.advance(5000);assert.equal(local.children.length,1);
      item.onmouseleave();h.advance(799);assert.equal(local.children.length,1);h.advance(1);assert.equal(local.children.length,0);
      h.kit.toast(h.root,'sticky',{duration:0});h.advance(10000);local.children[0].children[2].click();assert.equal(local.children.length,0);dismiss();
    }finally{h.center.dispose();}
  }
});
