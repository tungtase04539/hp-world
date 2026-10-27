import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HQ_ITEMS,HQ_THEMES,validHqLayout} from '../js/shared/club_headquarters.js';
import {clubInteriorPlace} from '../js/shared/interior.js';
test('HQ unlocks exactly one furnishing per level and rejects malformed/overlapping/door-blocking layouts',()=>{
 for(let level=1;level<=10;level++)for(const item of HQ_ITEMS){const layout={revision:0,theme:HQ_THEMES[0],items:[{item:item.id,x:6,z:4,rotation:0}]};assert.equal(validHqLayout(layout,level),item.level<=level);}
 const layout={revision:0,theme:HQ_THEMES[0],items:[{item:'bench',x:6,z:4,rotation:0}]};
 for(const items of [[{...layout.items[0],z:7}],[{...layout.items[0],x:2}],[{...layout.items[0],rotation:4}],[layout.items[0],layout.items[0]],Array(21).fill(layout.items[0])])assert.equal(validHqLayout({...layout,items},10),false);
 assert.equal(validHqLayout({...layout,theme:HQ_THEMES[1]},1),false);assert.equal(validHqLayout({...layout,extra:true},10),false);
 const place=clubInteriorPlace({id:'private-id',name:'Private HQ',headquarters:'real-front',level:10},{x:12,z:34,yaw:2});assert.equal(place.id,'club:private-id');assert.equal(place.x,12);assert.equal(place.z,34);
});
