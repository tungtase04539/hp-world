// Read-only observer of an owned disposable Compose fixture. Never use public Auth.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir=path.resolve(process.argv[2]);
const interim=JSON.parse(fs.readFileSync(path.join(dir,'compose-interim.json'),'utf8'));
const fixture=JSON.parse(fs.readFileSync(interim.browserFixtureFile,'utf8'));
assert.match(fixture.game,/^http:\/\/127\.0\.0\.1:109(?:2[0-9]|[34][0-9])$/);
const response=await fetch(fixture.game+'/v1/quest3/catalog',{headers:{authorization:'Bearer '+fixture.tokens.at(-1).accessToken}});
const body=await response.json();assert.equal(response.status,200,JSON.stringify(body));
const counts={};for(const q of body.quests)counts[q.kind]=(counts[q.kind]||0)+1;
const result={observedAt:new Date().toISOString(),status:response.status,game:fixture.game,counts,quests:body.quests.map(q=>({id:q.id,kind:q.kind,status:q.status,version:q.version}))};
fs.writeFileSync(path.join(dir,process.env.OV6_CATALOG_LABEL||'catalog-probe.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({status:result.status,counts}));
