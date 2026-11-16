await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {shuttleAt}=await import('../../js/shared/life.js');
test('the existing circle API now exposes the asymmetric feather-drag arc',()=>{
 const flight={at:1000,from:0,to:1};let apex=0,top=-Infinity;
 for(let t=0;t<=1600;t+=5){const p=shuttleAt(flight,flight.at+t,2);if(p.y>top){top=p.y;apex=t;}}
 assert.ok(apex<760,'feather drag apex must precede the old 800ms midpoint; got '+apex);
 assert.equal(shuttleAt(flight,2600,2).due,2600);assert.equal(shuttleAt(flight,2600,2).x,-2);
});
