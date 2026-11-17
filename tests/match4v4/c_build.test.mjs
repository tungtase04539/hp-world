await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {planBuild}=await import('../../tools/build_pages.mjs');
const BASE='f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43';
test('R1: the real default/phocang planner resolves the penalty stub and includes all bilingual tables', {timeout:900000},()=>{
 assert.equal(fs.readFileSync(new URL('../../js/match4v4/modes/penalty.js',import.meta.url),'utf8').trim(),'export default null; // LT4V4B');
 for(const targetProject of [null,'phocang']){
  const before=planBuild({commit:BASE,targetProject}),after=planBuild({targetProject});
  assert.deepEqual(after.errors,before.errors,'no new build error may be introduced; existing base findings stay visible');
  assert.ok(!after.errors.some(e=>e.includes('match4v4')));
  for(const file of ['guide.json','cards.json','hud.json'])assert.ok(after.plan.some(e=>e.path==='content/match4v4/'+file),file);
  assert.ok(after.plan.some(e=>e.path==='js/match4v4/modes/penalty.js'));
 }
});
