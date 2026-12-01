import test from 'node:test';
import assert from 'node:assert/strict';
import {applyMaterialRepairs} from '../tools/gfx/build_materials.mjs';
test('a failed seamless repair revokes an already present material and restores VISUAL_CHECK_FAIL',()=>{
 const uid='xd2-f789/gfx_xd2_mkt_concrete_floor_stained',catalog={tokens:[],materials:[{uid}],textureAliases:{'mkt.floor.concrete':uid},exclusions:[]},provenance={rows:[{uid}]};
 const repairs={schema:'hp.gfx.material-repairs/1',rows:[],textureAliases:{},rejected:[{uid,pkg:'xd2-f789',id:'gfx_xd2_mkt_concrete_floor_stained',reasons:['owner_source_deltaE']}]};
 const result=applyMaterialRepairs(catalog,provenance,repairs);
 assert.equal(result.catalog.materials.length,0);assert.deepEqual(result.catalog.textureAliases,{});assert.equal(result.provenance.rows.length,0);
 assert.deepEqual(result.catalog.exclusions,[{pkg:'xd2-f789',file:'img/gfx_xd2_mkt_concrete_floor_stained.png',reason:'VISUAL_CHECK_FAIL',refused:true}]);
 assert.deepEqual(applyMaterialRepairs(result.catalog,result.provenance,repairs),result);
});
