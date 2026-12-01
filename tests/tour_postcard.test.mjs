import {test} from 'node:test';
import assert from 'node:assert/strict';
import {caption} from '../js/ui/tour-postcard.js';
import {rememberPhoto,tourPhotos} from '../js/ui/tour-photos.js';
test('caption preserves literal player text and bounds stamp count',()=>{
  assert.equal(caption('{name} · {n}', '$& <Linh>', -2),'$& <Linh> · 0');
  assert.equal(caption('{name} · {n}', '{n}', 7),'{n} · 7');
});
test('photo event follows a valid local blob, filters tour and evicts oldest',()=>{
  globalThis.window=new EventTarget();
  let details=[];window.addEventListener('hp3d:photo-taken',e=>details.push(e.detail));
  assert.throws(()=>rememberPhoto(new Blob([])));
  rememberPhoto(new Blob(['private']),{tags:[]});
  assert.equal(tourPhotos().length,0);
  for(let i=0;i<10;i++)rememberPhoto(new Blob([String(i)]),{tags:['tour','tour'],landmarkId:'theatre'});
  assert.equal(tourPhotos().length,8);
  assert.deepEqual(details.at(-1).tags,['tour']);
  assert.equal(details.at(-1).landmarkId,'theatre');
  assert.equal('blob' in details.at(-1),false);
});
