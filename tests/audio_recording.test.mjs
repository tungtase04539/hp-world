import test from 'node:test';
import assert from 'node:assert/strict';
import { recordingBytes } from '../tools/qa/audio_recording.mjs';

test('recording rejects the old seven-byte codec fragment even with a nonzero meter', () => {
  // The MIME type has a comma in "vp8,opus"; split(",")[1] decoded the codec.
  const broken=Buffer.from('data:video/webm;codecs=vp8,opus;base64,AAAA'.split(',')[1],'base64');
  assert.equal(broken.toString('hex'),'a29bac6dab1eeb');
  assert.throws(()=>recordingBytes({bytes:broken,peak:.3455}),/WebM/);
  assert.throws(()=>recordingBytes({bytes:Buffer.alloc(2048),peak:.2}),/WebM/);
});
test('recording preserves complete binary WebM/Opus bytes and requires audible samples', () => {
  const data=Buffer.alloc(2048);Buffer.from([0x1a,0x45,0xdf,0xa3]).copy(data);
  data.write('OpusHead',40);Buffer.from([0x1f,0x43,0xb6,0x75]).copy(data,80);
  assert.deepEqual(recordingBytes({bytes:[...data],peak:.1}),data);
  assert.throws(()=>recordingBytes({bytes:data,peak:0}),/audible/);
});
