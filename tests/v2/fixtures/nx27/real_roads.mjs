// Execute only world's pure road construction statements, with their real
// dependencies. In particular, never import the tests/net world substitute.
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as terrain from '../../../../js/terrain.js';
import * as map from '../../../../js/mapdata.js';
import * as marks from '../../../../js/roadmarks.js';
import * as sidewalks from '../../../../js/sidewalks.js';
import {makeDeckIndex} from '../../../../js/bridges.js';
import {trimRoadEnds,deckRoads} from '../../../../js/roadgraph.js';
import {buildRoadNet} from '../../../../js/roadnet.js';
import {roadHW,sidewalkW} from '../../../../js/xsection.js';

let cached;
export function realRoads(){
  if(cached)return cached;
  const source=fs.readFileSync(new URL('../../../../js/world.js',import.meta.url),'utf8');
  const construction=source.match(/const DECK_RI = new Set\([\s\S]*?export const trafficRoads = [^\n]+/)[0];
  const options=source.match(/const net = buildRoadNet\(ROADS_NET, (\{[\s\S]*?\n    \})\);/)[1];
  // BUILD_RADIUS: world.js chọn theo máy (pickBuildRadius) — fixture Node dùng bán kính PC/Android BUILD_RADIUS_FULL.
  const radiusSource=fs.readFileSync(new URL('../../../../js/build_radius.js',import.meta.url),'utf8');
  const constants=Object.fromEntries([['LAND_H','LAND_H',source],['BUILD_RADIUS','BUILD_RADIUS_FULL',radiusSource]].map(([name,key,text])=>{
    const value=Number(text.match(new RegExp('(?:export )?const '+key+' = ([0-9.]+);'))?.[1]);
    if(!Number.isFinite(value))throw Error('world_constant_unavailable:'+name);
    return [name,value];
  }));
  const context={...terrain,...map,...marks,...sidewalks,trimRoadEnds,deckRoads,
    DECKS:makeDeckIndex(map.BRIDGE_WAYS),...constants};
  const run=code=>Function(...Object.keys(context),code)(...Object.values(context));
  Object.assign(context,run(construction.replaceAll('export ','')+'\nreturn {DECK_RI,deckGapAt,ROADS_NET,trafficRoads};'));
  const deps=run('return '+options+';');
  const net=buildRoadNet(context.ROADS_NET,deps);
  cached={net,roads:context.ROADS_NET,deps,terrain,
    constructionSha256:crypto.createHash('sha256').update(construction+'\n'+options).digest('hex')};
  return cached;
}

export function measure(x,z){
  const {net,roads,terrain}=realRoads();let nearest=null;
  roads.forEach((way,ri)=>{
    for(let i=1;i<way.pts.length;i++){
      const [ax,az]=way.pts[i-1],[bx,bz]=way.pts[i],dx=bx-ax,dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      const distance=Math.hypot(x-ax-t*dx,z-az-t*dz);
      if(!nearest||distance<nearest.distance)nearest={ri,segment:i-1,c:way.c,hw:roadHW(way),sw:sidewalkW(way),distance};
    }
  });
  return {x,z,offset:net.surfaceAt(x,z),ground:terrain.groundHeight(x,z),
    noDeck:terrain.groundHeightNoDeck(x,z),water:terrain.isWater(x,z),nearest};
}

let bandGrid;
// An independent raw-way audit, supplementary to the rendered roadNet query.
export function rawBands(x,z){
  if(!bandGrid){
    bandGrid=new Map();
    realRoads().roads.forEach((r,ri)=>{
      const hw=roadHW(r),sw=sidewalkW(r);
      for(let i=1;i<r.pts.length;i++){
        const [ax,az]=r.pts[i-1],[bx,bz]=r.pts[i],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz;if(!l2)continue;
        const s={ri,c:r.c,hw,sw,ax,az,dx,dz,l2};
        for(let a=Math.floor((Math.min(ax,bx)-hw-sw)/32);a<=Math.floor((Math.max(ax,bx)+hw+sw)/32);a++)
          for(let b=Math.floor((Math.min(az,bz)-hw-sw)/32);b<=Math.floor((Math.max(az,bz)+hw+sw)/32);b++){
            const k=a+','+b;let list=bandGrid.get(k);if(!list)bandGrid.set(k,list=[]);list.push(s);
          }
      }
    });
  }
  const rows=[];
  for(const s of bandGrid.get(Math.floor(x/32)+','+Math.floor(z/32))??[]){
    const t=Math.max(0,Math.min(1,((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.l2));
    const distance=Math.hypot(x-s.ax-t*s.dx,z-s.az-t*s.dz);
    if(distance<=s.hw+s.sw)rows.push({ri:s.ri,c:s.c,hw:s.hw,sw:s.sw,distance,road:distance<=s.hw,
      elevated:terrain.ELEVATED_RI.has(s.ri)});
  }
  return rows;
}
