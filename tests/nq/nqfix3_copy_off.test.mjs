await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {posix}=await import('node:path');
const {parse}=await import('../../tools/gfx/patch_audit.mjs');
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const json=p=>JSON.parse(read('content/nq/'+p+'.json'));

test('NQFIX3 L1 survey static graph reaches only the NQ flag, no ceremony JSON',()=>{
  const seen=new Set(),queue=['js/demo_feedback.js'];
  while(queue.length){const p=queue.pop();if(seen.has(p))continue;seen.add(p);if(p.endsWith('.json'))continue;
    for(const n of parse(read(p)).body)if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(n.type)&&n.source?.value.startsWith('.'))queue.push(posix.normalize(posix.join(posix.dirname(p),n.source.value)));
  }
  assert.deepEqual([...seen].filter(p=>p.startsWith('js/nq/')||p.startsWith('content/nq/')),['js/nq/flag.js']);
});

test('NQFIX3 copy describes Start then cancel, and addresses a teacher naturally',()=>{
  assert.deepEqual(json('classphoto').labels.startWait,{vi:'Bạn vừa mở một lượt chụp — chờ {n} giây rồi mở lượt mới nhé.',en:'You recently started a photo session — wait {n} s before starting another.'});
  for(const text of [json('integration').flowerClaimed.vi,json('integration').flowerHolding.vi,json('roles').activities.flowers.hint.vi]){
    assert.match(text,/một thầy hoặc cô/);assert.doesNotMatch(text,/một thầy cô/);
  }
});
