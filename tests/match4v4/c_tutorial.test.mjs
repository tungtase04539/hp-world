await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createTutorial}=await import('../../js/match4v4/tutorial.js');
test('server newcomer bit wins over local hint; correct actions and five seconds advance, brace requires a held second',()=>{
  let now=0;const changes=[],saved=[];const t=createTutorial({clock:()=>now,onChange:k=>changes.push(k),storage:{setItem:(...v)=>saved.push(v)}});
  assert.equal(t.start('A',false),false);t.start('A',true);assert.equal(t.current(),'A-T1');now=4999;t.frame();assert.equal(t.current(),'A-T1');now=5000;t.frame();assert.equal(t.current(),'A-T2');
  t.action('tap');assert.equal(t.current(),'A-T2');t.action('chat');assert.equal(t.current(),'A-T3');t.action('rules');assert.equal(t.current(),null);assert.equal(saved.length,1);
  t.start('B',true);t.action('tap',{good:false});assert.equal(t.current(),'B-T1');t.action('tap',{good:true});assert.equal(t.current(),'B-T2');t.action('brace');now+=999;t.frame();assert.equal(t.current(),'B-T2');now++;t.frame();assert.equal(t.current(),'B-T3');t.action('tap');assert.equal(t.current(),null);
  t.start('B',true);assert.equal(t.current(),'B-T1');t.skip();assert.equal(t.current(),null);t.dispose();
});
test('practice consumes actions without a network capability or transport',()=>{
 const t=createTutorial();t.start('B',true);assert.equal(t.action('tap'),true);assert.equal(t.action('brace'),true);assert.equal(t.practiced,true);t.skip();assert.equal(t.action('tap'),false);
});
