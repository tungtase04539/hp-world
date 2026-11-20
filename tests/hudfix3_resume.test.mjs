await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {host}=await import('../tools/qa/hudfix3/ui_host.mjs');
test('HUDFIX3-6 a pending notice resumes within 500 ms when a blocker closes silently',()=>{
  for(const kind of ['dialog','chat','voice','phone']){
    const h=host();try{
      const blocker=h.doc.createElement(kind==='dialog'?'dialog':'div');
      if(kind==='dialog')blocker.open=true;
      if(kind==='chat'){blocker.id='chatBox';blocker.classList.add('open');}
      if(kind==='voice')blocker.className='voicePanel';
      if(kind==='phone')blocker.id='phone';h.doc.body.append(blocker);
      const notice=h.doc.createElement('aside');h.center.enqueueNode(notice,{ms:1000,source:'pending'});
      assert.equal(h.center.snapshot().active,null,kind+' blocks');h.advance(1500);
      if(kind==='dialog')blocker.open=false;else if(kind==='chat')blocker.classList.remove('open');else blocker.hidden=true;
      h.advance(500);assert.equal(h.center.snapshot().active?.source,'pending',kind+' closes without focus/DOM events');
      h.advance(1000);assert.equal(h.center.snapshot().outstanding,0);assert.equal(h.timers.size,0,'idle queue stops retrying');
    }finally{h.center.dispose();}
  }
});
