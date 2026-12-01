await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {beforeLOWEND2}=await import('../tools/qa/lowend2/oracles.mjs'); // LOWEND2: replay the reviewed paving edits before the historic pin.
const {beforeROADCLEAR4}=await import('../tools/qa/roadclear/roadclear4_provenance.mjs');
const {createCarriagewayClipper}=await import('../js/road_clearance.js');
const file=new URL('../js/road_clearance.js',import.meta.url);
const old=beforeROADCLEAR4(beforeLOWEND2(readFileSync(file,'utf8'),'js/road_clearance.js'),'js/road_clearance.js').replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,file).href));
const base=await import('data:text/javascript;base64,'+Buffer.from(old).toString('base64'));
function square(x,z,w,h,y,layer=0){
 return {position:Float32Array.of(x,y,z,x,y,z+h,x+w,y,z+h,x+w,y,z),normal:Float32Array.of(0,1,0,0,1,0,0,1,0,0,1,0),uv:Float32Array.of(0,0,0,1,1,1,1,0),aSurf:Float32Array.from(Array.from({length:4},()=>[layer,128,0,0]).flat()),aZeb:Float32Array.from(Array.from({length:4},()=>[-1e4,1e4]).flat()),index:Uint16Array.of(0,1,2,0,2,3)};
}
test('ROADCLEAR4: paving outside every road bound never reads or copies its other attributes',()=>{
 const tiles=new Map([['road',{roads:square(0,0,10,10,2.13)}]]),clip=createCarriagewayClipper(tiles),g=square(30,30,1,1,2.25,2);
 let reads=0;const normals=g.normal;Object.defineProperty(g,'normal',{get(){reads++;return normals;}});
 assert.equal(clip(g,{kerb:true}),g);assert.equal(reads,0);
});
test('ROADCLEAR4: cached shared vertices preserve every clipped attribute and kerb triangle',()=>{
 const tiles=new Map([['road',{roads:square(-4,-6,9,7,2.13)}],['pedestrian',{roads:square(12,12,4,4,2.25,2)}]]);
 const a=base.createCarriagewayClipper(tiles),b=createCarriagewayClipper(tiles);
 for(const y of [1,2,2.25,3,8])for(const x of [-15,-5,0,4,12,30])for(const kerb of [false,true]){
  const g=square(x,-3,5,5,y,2);assert.deepEqual(b(g,{kerb}),a(g,{kerb}),JSON.stringify({x,y,kerb}));
 }
});
