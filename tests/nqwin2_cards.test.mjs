await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {pathToFileURL}=await import('node:url');
const {targetRoot}=await import('../tools/qa/nqcampus/probe.mjs');
const {doorGeometry,REGION,ATLAS_SIZE}=await import(pathToFileURL(targetRoot()+'/js/nq/world/door_signs.js'));
test('NQWIN2 drops P11/L2 cream doorway and overhead cards but keeps entry chevrons',()=>{
  const rows=['L1','L2'].map(id=>({id,x:0,z:0,wall:2,signY:3.3,sign:'sign0',leaf:true,mat:true,inward:{x:0,z:1}}));
  const g=doorGeometry(rows,()=>2,[]);assert.equal(g.index.count,12,'one floor quad per entry, no picture covering the new door');
  const p=g.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-2.05)<1e-5);
  const uv=g.attributes.uv,[x,y,w,h]=REGION.mat;
  for(let i=0;i<uv.count;i++){assert.ok(uv.getX(i)>=x/ATLAS_SIZE.width-1e-6&&uv.getX(i)<=(x+w)/ATLAS_SIZE.width+1e-6);assert.ok(uv.getY(i)>=1-(y+h)/ATLAS_SIZE.height-1e-6);}
  g.dispose();
});
test('unrelated world hints retain their original plaque/leaf/chevron geometry',()=>{
  const g=doorGeometry([{id:'other',x:0,z:0,wall:2,signY:3,sign:'sign0',leaf:true,mat:true,inward:{x:0,z:1}}],()=>2,[]);assert.equal(g.index.count,18);g.dispose();
});
