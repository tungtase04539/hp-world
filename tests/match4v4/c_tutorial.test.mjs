await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createTutorial}=await import('../../js/match4v4/tutorial.js');
test('server newcomer bit wins over local hint; correct actions and five seconds advance, brace requires a held second',()=>{
  let now=0;const changes=[],saved=[];const practice=createTutorial({clock:()=>now,onChange:k=>changes.push(k),storage:{setItem:(...v)=>saved.push(v)}});
  assert.equal(practice.start('A',false),false);practice.start('A',true);assert.equal(practice.current(),'A-T1');now=4999;practice.frame();assert.equal(practice.current(),'A-T1');now=5000;practice.frame();assert.equal(practice.current(),'A-T2');
  practice.action('tap');assert.equal(practice.current(),'A-T2');practice.action('chat');assert.equal(practice.current(),'A-T3');practice.action('rules');assert.equal(practice.current(),null);assert.equal(saved.length,1);
  practice.start('B',true);practice.action('tap',{good:false});assert.equal(practice.current(),'B-T1');practice.action('tap',{good:true});assert.equal(practice.current(),'B-T2');practice.action('brace');now+=999;practice.frame();assert.equal(practice.current(),'B-T2');now++;practice.frame();assert.equal(practice.current(),'B-T3');practice.action('tap');assert.equal(practice.current(),null);
  practice.start('B',true);assert.equal(practice.current(),'B-T1');practice.skip();assert.equal(practice.current(),null);practice.dispose();
});
test('practice consumes actions without a network capability or transport',()=>{
 const practice=createTutorial();practice.start('B',true);assert.equal(practice.action('tap'),true);assert.equal(practice.action('brace'),true);assert.equal(practice.practiced,true);practice.skip();assert.equal(practice.action('tap'),false);
});
