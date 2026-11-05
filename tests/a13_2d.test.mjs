import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { envSkip, gitHas } from './helpers/env_gate.mjs';
import { ORIGINALS, VARIANTS, FIXED_FILES, OPERA_SHA256, ROOT, original, sharp, compare, psnr, ssim, lab, paletteDelta, hash, pwaCheck, encode, downscaleOriginal } from '../tools/recompress_2d.mjs';

const read = file => fs.readFileSync(path.join(ROOT, file));
const qualityRows = [];
const finite = n => Number.isFinite(n) ? n.toFixed(5) : '∞';
const originalsGate = rows => envSkip('A13 originals', {
  missing: rows.filter(row => !process.env.A13_ORIGINALS && !gitHas(row.blob)).map(row => `Git blob ${row.blob} (${row.source || row.file})`),
  owner: 'A13F', hint: 'set A13_ORIGINALS to the pinned original tree or restore the Git blobs',
});

test('A13: metric sanity: identity, known MSE, local structure, CIELAB reference colours', () => {
  const a=Buffer.alloc(16*16*3,100),b=Buffer.alloc(a.length,102);
  assert.equal(psnr(a,a),Infinity); assert.equal(ssim(a,a,16,16),1);
  assert.ok(Math.abs(psnr(a,b)-10*Math.log10(65025/4))<1e-10);
  assert.ok(ssim(a,b,16,16)<1);
  assert.ok(Math.abs(lab([255,255,255])[0]-100)<1e-4);
  assert.ok(Math.abs(lab([255,0,0])[1]-80.09246)<.001);
  assert.ok(Math.hypot(...lab([0,0,0]))<1e-6);
});

test('A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds', async t => {
  for(const row of [...ORIGINALS,...VARIANTS]) {
    if(row.file.endsWith('.ico'))continue;
    await t.test(row.file,{skip:originalsGate([row])},async()=>{
      let before=original(row);
      if(row.source)before=await downscaleOriginal(row);
      const after=read(row.file),meta=await sharp(after).metadata();
      assert.equal(meta.width,row.width);assert.equal(meta.height,row.height);assert.equal(meta.space,'srgb');
      const metrics=await compare(before,after);
      qualityRows.push({file:row.file,before:row.source?0:row.bytes,after:after.length,psnr:finite(metrics.psnr),ssim:finite(metrics.ssim)});
      assert.ok(metrics.psnr>=38,`${row.file}: RGB PSNR ${metrics.psnr}`);
      assert.ok(metrics.ssim>=.97,`${row.file}: SSIM ${metrics.ssim}`);
    });
  }
});

test('A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational', {skip:originalsGate([...ORIGINALS,...VARIANTS].filter(row=>!row.file.endsWith('.ico')))}, () => {
  const rows=[...qualityRows];const ico=ORIGINALS.find(r=>r.file.endsWith('.ico'));
  rows.push({file:ico.file,before:ico.bytes,after:read(ico.file).length,psnr:'n/a',ssim:'n/a'});
  for(const file of FIXED_FILES)rows.push({file,before:read(file).length,after:read(file).length,psnr:'∞ (unchanged)',ssim:'1'});
  console.table(rows);
  const desktop=[...ORIGINALS.map(r=>r.file),...FIXED_FILES];
  const phone=desktop.map(file=>VARIANTS.find(r=>r.source===file)?.file||file);
  const disk=[...new Set([...desktop,...phone])];
  for(const [label,files] of [['DESKTOP',desktop],['PHONE',phone],['ON-DISK',disk]]){
    console.log(`A13F ${label} SET: ${JSON.stringify(files)}`);
    const bytes=files.reduce((sum,file)=>sum+read(file).length,0);
    console.log(`A13F ${label}: ${bytes} bytes${label==='ON-DISK'?' (informational)':' <= 2400000'}`);
    if(label!=='ON-DISK')assert.ok(bytes<=2_400_000,`${label} byte budget exceeded: ${bytes}; quality gates must not be weakened`);
  }
  for(const row of VARIANTS){
    assert.match(row.source,/\/hero-(day|night)\.webp$/,'only heroes may have phone variants');
    assert.ok(read(row.file).length<=.6*read(row.source).length,'phone hero must be at most 60% of full hero');
  }
  assert.equal(qualityRows.length,ORIGINALS.length+VARIANTS.length-1);
});

