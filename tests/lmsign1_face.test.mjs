await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const exists=fs.existsSync(new URL('../js/lm/place_sign_face.js',import.meta.url));
const face=exists?await import('../js/lm/place_sign_face.js'):null;

test('LMSIGN1 regression: all artwork has one replaceable face function and geometry descriptor',()=>{
  assert.ok(face?.drawPlaceSignFace&&face.PLACE_SIGN_GEOMETRY,'legacy boards have no authored face seam');
});

test('face is deterministic, uses correct Vietnamese Unicode and contains no DOM lookup',async()=>{
  assert.ok(face,'the authored sign face must exist');
  const {contentTable,contentText}=await import('../js/shared/ui_text.js');
  const copy=contentTable(JSON.parse(fs.readFileSync(new URL('../content/places/info.json',import.meta.url))),'content/places/info.json');
  const paint=()=>{const events=[],ctx=new Proxy({measureText:s=>({width:[...s].length*8}),createLinearGradient:(...args)=>{events.push(['gradient',...args]);return {addColorStop:(...stop)=>events.push(['stop',...stop])};}},{get:(o,k)=>k in o?o[k]:(...args)=>events.push([k,...args]),set:(o,k,v)=>{o[k]=v;events.push([k,typeof v==='object'?'gradient':v]);return true;}});face.drawPlaceSignFace(ctx,{w:256,h:128,title:contentText(copy,'places.opera.name'),subtitle:contentText(copy,'places.opera.kind'),lang:'vi',tier:3,night:false});return events;};
  assert.deepEqual(paint(),paint());assert.ok(paint().some(r=>r[0]==='fillText'&&r[1].includes('Nhà hát')));
  assert.doesNotMatch(fs.readFileSync(new URL('../js/lm/place_sign_face.js',import.meta.url),'utf8'),/document\.|querySelector|createElement|Math\.random/);
});

test('the complete content inventory fits one mesh and at most the LMSIGN1 atlas plus 0.5 MB at TIER 1',async()=>{
  assert.ok(face,'the authored sign face must exist');
  const {buildPlaceSignMesh}=await import('../js/lm/place_signs.js');
  const copy=JSON.parse(fs.readFileSync(new URL('../content/places/info.json',import.meta.url)));
  for(const tier of [1,3]){
    const rows=Object.keys(copy.places).map((id,i)=>({id,position:[i*5,0],normal:[0,1],y:2.25}));
    const v=buildPlaceSignMesh(rows,tier);assert.equal(v.budget.calls,1);assert.equal(v.mesh.count,rows.length);assert.ok(v.mesh.isInstancedMesh);assert.equal(v.mesh.userData.noCull,true,'the shared culler cannot reorder atlas cells or raycast IDs');
    // LMSIGN2 owner: 1.9 x .95 m face; atlas may add at most 0.5 MB.
    if(tier===1)assert.ok(v.budget.textureBytes<=497664+500000);assert.equal(v.mesh.material.map.generateMipmaps,false);
    v.mesh.geometry.dispose();v.mesh.material.map.dispose();v.mesh.material.dispose();
  }
});
