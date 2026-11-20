await import('../../../tests/net/register.mjs');
if(process.env.ROADCLEAR3_BASE==='1')await import('./roadclear3_base_register.mjs');
const fs=await import('node:fs');
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
const log=console.log;console.log=console.info=console.warn=()=>{};
const {T,scene,world}=await fullWorld();scene.updateMatrixWorld(true);
const views=JSON.parse(fs.readFileSync(new URL('./roadclear3_views.json',import.meta.url)));
const out=process.argv[process.argv.indexOf('--out')+1];fs.mkdirSync(out,{recursive:true});
for(const [name,c,t] of views.filter(v=>/a09_day|a12_day/.test(v[0]))){
 const cx=t[0],cz=t[2],meshes=[],faces=[];let svg='';
 scene.traverse(m=>{
  if(!/^(roads|sidewalk)_/.test(m.name))return;meshes.push(m);
  const g=m.geometry,p=g.attributes.position,I=g.index;
  for(let j=0;j<(I?.count??p.count);j+=3){
   const ids=[0,1,2].map(k=>I?I.getX(j+k):j+k);if(g.attributes.normal.getY(ids[0])<.9)continue;
   const P=ids.map(id=>new T.Vector3().fromBufferAttribute(p,id).applyMatrix4(m.matrixWorld).toArray());
   if(P.every(q=>q[0]<cx-30)||P.every(q=>q[0]>cx+30)||P.every(q=>q[2]<cz-30)||P.every(q=>q[2]>cz+30))continue;
   faces.push({mesh:m.name,triangle:j/3,P});
   svg+='<polygon points="'+P.map(q=>q[0]+','+q[2]).join(' ')+'" fill="'+(m.name.startsWith('roads_')?'#858585':'#fff')+'" stroke="#a88" stroke-width=".015"/>';
  }
 });
 fs.writeFileSync(out+'/'+name+'.svg','<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="'+[cx-30,cz-30,60,60].join(' ')+'"><rect x="'+(cx-30)+'" y="'+(cz-30)+'" width="60" height="60" fill="#637a48"/>'+svg+'<circle cx="'+cx+'" cy="'+cz+'" r=".12" fill="red"/></svg>');
 const camera=new T.PerspectiveCamera(60,1280/720,.1,4000);camera.position.set(...c);camera.lookAt(...t);camera.updateMatrixWorld();
 const ray=new T.Raycaster(),hits=[];
 for(let y=315;y<=400;y+=5)for(let x=430;x<=740;x+=5){
  ray.setFromCamera({x:x/1280*2-1,y:1-y/720*2},camera);
  const h=ray.intersectObjects(meshes,false)[0];if(h?.object.name.startsWith('sidewalk_'))hits.push({px:x,py:y,point:h.point.toArray(),mesh:h.object.name,face:h.faceIndex,surface:world.roadNet.surfaceAt(h.point.x,h.point.z)});
 }
 fs.writeFileSync(out+'/'+name+'.json',JSON.stringify({faces,hits},null,2));
 log(name+' '+JSON.stringify(hits.filter(h=>h.px>=500&&h.px<=700).slice(0,12)));
}
process.exit(0);
