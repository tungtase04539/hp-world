// Pure geometry classification of already-recorded positions. No simulation,
// controller cache queries, RNG, route choices or extra prepare/update calls.
import fs from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [root,dir,out]=process.argv.slice(2);
const U=p=>pathToFileURL(root+'/js/'+p).href;
const {buildRoadNet}=await import(U('roadnet.js')),{ROADS_DT}=await import(U('mapdata.js'));
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(U('roadmarks.js'));
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const classify=(x,z)=>{
  const surface=net.surfaceAt(x,z),mouths=[],zebras=[];
  // The existing road-net public arm geometry describes the local mouth and
  // its transverse stripe. Do not treat the whole compound bounding disc as
  // the road mouth, or a bubble centre as a junction centre.
  for(const j of net.junctions)for(const a of j.arms){
    const mx=a.ox+a.dx*a.trim,mz=a.oz+a.dz*a.trim,dx=x-mx,dz=z-mz;
    const along=dx*a.dx+dz*a.dz,across=-dx*a.dz+dz*a.dx;
    if(Math.abs(along)<.4&&Math.abs(across)<a.hw+a.sw)mouths.push({junction:[j.x,j.z],mouth:[mx,mz],along,across,hw:a.hw,sw:a.sw});
    // A zebra extends 2.6 m upstream of the lane stop in traffic's existing
    // crossing model; arm geometry alone does not expose c.stop. Keep this
    // field descriptive, never use it as an eligibility assertion.
    if(a.zebra&&Math.abs(along)<8&&Math.abs(across)<a.hw+a.sw)zebras.push({junction:[j.x,j.z],mouth:[mx,mz],along,across});
  }
  return {surface,roadway:surface>0&&surface<.2,pavement:surface>=.2,mouths,nearZebraArms:zebras};
};
const rows=[];
for(const filename of fs.readdirSync(dir).filter(s=>/^(matrix-|harness-).*\.json\.gz$/.test(s))){
  const data=JSON.parse(gunzipSync(fs.readFileSync(dir+'/'+filename)));
  for(const r of data.rows??[]){
    if(!r.frames)continue;
    const waits=r.waits.filter(w=>w.duration>60||w.nearSites.length).map(w=>({...w,geometry:classify(w.x,w.z)}));
    const events=r.reversals.filter(e=>e.nearSites.length).map(e=>({...e,geometry:classify(e.before.x,e.before.z)}));
    rows.push({file:filename,center:r.center,waits,events,
      summary:{over90:waits.filter(w=>w.duration>90).length,
        over90Roadway:waits.filter(w=>w.duration>90&&w.geometry.roadway).length,
        over90Pavement:waits.filter(w=>w.duration>90&&w.geometry.pavement).length}});
  }
}
const hashes=Object.fromEntries(['roadnet.js','mapdata.js','roadmarks.js'].map(p=>[p,createHash('sha256').update(fs.readFileSync(root+'/js/'+p)).digest('hex')]));
fs.writeFileSync(out,gzipSync(JSON.stringify({root,hashes,definition:'Surface classification at the recorded episode anchor, not a continuous body-sweep or eligibility certificate. Mouth/near-zebra are geometric context only.',rows})));
console.log(JSON.stringify(rows.map(r=>({file:r.file,center:r.center,...r.summary}))));
