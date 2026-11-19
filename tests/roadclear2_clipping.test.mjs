await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createCarriagewayClipper,clipRoadnetPaving,clipPavingMesh}=await import('../js/road_clearance.js');
const T=await import('../lib/three.module.js');
function quad(x0,z0,x1,z1,y=2.25,layer=2){
 const position=Float32Array.from([x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0]);
 return {position,normal:Float32Array.from([0,1,0,0,1,0,0,1,0,0,1,0]),uv:Float32Array.from([x0,z0,x0,z1,x1,z1,x1,z0]),aSurf:Float32Array.from(Array.from({length:4},()=>[layer,0,0,0]).flat()),aZeb:new Float32Array(8),index:Uint16Array.from([0,1,2,0,2,3])};
}
const area=g=>{let n=0;for(let i=0;i<g.index.length;i+=3){const [a,b,c]=[0,1,2].map(k=>g.index[i+k]*3),p=g.position;n+=Math.abs((p[b]-p[a])*(p[c+2]-p[a+2])-(p[c]-p[a])*(p[b+2]-p[a+2]))/2;}return n;};
test('ROADCLEAR2: crossing ribbon cuts a slab whose four corners are off road and interpolates UVs',()=>{
 const roads=quad(-1,-5,1,5,2.1,0),sidewalk=quad(-3,-2,3,2),tiles=new Map([['0,0',{roads,sidewalk}]]);
 const before=structuredClone(roads),net={tiles,surfaceAt:()=>0};clipRoadnetPaving(net);
 const result=tiles.get('0,0').sidewalk;
 assert.ok(Math.abs(area(result)-16)<1e-5);assert.deepEqual(roads,before,'road paint and asphalt buffers unchanged');
 assert.ok(result.roadclear2.kerbEdges>0);
 for(let i=0;i<result.position.length/3;i++){
  const x=result.position[i*3],y=result.position[i*3+1],z=result.position[i*3+2];
  assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z));
  if(result.normal[i*3+1]>.9){assert.ok(Math.abs(x)>=1-1e-5);assert.ok(Math.abs(result.uv[i*2]-x)<1e-5);assert.ok(Math.abs(result.uv[i*2+1]-z)<1e-5);}
 }
 for(let i=0;i<result.index.length;i+=3){
  const ids=[0,1,2].map(k=>result.index[i+k]),v=ids.map(id=>new T.Vector3().fromArray(result.position,id*3));
  const normal=new T.Vector3().subVectors(v[1],v[0]).cross(new T.Vector3().subVectors(v[2],v[0]));
  assert.ok(normal.length()>1e-8,'no degenerate output triangle');
  assert.ok(normal.dot(new T.Vector3().fromArray(result.normal,ids[0]*3))>0,'cap winding agrees with its outward normal');
 }
});
test('ROADCLEAR2: nonoverlap, buried slabs and elevated surfaces retain original buffers',()=>{
 const clip=createCarriagewayClipper(new Map([['0,0',{roads:quad(-1,-5,1,5,2.1,0)}]]));
 for(const g of [quad(2,2,3,3),quad(-2,-2,2,2,8),quad(-2,-2,2,2,1)])assert.equal(clip(g),g);
 const pedestrian=quad(-1,-5,1,5,2.1,2),slab=quad(-3,-2,3,2);
 assert.equal(createCarriagewayClipper(new Map([['0,0',{roads:pedestrian}]]))(slab),slab);
});
test('ROADCLEAR2: explicit apron registration keeps local transforms, colors and UV interpolation',()=>{
 const clip=createCarriagewayClipper(new Map([['0,0',{roads:quad(-1,-8,1,8,2.1,0)}]]));
 const g=new T.PlaneGeometry(6,4);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,c=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++)c.set([p.getX(i)/6+.5,p.getZ(i)/4+.5,.3],i*3);
 g.setAttribute('color',new T.BufferAttribute(c,3));
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial());mesh.position.set(.25,2.25,1);mesh.rotation.y=.2;
 const transform=mesh.matrix.clone();mesh.updateMatrix();transform.copy(mesh.matrix);
 clipPavingMesh(mesh,clip);assert.deepEqual(mesh.matrix,transform);
 const out=mesh.geometry,pos=out.attributes.position,col=out.attributes.color;
 for(let i=0;i<pos.count;i++){assert.ok(Math.abs(col.getX(i)-(pos.getX(i)/6+.5))<1e-5);assert.ok(Math.abs(col.getY(i)-(pos.getZ(i)/4+.5))<1e-5);assert.ok(Math.abs(col.getZ(i)-.3)<1e-6);}
 assert.ok(mesh.userData.roadclear2.removedPieces>0);
});
test('ROADCLEAR2: a fully covered apron is removed before static mesh batching',()=>{
 const clip=createCarriagewayClipper(new Map([['0,0',{roads:quad(-4,-4,4,4,2.1,0)}]]));
 const parent=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(2,.1,2),new T.MeshBasicMaterial());mesh.position.y=2.2;parent.add(mesh);
 clipPavingMesh(mesh,clip);assert.equal(parent.children.length,0);
});
