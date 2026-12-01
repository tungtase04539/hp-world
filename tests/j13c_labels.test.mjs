import test from 'node:test';
import assert from 'node:assert/strict';
import {drawXiangqiFace} from '../js/act3d/textures.js';
function canvas(){
  const calls=[],ctx=new Proxy({calls,measureText(s){return {width:s.length*parseFloat(this.font.split(' ')[1])*.61};},createRadialGradient(){return {addColorStop(){}};}},{get(o,k){return k in o?o[k]:(...args)=>calls.push({op:k,args,width:o.lineWidth,font:o.font});}});return ctx;
}
test('J13c every Vietnamese face gains 25% letter height, including the two long names',()=>{
  for(const word of ['Tướng','Sĩ','Tượng','Xe','Pháo','Mã','Tốt']){
    const ctx=canvas(),R=128;drawXiangqiFace(ctx,256,{piece:({Tướng:'k',Sĩ:'a',Tượng:'e',Xe:'r',Pháo:'c',Mã:'h',Tốt:'p'})[word],side:'black',label:'viet'});
    const fill=ctx.calls.find(x=>x.op==='fillText'),stroke=ctx.calls.find(x=>x.op==='strokeText');
    assert.ok(parseFloat(fill.font.split(' ')[1])>=.62*R*1.25-1e-8,word);
    assert.equal(fill.args[0],word,'retain the full unambiguous Vietnamese name');
    assert.equal(fill.args[3],1.7*R,'condense width, never shrink the long names vertically');
    assert.equal(stroke.args[3],fill.args[3]);assert.equal(stroke.width,.045*R);
    assert.ok(fill.args[3]+stroke.width<2*.895*R,'ink clears the outer ring');
  }
});
