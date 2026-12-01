import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
// Read-only WIP contract probe, no listeners/DB or gameplay success simulation.
const [rolesRoot,groupRoot,out]=process.argv.slice(2);
if(!out)throw Error('Usage: dispatch-probe.mjs <ROLES root> <GROUP root> <output.json>');
const [{createRoleModule},{createGroupModule}]=await Promise.all([
  import(pathToFileURL(path.join(rolesRoot,'server/src/game/talent/roles/index.js'))),
  import(pathToFileURL(path.join(groupRoot,'server/src/game/talent/group/index.js')))]);
const role=createRoleModule(),group=createGroupModule(),q={testOnly:true},id='00000000-0000-4000-8000-000000000001';
const result={testOnly:true,scope:'WIP dispatch signatures only',checks:[]};
async function record(id,fn){try{await fn();result.checks.push({id,outcome:'returned'});}catch(e){result.checks.push({id,outcome:e.code??e.message});}}
await record('roles_object_create_missing_adapter',()=>role.create({q,accountId:id,roleId:'craft',config:{}}));
await record('roles_core_positional_create',()=>role.create(q,id,{roleId:'craft',config:{}},{}));
await record('group_direct_validate_action',()=>group.validate({actionId:'ready',payload:{}}));
await record('group_core_positional_validate_action',()=>group.validate(q,id,{kind:'group_action',actionId:'ready',payload:{}},{}));
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
