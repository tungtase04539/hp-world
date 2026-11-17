await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {testDetectors}=await import('../../tools/char/nqocq4/test_source.mjs');
const {measureCloth,measureHair}=await testDetectors();
const {verifyProtectedMips}=await import('../../tools/char/nqocq4/protected.mjs');
const {selectCutoffs}=await import('../../tools/char/nqocq4/calibration.mjs');
const width=64,height=64,centre=32*width+32;
const pixels=rgb=>{const rgba=Buffer.alloc(width*height*4);for(let i=0;i<width*height;i++)rgba.set([...rgb,255],i*4);return rgba;};
const cloth=()=>({rgba:pixels([120,120,120]),width,height,mask:new Uint8Array(width*height).fill(1)});
const hair=()=>{const rgba=pixels([220,220,220]),hidden=Buffer.from(rgba),mask=new Uint8Array(width*height);for(let y=16;y<48;y++)for(let x=16;x<48;x++){const i=y*width+x;mask[i]=1;rgba.set([80,80,80],i*4);}return{rgba,hidden,hair:mask,width,height};};

test('NQOCQ4 cloth applies the frozen DeltaE00 cutoff instead of always using 8',()=>{
  const input=cloth();input.rgba.set([150,150,150],centre*4); // DeltaE00 10.8244.
  assert.equal(measureCloth({...input,cutoff:8}).mask[centre],1);
  assert.equal(measureCloth({...input,cutoff:12}).mask[centre],0);
});
test('NQOCQ4 hair applies the frozen interior cutoff instead of always using DeltaL 12',()=>{
  const input=hair();input.rgba.set([115,115,115],centre*4); // DeltaL 14.4125.
  assert.equal(measureHair({...input,interior:12}).mask[centre],1);
  assert.equal(measureHair({...input,interior:18}).mask[centre],0);
});
test('NQOCQ4 hair exterior cutoff changes only the permitted 3 to 6 interval',()=>{
  const input=hair(),i=30*width+15;input.rgba.set([240,240,240],i*4); // DeltaE00 4.3547 against the actual hidden plate.
  assert.equal(measureHair({...input,exterior:3}).mask[i],1);
  assert.equal(measureHair({...input,exterior:6}).mask[i],0);
});
test('NQOCQ4 unchanged authored seams remain healthy at the strictest cloth cutoff',()=>{
  const input=cloth(),authored=new Uint8Array(width*height);for(let k=0;k<12;k++){const i=centre+k;input.rgba.set([0,0,0],i*4);authored[i]=1;}
  const r=measureCloth({...input,authored,cutoff:8});assert.equal(r.longSegments.length,0);assert.equal(r.mask.reduce((s,v)=>s+v,0),0);
});
test('NQOCQ4 six-pixel ridges and three-pixel speckles remain detected at cutoff 12',()=>{
  for(const length of [6,3]){const input=cloth();for(let k=0;k<length;k++)input.rgba.set([255,255,255],(centre+k)*4);const r=measureCloth({...input,cutoff:12});assert.equal(Array.from({length},(_,k)=>r.mask[centre+k]).reduce((s,v)=>s+v,0),length);if(length===6)assert(r.longSegments.some(s=>s.geodesicPx>4));}
});
test('NQOCQ4 rejects attempts to relax any calibrated cutoff beyond the spec',()=>{
  for(const cutoff of [7.99,12.01,NaN,Infinity])assert.throws(()=>measureCloth({...cloth(),cutoff}),/cutoff/);
  for(const exterior of [2.99,6.01,NaN])assert.throws(()=>measureHair({...hair(),exterior}),/cutoff/);
  for(const interior of [11.99,18.01,Infinity])assert.throws(()=>measureHair({...hair(),interior}),/cutoff/);
});
test('NQOCQ4 protected sleeve and badge checks include the coarsest mip',()=>{
  const before=Buffer.alloc(8*8*4),mask=new Uint8Array(64);mask[0]=1;
  for(let i=0;i<64;i++)before.set([80,80,80,255],i*4);
  assert(verifyProtectedMips(before,Buffer.from(before),mask,8,8).pass);
  const after=Buffer.from(before);after[63*4]=255;
  const proof=verifyProtectedMips(before,after,mask,8,8);
  assert.equal(proof.rows[0].changed,0,'base-level protected texels are unchanged');
  assert.equal(proof.rows.at(-1).width,1);assert.equal(proof.rows.at(-1).height,1);
  assert.equal(proof.rows.at(-1).changed,1,'distant edits can reach the protected 1x1 ancestor');
  assert.equal(proof.pass,false);
});
test('NQOCQ4 rejects a protected alpha edit and malformed image dimensions',()=>{
  const before=Buffer.alloc(4*4*4,255),after=Buffer.from(before),mask=new Uint8Array(16);mask[5]=1;after[5*4+3]=128;
  assert.equal(verifyProtectedMips(before,after,mask,4,4).pass,false);
  assert.throws(()=>verifyProtectedMips(before,after,new Uint8Array(15),4,4),/dimensions/);
});
test('NQOCQ4 calibrates controls against the matching native capture conditions',()=>{
  // Measured BASE fractions: albedo's healthy variance must not replace
  // shaded's own Cmax. Both capture groups must reject their defect controls.
  const row=(mode,fraction)=>({mode,plateName:'none',area:2000,fraction,longRidges:0,components:0});
  const trial={kind:'cloth',tier:'full',cutoffs:{cloth:8.75},healthy:[row('albedo',.004476275738585497),row('shaded',.002677376171352075)],defects:[row('albedo',.012872379551305628),row('shaded',.0027899561578318055)]};
  assert.equal(selectCutoffs([trial]),trial);
  const hiddenDefect=structuredClone(trial);hiddenDefect.defects[0].fraction=.004;
  assert.equal(selectCutoffs([hiddenDefect]),null);
  const missingControl=structuredClone(trial);missingControl.healthy.pop();
  assert.equal(selectCutoffs([missingControl]),null);
});
