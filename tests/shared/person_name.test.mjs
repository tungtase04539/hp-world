await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const cases = JSON.parse(readFileSync(new URL('./fixtures/name_cases.json',import.meta.url),'utf8'));
const names = () => import('../../js/shared/person_name.js');
const data = () => JSON.parse(readFileSync(new URL('../../content/nq/name_policy.json',import.meta.url),'utf8'));
const fold = s => s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/gu,'d');
async function setup() {
  const api = await names();
  const {checkBoardText} = await import('../../js/shared/board_text.js');
  const board = JSON.parse(readFileSync(new URL('../../content/nq/board_templates.json',import.meta.url),'utf8'));
  const moderate = s => checkBoardText(s,{freeSay:true,schoolNames:board.schoolNames});
  return {...api,policy:api.compileNamePolicy(data()),moderate};
}
test('NQNAME allowed names, all unaccented forms, NFC and Title Case pass the real moderator',async()=>{
  const api=await setup(); assert.ok(cases.allowed.length>=60);
  for(const input of cases.allowed)for(const variant of [input,fold(input),input.normalize('NFD')]) {
    const result=api.parseName(variant,api);
    assert.equal(result.ok,true,JSON.stringify({variant,result}));
    assert.equal(result.name,result.name.normalize('NFC'));
    assert.equal(result.given,result.name.split(' ').at(-1));
    assert.deepEqual(api.parseName(result.name,api),result);
  }
  assert.equal(api.parseName('  NGUYỄN  VĂN AN ',api).name,'Nguyễn Văn An');
  assert.equal(api.parseName("H'HEN NIÊ",api).name,"H'Hen Niê");
  assert.equal(api.parseName('Nguyễn Phương-linh',api).name,'Nguyễn Phương-Linh');
});
test('NQNAME blocks every policy and evasion class before character errors, with private reasons',async()=>{
  const api=await setup();
  for(const input of cases.blocked) {
    const result=api.parseName(input,api);
    assert.equal(result.code,'name_blocked',JSON.stringify({input,result}));
    assert.ok(['profanity','title','reserved','nonsense','moderator'].includes(result.reason),input);
  }
  for(const input of [null,17,{}])assert.equal(api.parseName(input,api).code,'name_required');
  for(const {input,code} of cases.format)assert.equal(api.parseName(input,api).code,code,input);
  assert.equal(api.parseName('A'.repeat(51)+' đ.m',api).code,'name_length');
});
test('NQNAME matching uses whole windows, folds accents safely and records evasion forms',async()=>{
  const api=await setup();
  for(const input of ['Hồ Thị Phúc','Nguyễn Đắc Lộc','Trần Thị Cúc','Nguyễn Du','Nguyen Du','Nguyễn Trung Tường','Nguyen Trung Tuong','Nguyễn Thị Di','Nguyễn Hiếu Trường'])assert.ok(api.parseName(input,api).ok,input);
  for(const [input,marked] of [['v.c.l','vcl'],['đ m','đm'],['Đmmm','đm'],['d1t','dit'],['d1t','dlt']]) {
    const form=api.nameMatchForms(input);assert.equal(form.evasion,true,input);assert.ok(form.tokens.some(t=>t.marked===marked),input);
  }
  assert.equal(api.nameMatchForms('Nguyen Van An').unaccented,true);
  assert.equal(api.nameMatchForms('Nguyễn Văn An').unaccented,false);
  assert.equal(api.givenName('Nguyễn Văn An'),'An');
  assert.ok(api.parseGiven('An',api).ok);assert.ok(api.parseGiven('Cô',api).ok);
  assert.equal(api.parseGiven('Mod',api).code,'name_blocked');
});
test('NQNAME policy is frozen, import-free, editable data with fail-closed schema and empty current leaders',async()=>{
  const api=await setup(),json=data();
  assert.doesNotMatch(readFileSync(new URL('../../js/shared/person_name.js',import.meta.url),'utf8'),/^\s*import\b/m);
  assert.ok(Object.isFrozen(api.policy));assert.ok(Object.isFrozen(api.VN_NAME_MARKS));assert.ok(Object.isFrozen(api.VN_SYLLABLE));
  assert.deepEqual(json.reserved.leaders_current_REVIEW.names,[]);
  const visit=node=>{if(typeof node==='string')assert.equal(node,node.normalize('NFC'));else if(Array.isArray(node)){assert.equal(new Set(node.map(v=>typeof v==='string'?v.toLowerCase():JSON.stringify(v))).size,node.length);node.forEach(visit);}else if(node&&typeof node==='object')Object.values(node).forEach(visit);};visit(json);
  for(const bad of [null,{}, {...json,schema:'other'},{...json,version:''},{...json,profanity:'x'},{...json,titles:[2]},{...json,reserved:{}},{...json,ambiguousFolded:['ĐỤ']}])assert.throws(()=>api.compileNamePolicy(bad),{name:'TypeError',message:'name_policy'});
  const snapshot=api.parseName('Nguyễn Văn Linh',api);assert.equal(snapshot.reservedLike,true);
  const cloned=structuredClone(json),compiled=api.compileNamePolicy(cloned);cloned.profanity.push('minh');assert.ok(api.parseName('Nguyễn Minh Anh',{...api,policy:compiled}).ok);
  assert.equal(api.parseName('Nguyễn Văn An',{...api,moderate:()=>({ok:true,text:'changed'})}).code,'name_blocked');
  assert.equal(api.parseName('Nguyễn Văn An',{...api,moderate:()=>{throw Error('filter');}}).code,'name_blocked');
});
test('NQNAME D1 audits every reserved seed and keeps honorific impersonation blocked',async()=>{
  const api=await setup(),json=data();
  for(const input of [...json.reserved.historical,...json.reserved.leaders_former_deceased]) {
    const allowed=json.reserved.commonRealNames.includes(input);
    for(const variant of [input,fold(input)]) {
      const result=api.parseName(variant,api);
      if(allowed){assert.equal(result.ok,true,input);assert.equal(result.reservedLike,true,input);}
      else assert.equal(result.code,'name_blocked',input);
    }
    assert.equal(api.parseName('Đồng chí '+input,api).code,'name_blocked',input);
  }
});
