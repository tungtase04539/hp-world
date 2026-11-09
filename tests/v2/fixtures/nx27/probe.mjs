// Offline evidence, run with the real road construction (not a world stub).
import fs from 'node:fs';
import {realRoads,measure,rawBands} from './real_roads.mjs';
import {createShopGeometry} from '../../../../js/v2/shop_geometry.js';
import {BRIDGE_WAYS} from '../../../../js/terrain.js';
import {sidewalkW} from '../../../../js/xsection.js';
const {net,roads}=realRoads(),game={world:{roadNet:net}},provider=createShopGeometry(game);
const rows={sidewalk:measure(-6,57.5)};
for(const [,tile]of net.tiles){
  const g=tile.roads;if(!g)continue;
  for(let i=0;i<g.index.length;i+=3){
    const p=[...g.index.slice(i,i+3)];if(p.some(i=>g.normal[i*3+1]<0.9))continue;
    const x=p.reduce((n,i)=>n+g.position[i*3],0)/3,z=p.reduce((n,i)=>n+g.position[i*3+2],0)/3;
    if(Math.hypot(x,z)>1500)continue;
    const offset=net.surfaceAt(x,z);if(!(offset>0&&offset<0.2))continue;
    const bands=rawBands(x,z);if(!bands.some(s=>s.sw>0&&s.distance>s.hw)||bands.some(s=>s.road||s.elevated))continue;
    const junction=net.nearJunction(x,z);
    const name=junction?'roundedJunction':'gap';
    if(!rows[name])rows[name]={...measure(x,z),bands,junction:junction?{x:junction.x,z:junction.z,rad:junction.rad}:null};
    if(rows.gap&&rows.roundedJunction)break;
  }
  if(rows.gap&&rows.roundedJunction)break;
}
for(const [ri,r]of roads.entries()){
  for(let i=1;i<r.pts.length;i++){
    const x=(r.pts[i-1][0]+r.pts[i][0])/2,z=(r.pts[i-1][1]+r.pts[i][1])/2;
    if(Math.hypot(x,z)>1500)continue;
    const m=measure(x,z);
    if(!rows.centreline&&m.offset>0&&m.offset<0.2&&!m.water)rows.centreline={...m,sourceRi:ri};
    if(!rows.zeroSidewalk&&sidewalkW(r)===0&&!m.water&&m.offset!==0.25)rows.zeroSidewalk={...m,sourceRi:ri};
    if(!rows.water&&m.water)rows.water={...m,sourceRi:ri};
    if(rows.centreline&&rows.zeroSidewalk&&rows.water)break;
  }
  if(rows.centreline&&rows.zeroSidewalk&&rows.water)break;
}
const bridge=BRIDGE_WAYS.find(b=>b.kind==='span'),p=bridge.pts[Math.floor(bridge.pts.length/2)];
rows.elevated={...measure(p[0],p[1]),bridgeKind:bridge.kind,bridgeRi:bridge.ri,deckY:p[2]};
rows.outside=measure(48001,24801);
for(const row of Object.values(rows))row.proof=provider.inspect(row.x,row.z);
fs.mkdirSync('/work/evidence/nx27',{recursive:true});
fs.writeFileSync('/work/evidence/nx27/witnesses.json',JSON.stringify(rows,null,2)+'\n');
fs.writeFileSync('/work/evidence/nx27/d7_diagnostics.json',JSON.stringify(provider.diagnostics,null,2)+'\n');
console.log(JSON.stringify(rows,null,2));
