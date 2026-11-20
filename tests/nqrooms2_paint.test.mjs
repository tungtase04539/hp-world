await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {pathToFileURL}=await import('node:url');
const {buildTarget,targetRoot}=await import('../tools/qa/nqcampus/probe.mjs');
const material=await import(pathToFileURL(targetRoot()+'/js/lm/thptnq_campus_materials.js'));
test('phone paint is independent while the PC reference stays fixed',()=>{
  assert.equal(typeof material.openingPaintForTier,'function');
  const pc=material.openingPaintForTier(3),phone=material.openingPaintForTier(1);
  assert.equal(pc.frame,'#245b43');assert.equal(pc.shade,'#153d2d');assert.equal(pc.edge,'#39765a');
  assert.deepEqual(material.openingPaintForTier(0),phone);assert.deepEqual(material.openingPaintForTier(2),pc);
  // Pixel acceptance is measured by the packaged GPU colour sheets. This
  // guard prevents reintroducing the shared ink that defeated calibration.
  const channel=(hex,n)=>parseInt(hex.slice(1+n*2,3+n*2),16);
  for(let n=0;n<3;n++)assert.ok(channel(phone.frame,n)>0&&channel(phone.frame,n)<channel(pc.frame,n));
});
test('kick panels use thin turquoise beading in the emitted atlas',async()=>{
  const b=await buildTarget(),m=b.pend.builders[0].custom.get('nq_opening_frames').m;
  assert.equal(typeof material.openingPaintForTier,'function');
  const paint=material.openingPaintForTier(b.k.tier),ops=m.map.image.nqPaintOps;
  assert.ok(ops.some(o=>o.fillStyle===paint.frame));
  const bead=ops.filter(o=>o.method==='strokeRect'&&o.strokeStyle===paint.bead);
  assert.ok(bead.length>20);assert.ok(bead.every(o=>o.width<=.6),'N047 thin beading replaces the broad bright outline');
});
