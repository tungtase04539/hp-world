import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {Matrix4,Vector3,Color} from 'three';
import {realNetwork} from '../../tools/qa/e15/network.mjs';
import {roadTriangles,roadAt} from '../../tools/qa/e15/mount_candidates.mjs';
import {setTrafficClock,signalState} from '../../js/traffic_rules.js';
import {createTrafficSignals,SIGNAL_SLOTS} from '../../js/traffic_signals.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),{net,decks}=await realNetwork(root);
const missing=net.signalLines.filter(l=>decks.covers(l.x,l.z,0)&&!net.signals.some(s=>s.entry===l.ref&&Math.hypot(s.x-l.x,s.z-l.z)<=15));
function times(){let seed=0xe1598;return Array.from({length:200},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/0x100000000*10000;});}
function mounted(h){return h?.poles.getObjectByName('bridge_signal_mounts');}

test('E15 bridge ref 98 fixture / production 96: own mount at the stop line', {todo:'No safe parapet mount: both continuous +/-1.5m intervals project onto road faces; all 62 candidates collide in each TIER3 seed at 600s/dt.05. Seed2 clamp-centre minimum clearance is -0.18m at every sample (<=-0.13m between 0.1m samples by the distance Lipschitz bound). Placement remains frozen.'},()=>{
 assert.deepEqual(missing.map(l=>l.ref),[96]);setTrafficClock(()=>0);
 const h=createTrafficSignals(net.signals,{lines:net.signalLines,allSignals:net.signals}),mount=mounted(h),line=missing[0];
 assert.ok(mount,'missing parapet-mounted bridge signal head');
 assert.equal(mount.count,1);assert.equal(h.poles.count,net.signals.length);assert.equal(h.lamps.count,net.signals.length*SIGNAL_SLOTS.count+3);
 assert.equal(mount.material,h.poles.material);assert.ok((mount.geometry.index?.count??mount.geometry.attributes.position.count)/3<=300);
 const meshes=[];h.poles.traverse(o=>{if(o.isMesh&&o!==h.poles)meshes.push(o);});assert.deepEqual(meshes,[mount]);
 const mat=new Matrix4(),v=new Vector3(),facing=new Vector3();h.lamps.getMatrixAt(net.signals.length*38,mat);v.setFromMatrixPosition(mat);facing.setFromMatrixColumn(mat,2).negate().normalize();
 const dx=v.x-line.x,dz=v.z-line.z;assert.ok(Math.abs(dx*line.tx+dz*line.tz)<=1.5);assert.ok(Math.abs(-dx*line.tz+dz*line.tx)<=line.hw+line.sw+.8);assert.ok(facing.x*-line.tx+facing.z*-line.tz>=.95);
 const road=roadTriangles(net),p=mount.geometry.attributes.position,ix=mount.geometry.index?.array??Array.from({length:p.count},(_,i)=>i);
 mount.getMatrixAt(0,mat);
 for(let i=0;i<ix.length;i+=3){const tri=Array.from(ix.slice(i,i+3),j=>new Vector3().fromBufferAttribute(p,j).applyMatrix4(mat));
  const center=tri[0].clone().add(tri[1]).add(tri[2]).multiplyScalar(1/3);
  for(const point of [...tri,center]){
   const deck=decks.topAt(point.x,point.z,.8);assert.ok(Number.isFinite(deck));
   if(point.y-deck<2.6)assert.equal(roadAt(road,point.x,point.z),null,'lower mount envelope projects over a road face');
   else assert.equal(roadAt(road,point.x,point.z),null,'head overhang may cover pavement, never a lane');
   assert.ok(h.lamps.boundingSphere.containsPoint(point),'lamp bounds include mounted head');
  }
 }
 const poleIndex=h.signals.findIndex(s=>s.entry===line.ref),c1=new Color(),c2=new Color(),m1=new Matrix4(),m2=new Matrix4();
 for(const t of times()){
  h.update(t);const state=signalState(h.signals[poleIndex],t);
  for(let k=0;k<3;k++){
   h.lamps.getMatrixAt(poleIndex*38+k,m1);h.lamps.getMatrixAt(net.signals.length*38+k,m2);
   assert.equal(new Vector3().setFromMatrixColumn(m2,0).length()>0,k===state.vehicle);
   assert.ok(Math.abs(new Vector3().setFromMatrixColumn(m1,0).length()-new Vector3().setFromMatrixColumn(m2,0).length())<1e-6);
   h.lamps.getColorAt(poleIndex*38+k,c1);h.lamps.getColorAt(net.signals.length*38+k,c2);assert.ok(c1.equals(c2));
  }
 }
 const filtered=net.signals.filter((s,i)=>i%3!==0&&s.entry!==96),other=createTrafficSignals(filtered,{lines:net.signalLines,allSignals:net.signals});
 assert.ok(mounted(other));assert.equal(mounted(other).count,mount.count);assert.deepEqual(mounted(other).instanceMatrix.array,mount.instanceMatrix.array);
 const noMount=createTrafficSignals(filtered,{lines:[],allSignals:net.signals});assert.equal(mounted(noMount),undefined);assert.equal(noMount.lamps.count,filtered.length*38);
});

test('E15 TRSIG 83 poles and 3154 slots retain approved display bytes at 200 seeded authority times',()=>{
 setTrafficClock(()=>0);const h=createTrafficSignals(net.signals,{lines:net.signalLines,allSignals:net.signals}),hash=createHash('sha256'),slots=net.signals.length*38;
 // TRSIG adds seven inbound Opera poles, mirrors two housings and aims/hoods heads.
 // Include both housing batches in the exact pin, with all 200 authority samples.
 const batches=[];h.poles.traverse(o=>{if(o.isInstancedMesh)batches.push(o);});
 assert.deepEqual(batches.map(o=>[o.name,o.count]),[['traffic_signal_poles',81],['traffic_signal_poles_mirrored',2]]);
 assert.equal(net.signals.length,83);assert.equal(h.lamps.count,3154);assert.equal(SIGNAL_SLOTS.count,38);
 for(const batch of batches)hash.update(Buffer.from(batch.instanceMatrix.array.buffer));
 for(const t of times()){
  h.update(t);const matrices=h.lamps.instanceMatrix.array,colors=h.lamps.instanceColor.array;
  hash.update(Buffer.from(matrices.buffer,matrices.byteOffset,slots*16*4));hash.update(Buffer.from(colors.buffer,colors.byteOffset,slots*3*4));
 }
 assert.equal(hash.digest('hex'),'da828e080eeecae62ff9023948b796397f9810d1beb631bbaea9261b6f845964'); // CIFIX72/TRSIG 0a05f0bf… → TRAFDIGIT1 20/11 (chủ dự án: đồng hồ đèn bị ngược): chỉ ma trận 14 nét số đổi dấu X trong hộp, mọi cột/đèn khác giữ nguyên
});
