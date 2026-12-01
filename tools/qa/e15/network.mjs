// Real buildWorld inputs; presentation QA only.
import {pathToFileURL} from 'node:url';
export async function realNetwork(root) {
const url=pathToFileURL(root+'/js/').href;
const [m,t,marks,sidewalks,{buildRoadNet},{buildBridges,makeDeckIndex},{trimRoadEnds,deckRoads},xs]=await Promise.all(
  ['mapdata','terrain','roadmarks','sidewalks','roadnet','bridges','roadgraph','xsection'].map(name=>import(url+name+'.js')));
const decks=makeDeckIndex(m.BRIDGE_WAYS),deckRI=new Set(m.BRIDGE_WAYS.filter(b=>b.kind==='deck').flatMap(b=>b.ri));
const lowDeck=(x,z)=>{const y=decks.topAt(x,z,.6),g=t.groundHeight(x,z);return y>g+.5&&y-g<5.5;};
const roads=trimRoadEnds(m.ROADS_DT,lowDeck,ri=>t.ELEVATED_RI.has(ri)).roads;
function deckGapAt(ri,x,z){
  for(const b of m.BRIDGE_WAYS){
    if(b.kind!=='deck'||!b.ri.includes(ri))continue;
    for(let i=b.i0??0;i<(b.i1??b.pts.length-1);i++){
      const a=b.pts[i],c=b.pts[i+1],dx=c[0]-a[0],dz=c[1]-a[1],L=dx*dx+dz*dz;if(!L)continue;
      const f=((x-a[0])*dx+(z-a[1])*dz)/L;
      if(f>=0&&f<=1&&Math.hypot(x-a[0]-dx*f,z-a[1]-dz*f)<4)return true;
    }
  }return false;
}
const deps={groundHeightNoDeck:t.groundHeightNoDeck,groundHeight:t.groundHeight,isWater:t.isWater,LAND_H:2,R:1600,T:450,
  MEDIANS:m.MEDIANS,bridges:t.BRIDGES.slice(1),trafficRoads:deckRoads(roads,m.BRIDGE_WAYS,{roadTop:.11}),deckGapAt,
  skipWay:ri=>t.ELEVATED_RI.has(ri)&&!deckRI.has(ri),swTypeOf:ri=>sidewalks.SIDEWALK_BY_ROAD[ri]||sidewalks.SIDEWALK_DEFAULT,
  MARKS:marks.ROAD_MARK_EVIDENCE,LABELS:marks.ROAD_MARK_LABELS,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,
  PAVE:marks.ROAD_PAVE_EVIDENCE,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT,PARKS:t.PARKS};
const net=buildRoadNet(roads,{...deps,bridgeWays:m.BRIDGE_WAYS});
return {net,m,t,decks,roads,deps,xs};
}
