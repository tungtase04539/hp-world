await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createFlowers} = await import('../../js/nq/teachers/flowers.js');
const {createTeacherTalk} = await import('../../js/nq/teachers/talk.js');
const {photoHost} = await import('./nqfix1f_host.mjs');
test('GESTURE1 gift is consumed by the physical hand-over callback, not the initial button click', () => {
  const h = photoHost(), content = JSON.parse(readFileSync(new URL('../../content/nq/teachers.json', import.meta.url)));
  const flowers = createFlowers({storage: null, now: () => Date.UTC(2026, 10, 20), teacherIds: ['nq_t01']}); flowers.claim();
  let contact;
  const talk = createTeacherTalk({document: h.doc, L: p => p.vi, content, flowers, onGive: (_id, commit) => {contact = commit; return true;}});
  try {
    talk.show({teacherId: 'nq_t01', role: 'student'});
    h.all(talk.root).find(n => n.tagName === 'BUTTON' && n.textContent === content.ui.give.vi).click();
    assert.equal(flowers.state().held, 1, 'bouquet remains owned by the giver until hands meet');
    assert.equal(typeof contact, 'function'); assert.equal(contact().ok, true); assert.equal(flowers.state().held, 0);
    assert.equal(contact().ok, false, 'a repeated hand-over cannot send another event');
  } finally {talk.dispose(); h.cleanup();}
});
