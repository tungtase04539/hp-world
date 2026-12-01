import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
export function capturedInput(){
 const record=JSON.parse(gunzipSync(fs.readFileSync(new URL('../gfx_xb5b9/input.json.gz',import.meta.url))));
 const sides=record.sides.map(S=>({...S}));for(const S of sides)if(typeof S.opp==='number')S.opp=sides[S.opp];
 const poles=record.poles.map(P=>({...P,S:sides[P.S]}));
 const input={sides,poleI:poles.filter(P=>P.kind===0),poleLampI:poles.filter(P=>P.kind===1),trafoI:poles.filter(P=>P.kind===2),spans:record.spans.map(span=>span.map(i=>poles[i]))};
 for(const [name,values]of Object.entries(record.calls))input[name]=(...args)=>{
  const key=JSON.stringify(args.map(a=>a&&typeof a==='object'?(a.ri!==undefined?'S:'+a.ri+':'+a.si+':'+a.side:'P:'+a.x+':'+a.z):a));
  assert.ok(Object.hasOwn(values,key),'unrecorded dispatch '+name+' '+key);return values[key];
 };
 return input;
}
