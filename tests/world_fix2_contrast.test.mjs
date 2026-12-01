import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../tools/qa/sign_contrast_probe.mjs';

function fixture() {
  const width=32,height=32,normal={width,height,data:new Uint8Array(width*height*4)},mask={width,height,data:new Uint8Array(width*height*4)};
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,text=x<16;
    normal.data.set([text?255:0,text?255:0,text?255:0,255],i);
    mask.data.set([text?235:29,text?235:29,text?235:29,255],i);
  }
  return {normal,mask,inside:new Uint8Array(width*height)};
}
test('FIX2 mask oracle gives WCAG 21:1 and erodes both classes by one pixel',()=>{
  const {normal,mask,inside}=fixture(),result=classify(normal,mask,inside);
  assert.equal(result.contrast,21);
  assert.equal(result.textPixels,420);
  assert.equal(result.backgroundPixels,420);
  assert.equal(result.occlusionFraction,0);
});
test('FIX2 dark coloured foliage never becomes black sign-background samples',()=>{
  const {normal,mask,inside}=fixture();
  for(let y=8;y<24;y++)for(let x=21;x<29;x++){
    const i=(y*32+x)*4;mask.data.set([12,30,13,255],i);normal.data.set([255,255,255,255],i);
  }
  const result=classify(normal,mask,inside);
  assert.equal(result.contrast,21,'occluder colour must not contaminate background luminance');
  assert.ok(result.backgroundPixels<420);
  assert.ok(result.occlusionFraction>0);
});
