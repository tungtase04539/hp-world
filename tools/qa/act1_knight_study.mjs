import {readFileSync} from 'node:fs';
import {silhouetteFill} from '../../tests/helpers/act1_silhouette.mjs';
const source=readFileSync('js/act3d/chess-pieces.js','utf8').replace("'./chess-set-data.js'",JSON.stringify(new URL('../../js/act3d/chess-set-data.js',import.meta.url).href));
for(const degrees of [10,20])for(const taper of [.4,.5])for(const lean of [-.015,-.02]){
  let code=source.replace("  if(kind==='b'){",`  if(kind==='n'){for(let j=1;j<parts.length;j++){const g=parts[j],attr=g.attributes.position;for(let i=0;i<attr.count;i++){const y=attr.getY(i),t=Math.max(0,Math.min(1,(y-.021)/.054)),f=1-(1-${taper})*t;attr.setZ(i,attr.getZ(i)*f);attr.setX(i,attr.getX(i)-(${lean})*t);}g.rotateY(${degrees}*Math.PI/180);g.computeVertexNormals();}}\n  if(kind==='b'){`);
  const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  console.log(JSON.stringify({degrees,taper,lean,ratios:[1,2,3].flatMap(tier=>[68,71].map(pitch=>({tier,pitch,fill:silhouetteFill(m.geometriesForTier(tier)[1],pitch)})))}));
}
