import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {validateCatalog} from '../../../js/shared/talent/core.js';
// Explicit source roots allow contract checking parallel worktrees without copying
// another package's source into CORE. This is a test, never a runtime loader.
test('CORE actual A/B manifests produce exactly 40 canonical nodes',async()=>{
 const a=await import(pathToFileURL(path.resolve(process.env.TALENT_A_ROOT||'.','js/shared/talent/branches-a.js')));
 const b=await import(pathToFileURL(path.resolve(process.env.TALENT_B_ROOT||'.','js/shared/talent/branches-b.js')));
 const nodes=validateCatalog([...a.nodesA,...b.nodesB]);assert.equal(nodes.length,40);
 for(const n of nodes){assert.equal(n.testOnly,undefined);assert.ok(n.name.vi&&n.name.en);assert.ok(n.description.vi&&n.description.en);}
 const s={nodes:['river.t2']},effects=await import(pathToFileURL(path.resolve(process.env.TALENT_B_ROOT||'.','server/src/game/talent/effects-b.js')));
 assert.equal(effects.reelDeadlineB(s,{biteAt:1000,baselineExpiresAt:3800}),4500);
});

test('CORE rank adapter uses canonical A percentages and B deltas for real GROUP brackets',async()=>{
 const a=await import(pathToFileURL(path.resolve(process.env.TALENT_A_ROOT||'.','js/shared/talent/branches-a.js'))),b=await import(pathToFileURL(path.resolve(process.env.TALENT_B_ROOT||'.','js/shared/talent/branches-b.js')));
 const group=await import(pathToFileURL(path.resolve(process.env.TALENT_GROUP_ROOT||'.','server/src/game/talent/group/index.js')));
 const {createTalents}=await import('../../../server/src/game/talent/core.js');const svc=createTalents({modules:{...a,...b,disciplineDefinitions:group.disciplineDefinitions}});
 assert.equal(group.rankFor({earnedPoints:3,discipline:'shuttle',modifiers:svc.rankModifiers({nodes:['sport.t2']},'shuttle')}),'expert');
 assert.equal(group.rankFor({earnedPoints:3,discipline:'cooking',modifiers:svc.rankModifiers({nodes:['craft.t2']},'cooking')}),'skilled');
});
