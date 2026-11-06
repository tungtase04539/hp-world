import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createContactShadows} from '../js/gfx/shadow/contact.js';

const records=()=>Array.from({length:1003},(_,i)=>({row:{x:(i*73%1009)/10-50.45,y:(i%7)*.07,z:(i*137%1013)/10-50.65,heading:(i%13)*.1},rx:.3+i%5*.1,rz:.4+i%3*.1,alpha:i%17===0?0:.21+i%4*.02}));
// Frozen byte digests from XB4b's 128-candidate implementation, before any
// runtime changes. They cover heap order, alpha, height, heading and footprint.
const reference={
 T3:['bbf207e7974895683cf857f9487e3d8862079dadb5cd821db83a1fe8bcc5f5a2','62d65b58dd0d62a922f57bd37c795d12d86af5b7db25254110253179352fce05'],
 T2:['89a029a8639aabb155cff2a1dfa70aebb7b099c0af2f6ce2664601bbda22689d','8b6d87125cf660835386201641ed1766b87865d09431d43a0f6e0c64437dd249'],
 T2M:['daf80c066a325bbc36845c5809cbeedb3444249ca59228f464a84e1aea3f7620','2b1f75b83677859babfd97a524e269bb5b629f1ff61b5772005048f26acffa78'],
 T1:['abff25b041391f81058f849386ab09659de7dde56d526e08aa5220e9089ef70a','81986738fd69351390518a8ac347b71c4a265df9d3a53c65e59c258a327ca508'],
};
function digest(api){return createHash('sha256').update(Buffer.from(api.mesh.instanceMatrix.array.buffer,0,api.mesh.count*16*4)).update(Buffer.from(api.mesh.geometry.getAttribute('aShA').array.buffer,0,api.mesh.count*4)).digest('hex');}

test('XB4bFU contact scans at most 32 candidates and converges byte-identically to XB4b after ceil(N/32) frames',()=>{
 for(const profile of Object.keys(reference)){
  const roster=records(),api=createContactShadows({profile,casters:roster}),{radius,capacity}=api.info();
  try{
   for(const [move,position]of [{x:0,z:0},{x:6,z:-3}].entries()){
    let calls=0,previous=api.stats(),oldCount=api.mesh.count;
    do{
     api.update({camera:{position}});const after=api.stats();calls++;
     assert.ok(after.visited-previous.visited<=32,profile+' scan ceiling');
     if(after.pending)assert.equal(api.mesh.count,oldCount,'partial roster stays hidden');
     previous=after;
    }while(previous.pending);
    assert.equal(calls,Math.ceil(roster.length/32));assert.equal(digest(api),reference[profile][move]);
    // Independent full-sort oracle checks the nearest set without reproducing
    // the retained heap or relying solely on the frozen baseline digest.
    const expected=roster.filter(r=>r.alpha&&Math.hypot(r.row.x-position.x,r.row.z-position.z)<=radius).sort((a,b)=>(a.row.x-position.x)**2+(a.row.z-position.z)**2-((b.row.x-position.x)**2+(b.row.z-position.z)**2)).slice(0,capacity).map(r=>Math.fround(r.row.x)).sort((a,b)=>a-b);
    const actual=Array.from({length:api.mesh.count},(_,i)=>api.mesh.instanceMatrix.array[i*16+12]).sort((a,b)=>a-b);assert.deepEqual(actual,expected);
   }
  }finally{api.dispose();}
 }
});

test('XB4bFU contact keeps XB4b tie selection and follows the old front roster while refreshing',()=>{
 const roster=Array.from({length:135},(_,i)=>({row:{x:i<128?5:1,y:i*.01,z:0},rx:.4,rz:.7,alpha:.3})),api=createContactShadows({profile:'T3',casters:roster,maxInstances:16});
 try{
  for(let i=0;i<Math.ceil(roster.length/32);i++)api.update({playerPos:{x:0,z:0}});
  assert.equal(api.stats().pending,false);assert.equal(digest(api),'f970aec31329805be9ee118426cea3bd9607ebd3a796f6971ab838189ecf55e0');
  const x=api.mesh.instanceMatrix.array[12],y=api.mesh.instanceMatrix.array[13],selected=roster.find(r=>Math.abs(r.row.x-x)<1e-5&&Math.abs(r.row.y-y)<1e-5);
  selected.row.y+=2;api.update({playerPos:{x:6,z:0}});
  assert.equal(api.stats().pending,true);assert.equal(api.mesh.count,16);assert.ok(Math.abs(api.mesh.instanceMatrix.array[13]-selected.row.y)<1e-5);
 }finally{api.dispose();}
});
