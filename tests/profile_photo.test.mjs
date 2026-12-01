import test from 'node:test';
import assert from 'node:assert/strict';
import {emit} from '../js/gamehooks.js';
import {captureProfileImage} from '../js/ui/profile-photo.js';

test('profile capture copies a presented frame synchronously, before its drawing buffer clears',async()=>{
 const source={presented:false},ctx={renderer:{domElement:source}};let draws=0,encodes=0,canvas;
 const capture=captureProfileImage(ctx,{createCanvas:()=>canvas={getContext:()=>({drawImage:(input,...args)=>{assert.equal(input.presented,true);assert.deepEqual(args,[0,0,384,216]);draws++;}}),toDataURL:(...args)=>{assert.equal(source.presented,true);assert.deepEqual(args,['image/webp',.7]);encodes++;return 'data:image/webp;base64,frame';}}});
 assert.equal(draws,0);await Promise.resolve();assert.equal(draws,0);
 source.presented=true;emit('rendered');source.presented=false;
 assert.equal(await capture,'data:image/webp;base64,frame');assert.equal(canvas.width,384);assert.equal(canvas.height,216);
 source.presented=true;emit('rendered');assert.equal(draws,1);assert.equal(encodes,1);
});
test('failed canvas capture unsubscribes and rejects without leaving a frame hook',async()=>{
 let calls=0;const capture=captureProfileImage({},{createCanvas:()=>{calls++;throw Error('context lost');}});
 emit('rendered');await assert.rejects(capture,/context lost/);emit('rendered');assert.equal(calls,1);
});
test('suspended rendering times out and removes the pending capture',async()=>{
 let calls=0;await assert.rejects(captureProfileImage({},{timeoutMs:10,createCanvas:()=>{calls++;}}),/Photo frame unavailable/);
 emit('rendered');assert.equal(calls,0);
});
