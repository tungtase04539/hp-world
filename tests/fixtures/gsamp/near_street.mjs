// A real three-storey shop packet with failures that a successful shader link
// and the available-LOD set cannot detect. The legacy facade remains complete.
import {publishedCellFixture} from './published_cells.mjs';
export const frontCoverageFixtures={
 full:{width:4,triangles:[[[0,0],[4,0],[4,10]],[[0,0],[4,10],[0,10]]]},
 diamondGap:{width:4,triangles:[[[0,0],[4,0],[0,10]],[[0,0],[0,10],[4,10]]]}
};

export function nearStreetFixture({worker,fixture,catalog,cards,profile,failure,banks=2}){
 // Keep the exact authored variant that the planned card catalogue contains.
 const input=fixture('tube_old');
 input.rec.index=3;input.rec.groundHeight=2;
 const packet=worker.buildKitRequest({op:'lod1',profile,kitBanks:banks,cell:'0,0',buildings:[input],catalog,cards,hour:10});
 const {entry,state}=publishedCellFixture({desired:1,available:[1]});
 Object.assign(entry,{rec:input.rec,lay:input.lay,initial:false,level:2,target:2});
 const arrays=Object.fromEntries(packet.groups.filter(g=>g.chunk.kind==='card').flatMap(g=>g.chunk.cardSets.map(set=>[set,{albedoA:{image:{depth:256}},nrao:{image:{depth:256}}}])));
 if(failure==='lower shell'||failure==='lower authored eave'||failure==='lower facade below detached roof'){
  if(failure==='lower authored eave')entry.lay={...entry.lay,eave:entry.lay.eave/3};
  for(const chunk of packet.chunks){
   const positions=chunk.positions.slice();
   for(let i=1;i<positions.length;i+=3){if(failure==='lower facade below detached roof'&&(chunk.kitSurface==='roof'||chunk.gfxAux[(i-1)/3*4+1]===2))continue;positions[i]=2+(positions[i]-2)/3;}
   chunk.positions=positions;chunk.bbox={min:[...chunk.bbox.min],max:[...chunk.bbox.max]};
   chunk.bbox.max[1]=2+(chunk.bbox.max[1]-2)/3;
  }
 }else if(failure==='card bank not published'){
  const card=packet.groups.find(g=>g.chunk.kind==='card');delete arrays[card.chunk.cardSets[0]];
 }else if(failure==='unreferenced facade'||failure==='missing street front'||failure==='missing front bay'){
  for(const chunk of packet.chunks){
   const indices=[];
   for(let i=0;i<chunk.index.length;i+=3){
    const vertex=chunk.index[i],roof=chunk.kitSurface==='roof'||chunk.gfxAux[vertex*4+1]===2;
    const front=chunk.normals[vertex*3+2]<-.9,centreX=(chunk.positions[chunk.index[i]*3]+chunk.positions[chunk.index[i+1]*3]+chunk.positions[chunk.index[i+2]*3])/3;
    if(!roof&&(failure==='unreferenced facade'||front&&(failure==='missing street front'||centreX>input.rec.footprint[1][0]/2)))continue;
    indices.push(...chunk.index.subarray(i,i+3));
   }
   chunk.index=new chunk.index.constructor(indices);chunk.tris=indices.length/3;
  }
 }
 Object.assign(state,{profile,kitBanks:banks,cardArrays:arrays,loaded:new Map([['lod1:0,0',{lod:1,packet,indices:[entry.index]}]])});
 return {entry,state,input,packet,legacy:{height:input.rec.height,shopfront:!!input.kitRaw.modules.shopfront}};
}
