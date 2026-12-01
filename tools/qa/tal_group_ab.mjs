// Read-only CPU contract check against independently committed A/B worktrees.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rankFor} from '../../js/talent/group/rank.js';
import {missionDefinitions} from '../../content/talent/group/catalog.js';
const arg=name=>process.argv[process.argv.indexOf(name)+1];
assert.ok(process.argv.includes('--a')&&process.argv.includes('--b'),'supply --a and --b worktree roots');
const A=await import(pathToFileURL(resolve(arg('--a'),'js/shared/talent/branches-a.js')));
const B=await import(pathToFileURL(resolve(arg('--b'),'js/shared/talent/branches-b.js')));
assert.equal(A.nodesA.length,20);assert.equal(B.nodesB.length,20);
const nodes=[...A.nodesA,...B.nodesB];assert.equal(new Set(nodes.map(n=>n.id)).size,40);
const effects=ids=>Object.fromEntries(nodes.filter(n=>ids.includes(n.id)).flatMap(n=>n.effects.map(e=>[e.key,e.value])));
const craft=['craft.t1','craft.t2'];
const scope=A.nodesA.find(n=>n.id==='craft.t2').effects[0].scope;
const rawA=A.applyA({nodes:craft,context:{activity:scope,discipline:'cooking',catalogVersion:'talent-1'}});
const b=B.applyB({nodes:['sport.t1','sport.t2'],context:{activity:'shuttle',discipline:'shuttle',catalogVersion:'talent-1'}});
const normalizedCooking=rankFor({earnedPoints:3,modifiers:effects(craft),discipline:'cooking'});
const normalizedCrafting=rankFor({earnedPoints:5,modifiers:effects([...craft,'craft.t3']),discipline:'crafting'});
const shuttle=rankFor({earnedPoints:3,modifiers:b.modifiers,discipline:'shuttle'});
assert.equal(normalizedCooking,'skilled');assert.equal(normalizedCrafting,'expert');assert.equal(shuttle,'expert');
let roleCount=null;
if(process.argv.includes('--roles')) {
  const {roleDefinitions}=await import(pathToFileURL(resolve(arg('--roles'),'server/src/game/talent/roles/definitions.js')));
  assert.equal(roleDefinitions.length,8);roleCount=roleDefinitions.length;
  for(const role of roleDefinitions){assert.equal(role.nodeId,`${role.id}.t5`);assert.ok(nodes.some(n=>n.id===role.nodeId));}
  for(const mission of missionDefinitions)for(const role of mission.roles)assert.ok(roleDefinitions.some(d=>d.id===role));
}
console.log(JSON.stringify({scope:'CPU catalog contract only; no merged CORE/ROLES gameplay',nodes:40,
  rawACooking:rawA.modifiers['craft.cook_window_pct'],normalizedCookingDelta:effects(craft)['craft.cook_window_pct'],normalizedCooking,normalizedCrafting,rawBShuttle:b.modifiers['sport.shuttle_window_pct'],shuttle,roleCount},null,2));
