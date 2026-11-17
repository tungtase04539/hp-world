await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const {paintRodLook}=await import('../js/hobby/rod_looks.js');

function paint(id){
 const fills=[],c=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillRect(x,y,w,h){fills.push({color:c.fillStyle,x,y,w,h});}},
  {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>{o[k]=v;return true;}});
 paintRodLook(c,64,256,id);return fills;
}
test('ACTGEAR2P fibre grip has broad silver wraps distinct from the ebony cork',()=>{
 const fibre=paint('life2_rod_soi'),ebony=paint('life2_rod_mun');
 const silver=fibre.filter(f=>f.color==='#DCE7EC'&&f.x===0&&f.w===64&&f.y>=231&&f.y+f.h<=256);
 assert.ok(silver.reduce((n,f)=>n+f.h,0)>=8,'at least eight texture rows of silver grip wrap');
 assert.ok(ebony.some(f=>f.color==='#E4C997'&&f.y===231&&f.h===25),'ebony keeps its warm cork');
 assert.ok(!ebony.some(f=>f.color==='#DCE7EC'),'silver identifies the fibre look');
});
