import assert from 'node:assert/strict';
import {capturePhoneNet} from './ov5_net.mjs';
// Use the normal refreshed session after real walks exceed the initial 15m
// access-token lifetime. Never extend server lifetimes or rewrite credentials.
export async function replayInteriorReceipt(page,receipt,account){
 await capturePhoneNet(page);
 const body={action:receipt.intent.action,...(receipt.intent.game?{game:receipt.intent.game}:{item:receipt.intent.item}),requestId:receipt.request_id};
 const [response,result]=await Promise.all([
  page.waitForResponse(r=>r.url().endsWith('/v1/interiors')&&r.request().method()==='POST'&&r.request().postDataJSON()?.requestId===body.requestId),
  page.evaluate(({body,account})=>ov5FeatureNet.interior('',body,account),{body,account}),
 ]);
 assert.equal(response.status(),200,JSON.stringify(result));assert.equal(result.ok,true);
 assert.deepEqual(await response.json(),result.data);
 return {status:response.status(),body:result.data};
}
