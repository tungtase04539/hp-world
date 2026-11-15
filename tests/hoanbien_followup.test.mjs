await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fixture,partVertices,buffers,recorder}=await import('./hoanbien_geometry.test.mjs');
const {hoanbienMaterials,drawHoanbienRail,drawHoanbienVegetation}=await import('../js/lm/hoanbien_materials.js');
const THREE=await import('../lib/three.module.js');

test('phone railing has continuous broad arch legs before DPR scaling, with coverage and no erasing lite mips',()=>{
 const g=recorder();drawHoanbienRail(g,1024,512,{tier:1});
 const row=Math.floor((1-.41)*512),ink=[];
 for(let x=0;x<1024;x++)if(g.image.data[(row*1024+x)*4+3])ink.push(x);
 let runs=[];for(const x of ink){if(!runs.length||x>runs.at(-1).at(-1)+1)runs.push([]);runs.at(-1).push(x);}
 assert.equal(runs.length,8,'two pairs of nested arch legs in each half-bay');
 const focal=390/(2*Math.tan(55*Math.PI/360)),nearDepth=8;
 assert.ok(runs.every(a=>a.length/1024*2.8*focal/nearDepth>=3),'8m phone arch stroke >=3 CSS px at 1x');
 const m=hoanbienMaterials({THREE,tier:1});assert.equal(m.rail.alphaToCoverage,true);assert.equal(m.rail.map.generateMipmaps,false);
 assert.equal(m.rail.transparent,false);assert.equal(m.rail.depthWrite,true);
});

test('canopy and shrubs publish multiple rounded rings, smooth normals and a brighter crown top',async()=>{
 const c=await fixture();
 for(const p of c.plan.plants.filter(p=>['umbrella','young','shrub'].includes(p.kind))){
  const v=partVertices(c,p.id).filter(v=>v.p[1]>(p.kind==='young'?5.5:p.kind==='umbrella'?4.1:2.4));
  const levels=[...new Set(v.map(v=>v.p[1].toFixed(3)))];assert.ok(levels.length>=5,p.id+' rounded latitude rings');
  assert.ok(v.some(v=>v.n[1]>.2&&v.n[1]<.9),p.id+' interpolated slope normals');
 }
 const foliage=c.pend.builders[0].custom.get('hoanbien_vegetation');assert.ok(foliage);
 assert.ok(foliage.m.emissive.getHex()>0);assert.ok(foliage.m.emissiveIntensity>=.6);
 assert.equal(buffers(c).length,6);assert.ok(buffers(c).reduce((n,b)=>n+b.i.length/3,0)<=(c.k.tier<=1?5000:14000));
});

test('painted vegetation albedo is deterministic, mottled, sRGB and cached independently per quality tier',()=>{
 assert.equal(typeof drawHoanbienVegetation,'function');
 const a=recorder(),b=recorder(),d=recorder();drawHoanbienVegetation(a,128);drawHoanbienVegetation(b,128);drawHoanbienVegetation(d,128,1412);
 assert.deepEqual(a.image.data,b.image.data);assert.notDeepEqual(a.image.data,d.image.data);
 let lo=255,hi=0;for(let i=0;i<a.image.data.length;i+=4){lo=Math.min(lo,a.image.data[i]);hi=Math.max(hi,a.image.data[i]);assert.equal(a.image.data[i+3],255);}
 assert.ok(lo>=160&&hi-lo>=65,'no black pixels, visible variation');
 const one=hoanbienMaterials({THREE,tier:1}),three=hoanbienMaterials({THREE,tier:3});
 assert.equal(one,hoanbienMaterials({THREE,tier:0}));assert.equal(three,hoanbienMaterials({THREE,tier:2}));assert.notEqual(one,three);
 for(const [m,cap]of [[one,4],[three,12]]){assert.equal(m.vegetation.map.colorSpace,THREE.SRGBColorSpace);assert.ok(m.textureBytesWithMips<=cap*1024*1024);}
});
