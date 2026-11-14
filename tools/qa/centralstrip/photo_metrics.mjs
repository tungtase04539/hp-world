// Private diagnostic RGB/Lab samples. Uncalibrated/occluded samples never pass
// the photo gate. No image is copied to the application or repository.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');const path=await import('node:path');
const {decodePng}=await import('../gfx/png.mjs');
const T=await import('three');const terrain=await import('../../../js/terrain.js');
const E=path.resolve(process.argv[2]),cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json')));
const lab=rgb=>{const c=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});const xyz=[[.4124564,.3575761,.1804375],[.2126729,.7151522,.072175],[.0193339,.119192,.9503041]].map((row,j)=>row.reduce((s,v,i)=>s+v*c[i],0)/[.95047,1,1.08883][j]);const f=xyz.map(v=>v>.008856?v**(1/3):7.787*v+16/116);return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])];};
const sample=(im,x,y,r=3)=>{const values=[[],[],[]];for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const X=Math.min(im.width-1,Math.max(0,Math.round(x)+dx)),Y=Math.min(im.height-1,Math.max(0,Math.round(y)+dy)),i=(Y*im.width+X)*4;for(let c=0;c<3;c++)values[c].push(im.data[i+c]);}return values.map(a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]);};
const pose=a=>[a[0],terrain.groundHeightNoDeck(a[0],a[1])+a[2],a[1]];
const definitions=[
 {view:'N014',material:'canopy navy fascia',photo:[[200,255],[600,325],[1000,396]],world:[[214,7.05,27.1],[214,7.05,35.1],[214,7.05,43.1]],worldFinal:[[214,6.78,27.1],[214,6.78,35.1],[214,6.78,43.1]]},
 {view:'N014',material:'white soffit',photo:[[260,376],[542,405],[1030,467]],world:[[218,6.82,27.1],[220,6.82,35.1],[222,6.82,43.1]],worldFinal:[[218,6.55,27.1],[220,6.55,35.1],[222,6.55,43.1]]},
 {view:'N014',material:'orange lower supports',photo:[[55,555],[365,540],[773,582]],world:[[214.9,3.5,28.8],[214.9,3.5,37.2],[214.9,3.5,45.6]]},
 {view:'N003',material:'original-reference lawn',photo:[[1280,888],[1360,864],[1440,888]],candidateUV:[[.78,.62],[.82,.64],[.87,.65]]},
];
const rows=[];
for(const d of definitions){const v=cameras.views.find(v=>v.id===d.view),cv=new T.PerspectiveCamera(55,v.viewport[0]/v.viewport[1],.05,12000);cv.position.set(...pose(v.eye));cv.lookAt(...pose(v.target));cv.updateMatrixWorld(true);const sheet=decodePng(path.join(E,'private',d.view+'-photo-base-final.png'));for(const tier of [1,3]){const photo=d.photo.map(([x,y])=>sample(sheet,x/v.viewport[0]*576,(tier===1?32:496)+y/v.viewport[1]*432));for(const kind of ['base','final']){const im=decodePng(path.join(E,kind+'-T'+tier+'-'+d.view+'.png')),points=d.world?(kind==='final'&&d.worldFinal?d.worldFinal:d.world).map(p=>{const q=new T.Vector3(...p).project(cv);return [(q.x+1)*im.width/2,(1-q.y)*im.height/2];}):d.candidateUV.map(p=>[p[0]*im.width,p[1]*im.height]);const patches=points.map((p,i)=>{const rgb=sample(im,...p),a=lab(photo[i]),b=lab(rgb);return {photoPixel:d.photo[i],candidatePixel:p,photoRGB:photo[i],candidateRGB:rgb,photoLab:a,candidateLab:b,deltaE76:Math.hypot(...a.map((v,i)=>v-b[i]))};});const values=patches.map(p=>p.deltaE76).sort((a,b)=>a-b);rows.push({view:d.view,tier,kind,material:d.material,patches,medianDeltaE76:values[1],threshold:d.view==='N003'?15:20,qualified:false,reason:'Four-point projection calibration was not completed before production edits; projected diagnostic points are not ray-certified and occlusion is retained. No palette acceptance is claimed.'});}}}
fs.writeFileSync(path.join(E,'palette-diagnostic.json'),JSON.stringify({method:'Median 7x7 RGB patches, sRGB D65 CIELAB, deltaE76, neutral runtime exposure. Three diagnostic samples per listed material; no acceptance without calibrated first-visible-surface masks.',rows},null,2));
console.log('CENTRALSTRIP_PALETTE_DIAGNOSTIC '+rows.length+' material/tier/version rows; qualified=0');
