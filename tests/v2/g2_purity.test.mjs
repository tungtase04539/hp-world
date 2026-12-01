import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as host from '../../js/shared/v2/jobs/host.js';
import * as rank from '../../js/shared/v2/jobs/rank.js';
import * as score from '../../js/shared/v2/jobs/score_util.js';
const root=new URL('../../',import.meta.url);
test('G2 shared rule modules are pure and every export is frozen',()=>{
 for(const name of ['host','rank','score_util'])assert.doesNotMatch(fs.readFileSync(new URL(`js/shared/v2/jobs/${name}.js`,root),'utf8'),/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/);
 for(const mod of [host,rank,score])for(const [name,value]of Object.entries(mod))assert.ok(Object.isFrozen(value),name);
});
test('G2 rules import economy policy and contain no duplicate numerical rules',()=>{
 const paths=['js/shared/v2/jobs/host.js','js/shared/v2/jobs/rank.js','js/shared/v2/jobs/score_util.js'];
 const server=new URL('server/src/game/jobs4/',root);
 if(fs.existsSync(server))for(const name of fs.readdirSync(server))if(name.endsWith('.js'))paths.push('server/src/game/jobs4/'+name);
 if(fs.existsSync(new URL('js/v2/solo/jobs4.js',root)))paths.push('js/v2/solo/jobs4.js');
 for(const path of paths)assert.doesNotMatch(fs.readFileSync(new URL(path,root),'utf8').replaceAll('_',''),/(?<![\d.])(?:195000|255000|320000|380000|1500000|3500000|300000|0\.35|0\.7|0\.4|2\.5)(?![\d.])/,path);
});
