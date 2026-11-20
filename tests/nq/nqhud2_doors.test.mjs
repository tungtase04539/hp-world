await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:vm}=await import('node:vm');
const {readFileSync}=await import('node:fs');
const {doorPromptState}=await import('../../tools/qa/nqhud/context-probe.mjs');
const source=readFileSync(process.env.NQHUD2_CAPTURE_SOURCE??new URL('../../tools/qa/nqenter/capture.mjs',import.meta.url),'utf8');
function probe({campus=true}={}){
  const node=(text,visible)=>({textContent:text,hidden:!visible,dataset:{label:text},classList:{contains:()=>!visible},getBoundingClientRect:()=>({width:visible?160:0})});
  const calm=node('Vào Phòng 6',campus),legacy=node('City action',!campus),touch=node('City action',!campus);
  const context={document:{querySelector:()=>calm,getElementById:id=>id==='prompt'?legacy:touch},getComputedStyle:()=>({display:'block',visibility:'visible'}),window:{__hp:{pState:{pos:{},yaw:0},nq:{state:()=>({})}}}};
  // Replay the actual old probe for the fails-on-base control, not an invented baseline.
  let fn=source.includes('page.evaluate(doorPromptState)')?doorPromptState.toString():source.match(/const state=\(\)=>page\.evaluate\((async\(\)=>\{[^\n]+\})\);/)?.[1];
  assert.ok(fn,'capture probe exists');fn=fn.replace("await import('/js/nq/world/interactions.js')","({nearestCampusDoor:()=>({id:'P6'})})");
  return vm.runInNewContext('('+fn+')()',context);
}
test('NQHUD2 packaged door QA reads and taps the live calm context button (fails on live base)',async()=>{
  const p=await probe();assert.equal(p.promptVisible,true);assert.equal(p.prompt,'Vào Phòng 6');assert.equal(p.touchLabel,'Vào Phòng 6');assert.equal(p.contextSelector,'[data-nq-context]');
});
test('NQHUD2 door probe retains city legacy fallback when campus button is hidden',async()=>{const p=await probe({campus:false});assert.equal(p.prompt,'City action');assert.equal(p.touchVisible,true);});
