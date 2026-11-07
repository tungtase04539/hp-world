import {register} from 'node:module';
import {createHash} from 'node:crypto';
register('./citygen_loader.mjs',import.meta.url);
globalThis.Worker=class{postMessage(){}terminate(){}};globalThis.__selected=[];
globalThis.location={search:process.env.XB2C_SKIP==='1'?'?gfx2=kits&fabfree=0':'?gfx2=0&fabfree=0'};
const THREE=await import('three');const {fabricData,buildRealFabric}=await import('../../../js/citygen.js');
const D=fabricData();D.dead.fill(1);let selected=0;for(let b=101;b<D.nB&&selected<128;b+=29){D.dead[b]=0;selected++;}
const scene=new THREE.Scene(),fabric=buildRealFabric(scene,{groundHeightNoDeck:()=>2,landH:2,log:false});
const sha=x=>createHash('sha256').update(typeof x==='string'?x:Buffer.from(x.buffer,x.byteOffset,x.byteLength)).digest('hex');
const data=Object.fromEntries(Object.entries(D).filter(([,v])=>ArrayBuffer.isView(v)).map(([k,v])=>[k,sha(v)]));
const samples=[];for(let i=0;i<10000;i++){const x=-1600+(i%100)*32,z=-1600+Math.floor(i/100)*32,p={x,z};fabric.collide(p,.45);samples.push([fabric.at(x,z),fabric.hit(x,z,x+1,z+1),p]);}
const stats={...fabric.stats};for(const key of Object.keys(stats))if(/^ms|^tri|^tWall|^tRoof|^tPar|^tiles|^detTiles|^nearTiles|^calls|^atlas$/.test(key))delete stats[key];if(stats.facade)delete stats.facade.ms;
process.stdout.write(JSON.stringify({data,grid:sha(fabric.grid.bb),samples:sha(JSON.stringify(samples)),frontEdges:sha(JSON.stringify(fabric.frontEdges)),stats,geometry:scene.children.reduce((n,o)=>n+(o.geometry?.index?.count??0),0),selected:globalThis.__selected}));
