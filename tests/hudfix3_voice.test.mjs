await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {host}=await import('../tools/qa/hudfix3/ui_host.mjs');
test('HUDFIX3-3 incoming calls appear inside an open modal, preserve actions and expire',async()=>{
  const h=host();try{
    const dialog=h.doc.createElement('dialog');dialog.open=true;h.doc.body.append(dialog);
    const initial={policy:{enabled:true,proximity:true,calls:true},microphone:false,peers:[],speaking:false};let answers=0,hangups=0;
    const {createVoiceUI}=h.evaluate('js/ui/voice.js',['createVoiceUI']);
    const ui=createVoiceUI({snapshot:()=>initial,answer(){answers++;},hangup(){hangups++;},hold(){}},{friends:async()=>[],nameOf:()=> 'Caller'});
    const incoming=id=>ui.update({...initial,call:{action:'incoming',callId:id,peer:2}});
    incoming('one');assert.equal(h.center.snapshot().active?.source,'voice');assert.equal(h.center.snapshot().active.priority,50);
    let notice=h.shown.at(-1).node;assert.equal(notice.parentNode,dialog,'answer button belongs to the active native modal');
    notice.children[1].click();await Promise.resolve();assert.equal(answers,1);
    ui.update(initial);incoming('two');notice=h.shown.at(-1).node;notice.children[2].click();assert.equal(hangups,1);
    ui.update(initial);incoming('three');h.advance(20001);assert.equal(h.center.snapshot().outstanding,0,'unchanging incoming state cannot retain the lane');
    incoming('three');assert.equal(h.center.snapshot().outstanding,0,'expired ring does not requeue itself');
    ui.update(initial);incoming('four');ui.update(initial);assert.equal(h.center.snapshot().outstanding,0,'remote expiry withdraws the ring');
  }finally{h.center.dispose();}
});
