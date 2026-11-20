await import('../net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildTarget,summary}=await import('../../tools/qa/nqcampus/probe.mjs');
const {roofAudit,ceilingAudit}=await import('../../tools/qa/nqfinal/audit.mjs');
const {canonical,digest,nonFlag}=await import('../../tools/qa/integ2/census.mjs');
const b=await buildTarget();
test('INTEG2 preserves both shell increments and the live NQLINK1 passage',()=>{
 const t=b.k.tier,s=summary(b),base=[8844,8898,20220,23708],roof=[49,49,61,61],fence=[549,549,613,613],roof1=[-51,-51,-43,-43],stair=[120,120,372,372],windows=[2864-105+239-4,2864-105+239-4,7259-105+377-4,7259-105+377-4]; // NQWIN2, -105 D2 street bay walls that now stop at NQROOF1's parapet face, +239/+377 restored N124 ochre veranda wall, -4 old J1 room-23 door card
 assert.equal(s.triangles,base[t]+roof[t]+fence[t]+roof1[t]+stair[t]+windows[t]+[213,213,383,383][t]+[2370,2370,2212,2212][t]+[578,578,812,812][t]);assert.equal(s.triangles,[15666,15720,32157,35645][t]);assert.equal(s.calls,8);
 assert.ok(b.info.campus.features.some(f=>f.id.startsWith('NQLINK1_D7_J1_floor')));
 assert.ok(b.info.campus.features.filter(f=>f.kind==='boundary-wall').length>=6);
 assert.equal(ceilingAudit(b).failures,0);
 for(const r of roofAudit(b).rows){assert.ok(r.ridgeLength>1);assert.deepEqual(r.floating,[]);}
});
test('INTEG2 numeric census retains every ordered attribute and detects real mutations',()=>{
 const rows=nonFlag(b),hash=digest(canonical(rows)),tiny=structuredClone(rows);
 for(const r of tiny)for(let j=1;j<r.length;j++)r[j]+=Number.EPSILON*Math.max(1,Math.abs(r[j]));
 assert.equal(digest(canonical(tiny)),hash,'last-bit arithmetic noise is not geometry');
 for(const field of [1,4,7,10]){
  const changed=structuredClone(rows);changed[0][field]+=.0001;
  assert.notEqual(digest(canonical(changed)),hash,'position/normal/colour/UV stays protected: '+field);
 }
 const changed=structuredClone(rows);changed[0][0]+=':mutation';assert.notEqual(digest(canonical(changed)),hash);
 const reordered=structuredClone(rows);const other=reordered.findIndex(r=>JSON.stringify(r)!==JSON.stringify(reordered[0]));[reordered[0],reordered[other]]=[reordered[other],reordered[0]];assert.notEqual(digest(canonical(reordered)),hash,'vertex order stays protected');
 assert.notEqual(digest(canonical(rows.slice(1))),hash,'lost vertex changes census');
 assert.notEqual(digest(canonical([...rows,rows[0]])),hash,'duplicate vertex changes census');
});

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
