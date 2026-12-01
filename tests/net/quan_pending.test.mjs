import {test} from 'node:test';
import assert from 'node:assert/strict';
import {settleQuanRequest} from '../../js/phone/quan_pending.js';

test('quán retry preserves the request ID while uncertain, clears it after definitive failure',async()=>{
 const body={kind:'buy',sellerId:'seller',quantity:1,requestId:'same-request'};
 let pending=body,clears=0;const sent=[];
 const clear=()=>{pending=null;clears++;};
 const send=async b=>{sent.push(b.requestId);return sent.length===1?{ok:false,error:'network'}:{ok:false,error:'stall_far'};};
 const first=await settleQuanRequest(pending,send,clear);
 assert.equal(first.uncertain,true);assert.equal(pending,body);assert.equal(clears,0);
 const retry=await settleQuanRequest(pending,send,clear);
 assert.equal(retry.uncertain,false);assert.equal(pending,null);assert.equal(clears,1);
 assert.deepEqual(sent,['same-request','same-request']);
});

test('quán keeps a pending receipt across a temporary 503',async()=>{
 let cleared=false;
 const response=await settleQuanRequest({requestId:'same-request'},async()=>({ok:false,error:'service_unavailable'}),()=>{cleared=true;});
 assert.equal(response.uncertain,true);assert.equal(cleared,false);
});