test('A13: logo colours remain within delta E 2; ICO frames match PNGs; Opera is byte-identical', {skip:originalsGate(ORIGINALS.filter(row=>row.file.startsWith('assets/brand/')&&row.file.endsWith('.png')))}, async()=>{
  for(const row of ORIGINALS.filter(r=>r.file.startsWith('assets/brand/')&&r.file.endsWith('.png'))){
    const delta=await paletteDelta(original(row),read(row.file));assert.ok(delta.pixels>0);assert.ok(delta.max<2,`${row.file}: delta E ${delta.max}`);
  }
  const ico=read('assets/brand/favicon.ico');assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),3);
  for(const [i,size] of [16,32,48].entries()) {const p=6+i*16,len=ico.readUInt32LE(p+8),off=ico.readUInt32LE(p+12);assert.equal(ico[p],size);assert.equal(ico[p+1],size);const frame=ico.subarray(off,off+len);assert.deepEqual(frame,read(`assets/brand/favicon-${size}.png`));assert.equal((await sharp(frame).metadata()).width,size);}
  assert.equal(hash(read('assets/nhahat_portrait.jpg')),OPERA_SHA256);
});

test('A13: manifest icons decode with declared sizes and opaque maskable safe circles',async()=>{
  const rows=await pwaCheck();assert.equal(rows.length,4);assert.equal(rows.filter(r=>r.purpose==='maskable').length,2);console.table(rows);
});

test('A13: deterministic encodes use pinned originals and reject untrusted source bytes',{skip:originalsGate(ORIGINALS.filter(row=>row.file.includes('D_portrait_man_ga')))},async()=>{
  const row=ORIGINALS.find(r=>r.file.includes('D_portrait_man_ga'));
  const a=await encode(row,original(row)),b=await encode(row,original(row));assert.deepEqual(a.buffer,b.buffer);assert.deepEqual(a.buffer,read(row.file));
  assert.throws(()=>original({...row,sha256:'0'.repeat(64)}),/SHA-256 mismatch/);
});

test('A13F: parser preloads only selected theme; full-size fallback agrees at 899/900 and DPR3',()=>{
  const html=read('index.html').toString();const head=html.match(/<!-- A13:[\s\S]*?<script>([\s\S]*?)<\/script>/)[1];
  for(const theme of ['day','night'])for(const width of [390,899,900,1280])for(const dpr of [1,3]){
    const links=[];vm.runInNewContext(head,{window:{hp3dTheme:{getTheme:()=>theme}},matchMedia:()=>({matches:width<900}),devicePixelRatio:dpr,document:{createElement:()=>({}),head:{append:l=>links.push(l)}}});
    assert.equal(links.length,1);assert.equal(links[0].as,'image');assert.equal(links[0].href,`assets/brand/ui3-out/hero-${theme}.webp`);
  }
  assert.equal((html.match(/<picture[^>]*><img[^>]*data-out-hero/g)||[]).length,2);
  assert.match(html,/IntersectionObserver/);assert.match(html,/data-preview-src/);
  const css=read('css/ui3/outgame.css').toString();
  for(const theme of ['day','night'])assert.ok(css.includes(`hero-${theme}.webp`));
  assert.doesNotMatch(html+css+read('tools/pages_manifest.json')+read('js/entry_art.js'),/(?:hero|wall)-(?:day|night)-720/);
  for(const row of VARIANTS){assert.ok(css.includes(path.basename(row.file)));assert.ok(JSON.parse(read('tools/pages_manifest.json')).include.some(r=>r.glob===row.file&&r.why.includes('source')&&r.why.includes('SHA256')));}
});
