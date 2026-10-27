import assert from 'node:assert/strict';
export function patchFeatureBrowser(source,mode){
 const old='async function relocate(indices,point){for(const i of indices)positions[f.tokens[i].account.id]={x:point.x,z:point.z};put();for(const i of indices)if(pages[i])await pages[i].evaluate(p=>__hp.teleport(p.x,p.z,0),point);await sleep(2000);}';
 assert.ok(source.includes(old),'known relocation fixture must be replaced');
 source="import {walkTouchTo} from './ov10a2_touch_walk.mjs';\n"+source.replace(old,'async function relocate(indices,point){for(const i of indices)if(pages[i])await walkTouchTo(pages[i],point,out);}');
 source=source.replace("viewport:i>=2?{width:390,height:844}:{width:1280,height:850},isMobile:i>=2,hasTouch:i>=2",'viewport:{width:390,height:844},isMobile:true,hasTouch:true');
 source=source.replace("const row={client:i+1};", "const row={client:i+1,mobile:true,input:'touch'};");
 // Locator taps are real touch; DOM startup controls still use HTMLElement.click.
 source=source.replace(/(?<!\?)\.click\(/g,'.tap(');
 if(mode==='places'){
  const stale="await post(s,'/v1/interiors',{action:r.intent.action,...(r.intent.game?{game:r.intent.game}:{item:r.intent.item}),requestId:r.request_id},{authorization:'Bearer '+f.tokens[0].accessToken})";
  assert.ok(source.includes(stale),'known initial-token replay must be replaced');
  source="import {replayInteriorReceipt} from './ov10a2_feature_authority.mjs';\n"+source.replace(stale,'await replayInteriorReceipt(a,r,id)');
  // A2 needs four actual experiences, not B's protocol-only room load test.
  const loadStart=source.indexOf(' // Fill the first room'),loadEnd=source.indexOf(' const a=pages[0];',loadStart);
  assert.ok(loadStart>0&&loadEnd>loadStart);source=source.slice(0,loadStart)+source.slice(loadEnd);
  const chessStart=source.indexOf(' await relocate([0,1],{x:-23.49'),chessEnd=source.indexOf(' await close(a);await relocate([0],{x:40,z:45});',chessStart);
  assert.ok(chessStart>0&&chessEnd>chessStart);source=source.slice(0,chessStart)+source.slice(chessEnd);
  source=source.replace('assert.equal(new Set(result.flows.map(x=>x.kind)).size,5)','assert.equal(new Set(result.flows.map(x=>x.kind)).size,4)');
 }
 // Keep explicit initial data for isolated feature preconditions, never travel.
 source=source.replace(/method:'Production Compose PG17,[^']*'/,"method:'390x844 touch, genuine walking from spawn and rendered feature controls on production Compose. Signed local Auth and returning-resident funds/unlocks are test preconditions; no position fixture or fabricated command/reward.'");
 source=source.replaceAll("result.status='PASS';","result.positionFixtureAbsent=!fs.existsSync(path.join(f.scratch,'positions.json'));assert.equal(result.positionFixtureAbsent,true);result.status='PASS';");
 assert.ok(!source.includes('__hp.teleport('));
 return source;
}
