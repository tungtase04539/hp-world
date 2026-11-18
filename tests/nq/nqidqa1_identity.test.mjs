await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createIdentity,parseKhoa}=await import('../../js/nq/role/identity.js');
const NOW=Date.parse('2026-11-18T12:00:00+07:00');

test('NQIDQA1 local identity accepts 1920–1923, with the same era and role boundaries as the server',()=>{
  const identity=createIdentity({storage:null,now:()=>NOW});
  assert.deepEqual(identity.set({role:'alumni',name:'Nguyễn Văn An',khoa:'1920–1923'}),{ok:true});
  assert.equal(identity.get().khoa,'1920–1923');
  assert.equal(parseKhoa('1919–1922',NOW,'alumni').code,'range');
  assert.equal(parseKhoa('1920–1925',NOW,'alumni').code,'length');
  assert.equal(parseKhoa('1956–1958',NOW,'alumni').code,'length');
  assert.equal(parseKhoa('2024–2027',NOW,'alumni').code,'future');
  assert.equal(parseKhoa('2023–2026',NOW,'student').code,'past');
});
