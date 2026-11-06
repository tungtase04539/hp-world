// Numerical measurements of the submitted geometry, independent of its builder.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {silhouetteFill} from '../../../tests/helpers/act1_silhouette.mjs';
export const opening=[16,4,4,4,2,2],types=['p','n','b','r','q','k'];
export function widthAt(g,x,y){
 const p=g.attributes.position,values=[];
 for(let i=0;i<p.count;i+=3){const ax=p.getX(i),ay=p.getY(i),bx=p.getX(i+1),by=p.getY(i+1),cx=p.getX(i+2),cy=p.getY(i+2),d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-15)continue;
 const a=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,b=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,c=1-a-b;if(Math.min(a,b,c)>=-1e-7)values.push(a*p.getZ(i)+b*p.getZ(i+1)+c*p.getZ(i+2));}
 return values.length?Math.max(...values)-Math.min(...values):null;
}
export function headMetrics(g){
 const p=g.attributes.position,seen=new Set(),points=[];
 for(let i=0;i<p.count;i++)if(p.getY(i)>.023){const v=[p.getX(i),p.getY(i),p.getZ(i)],key=v.map(n=>Math.round(n*1e7)).join();if(!seen.has(key)){seen.add(key);points.push(v);}}
 const mean=points.reduce((s,v)=>[s[0]+v[0]/points.length,s[1]+v[2]/points.length],[0,0]);let xx=0,zz=0,xz=0;
 for(const [x,,z]of points){xx+=(x-mean[0])**2;zz+=(z-mean[1])**2;xz+=(x-mean[0])*(z-mean[1]);}
 const axis=.5*Math.atan2(2*xz,xx-zz),co=Math.cos(axis),si=Math.sin(axis),across=points.map(([x,,z])=>-x*si+z*co),thickness=Math.max(...across)-Math.min(...across);
 const muzzle=[];for(let x=-.019;x<=-.006001;x+=.00025)muzzle.push({at:x,width:widthAt(g,x,.049)});
 const ear=[];for(let y=.063;y<=.070001;y+=.00025)ear.push({at:y,width:widthAt(g,.003,y)});
 function step(rows){const valid=rows.filter(r=>r.width!==null),widths=valid.map(r=>r.width),lo=Math.min(...widths),hi=Math.max(...widths),interior=valid.filter(r=>r.width>lo+.0002&&r.width<hi-.0002);return {mm:(hi-lo)*1000,spanMm:interior.length?(interior.at(-1).at-interior[0].at+.0005)*1000:0,rows};}
 return {axisDegrees:axis*180/Math.PI,thickness,ratio:thickness/.0276,muzzle:step(muzzle),ear:step(ear),height:g.boundingBox.max.y};
}
export function costFor(set){
 const count=()=>{const meshes=set.object3d.children.filter(m=>m.visible&&m.count);return {calls:meshes.length,triangles:meshes.reduce((s,m)=>s+(m.geometry.index?.count??m.geometry.attributes.position.count)/3*m.count,0)};};let slot=0;
 for(let k=0;k<6;k++)for(let i=0;i<opening[k];i++){const side=i%2?'light':'dark';set.setKind(slot,types[k],side);set.setPose(slot++,i*.05,0,k*.06,0,set.baseYaw(types[k],side),0,1,true);}
 set.setNight(0);set.commit();const day=count();set.setNight(1);set.commit();const night=count();return {dayCalls:day.calls,nightCalls:night.calls,bodyTriangles:day.triangles,hullTriangles:night.triangles-day.triangles,nightTriangles:night.triangles};
}
export async function measureCosts(root){
 const load=file=>import(pathToFileURL(path.join(root,file)).href),{geometriesForTier,createPieceSet}=await load('js/act3d/chess-pieces.js');
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/act1f_baseline.json'))),oldBytes=gunzipSync(fs.readFileSync(path.join(root,'tests/fixtures/e10/b5304f07_chess-pieces.js.gz')));
 if(createHash('sha256').update(oldBytes).digest('hex')!=='35201408694d5a94c19aff7c98401d156df0d1a692de9e46e464d39229193c2c')throw Error('historical piece hash');
 const old=await import('data:text/javascript;base64,'+Buffer.from(oldBytes.toString().replace("'./chess-set-data.js'",JSON.stringify(pathToFileURL(path.join(root,'js/act3d/chess-set-data.js')).href))).toString('base64'));
 const cost=[],fill=[],heads=[];for(let tier=0;tier<4;tier++){const set=createPieceSet({tier});try{cost.push({tier,...costFor(set)});}finally{set.dispose();}if(tier)heads.push({tier,...headMetrics(geometriesForTier(tier)[1])});}
 for(const r of fixture.knight)fill.push({...r,preAct1:silhouetteFill(old.geometriesForTier(r.tier)[1],r.pitch,r.side*Math.PI/2),fill:silhouetteFill(geometriesForTier(r.tier)[1],r.pitch,r.side*Math.PI/2)});
 const hashes=Object.fromEntries(['js/act3d/chess-pieces.js','js/act3d/chess-outline.js','js/act3d/chess-set-data.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));return {root,hashes,cost,fill,heads};
}
