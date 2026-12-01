import { gitHas } from './helpers/env_gate.mjs';
// SHIP 19/11 (tests/e10_hermetic_census): tệp này đọc đối tượng Git ghim; thiếu đối tượng thì báo ENV rõ ràng thay vì lỗi khó hiểu.
for (const spec of [process.env.NQTAIL1_BASE, process.env.NQLOW1_BASE].filter(Boolean)) if (!gitHas(spec + '^{commit}')) throw new Error('ENV: thiếu đối tượng Git ' + spec);
await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const read=file=>process.env.NQTAIL1_BASE?execFileSync('git',['show',process.env.NQTAIL1_BASE+':'+file],{encoding:'utf8',timeout:10000}):fs.readFileSync(file,'utf8');
const hooks=await import('data:text/javascript;base64,'+Buffer.from(read('js/gamehooks.js')).toString('base64'));
const main=read('js/main.js'),body=main.slice(main.indexOf('function nearestInteraction()'),main.indexOf('function cap(s)'));
const select=new Function('input','pState','npcs','signs','vehicles','gameCtx','gamehooks','t','cap','tx',body+';return nearestInteraction();');
function pick({signs=[],vehicles=[],npcs=[],touch=false,yaw=0,mounted=null}){
 const pos={x:0,y:2,z:0},pState={pos,yaw:Math.PI,mounted},ctx={pState,cam:{yaw}};
 const off=hooks.addInteraction(()=>signs.map(([x,z])=>({kind:'place-sign',point:{x,z},d:Math.hypot(x,z),run(){}})).filter(s=>s.d<=6));
 try{return select({isTouch:touch},pState,npcs,[],vehicles.map(([x,z])=>({type:'bike',pos:{x,z}})),ctx,hooks,v=>v,v=>v,v=>v);}
 finally{off();}
}
for(const touch of [false,true]){
 test(`NQTAIL1 facing sign beats a nearer lateral bicycle; touch=${touch}`,()=>{
  for(const d of [3,6])assert.equal(pick({signs:[[0,-d]],vehicles:[[1.8,0]],touch}).kind,'place-sign');
 });
 test(`NQTAIL1 facing vehicle beats a nearer sign behind; touch=${touch}`,()=>{
  assert.equal(pick({signs:[[0,1]],vehicles:[[0,-4]],touch}).kind,'mount');
 });
 test(`NQTAIL1 compare every candidate by angle, then distance; touch=${touch}`,()=>{
  const result=pick({signs:[[2,-2]],vehicles:[[1,0],[0,-4]],touch});
  assert.equal(result.kind,'mount');assert.deepEqual(result.v.pos,{x:0,z:-4});
  assert.equal(pick({signs:[[0,-3],[0,-2]],vehicles:[[0,-4]],touch}).d,2);
  assert.equal(pick({signs:[[0,-4]],vehicles:[[0,-3]],touch}).kind,'mount');
  assert.equal(pick({signs:[[3,0]],vehicles:[[0,-1]],touch,yaw:-Math.PI/2}).kind,'place-sign');
 });
}
test('NQTAIL1 preserves out-of-range, mounted and vehicle-only selection',()=>{
 assert.equal(pick({signs:[[0,-6.001]],vehicles:[[1,0],[0,-4]]}).v.pos.x,1);
 assert.equal(pick({vehicles:[[1,0],[0,-4]]}).v.pos.x,1);
 assert.equal(pick({vehicles:[[0,-5]]}),null);
 assert.equal(pick({vehicles:[[0,-11.999]],touch:true}).kind,'mount');
 assert.equal(pick({vehicles:[[0,-12]],touch:true}),null);
 assert.equal(pick({signs:[[0,-2]],vehicles:[[0,-1]],mounted:{type:'bike'}}).kind,'dismount');
 assert.equal(main.split('\n').length-1,1798,'preserve host line pins');
});
