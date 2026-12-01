await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:vm}=await import('node:vm');
const {readFileSync}=await import('node:fs');
const {makeDocument}=await import('../net/dom_stub.mjs');

test('NQHUD2 incoming voice uses the queue, preserves answer/expiry, and does not open a second panel (fails on base)',async()=>{
  const doc=makeDocument(),create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.cloneNode=()=>{const c=doc.createElement(tag);c.textContent=n.textContent;c.hidden=n.hidden;return c;};n.click=()=>n.onclick?.();return n;};
  const queued=[],context={document:doc,window:new EventTarget(),CustomEvent,t:key=>key,onLangChange(){},noticeCenter:()=>({enqueueNode(node,options){const row={node,options,withdrawn:false};queued.push(row);return {dismiss(){row.withdrawn=true;}};}})};
  const source=readFileSync(process.env.NQHUD2_VOICE_SOURCE??new URL('../../js/ui/voice.js',import.meta.url),'utf8').replace(/^import .*;[^\n]*\n/gm,'').replace(/export /g,'');
  vm.createContext(context);vm.runInContext(source+';globalThis.create=createVoiceUI;',context);
  const initial={policy:{enabled:true,proximity:true,calls:true},microphone:false,peers:[],speaking:false};let answers=0;
  const ui=context.create({snapshot:()=>initial,answer(){answers++;},hold(){}},{friends:async()=>[],nameOf:()=> 'Minh An'});
  ui.update({...initial,call:{action:'incoming',callId:'one',peer:2}});
  assert.equal(queued.length,1,'one queued invitation');assert.equal(doc.getElementById('voicePhone').children[1].hidden,true,'full panel stays closed');
  ui.update({...initial,call:{action:'incoming',callId:'one',peer:2}});assert.equal(queued.length,1,'same call never duplicates');
  queued[0].node.children[1].click();await Promise.resolve();assert.equal(answers,1);assert.equal(queued[0].withdrawn,true);
  ui.update(initial);ui.update({...initial,call:{action:'incoming',callId:'two',peer:2}});assert.equal(queued.length,2);ui.update(initial);assert.equal(queued[1].withdrawn,true,'expired call is explicitly withdrawn');
  ui.update({...initial,error:'connection'});ui.update({...initial,error:'connection'});assert.equal(queued.length,3);assert.equal(queued[2].options.source,'voice');
});
