// NQV3M M1: a name made only of valid name syllables that reads as a vulgar or anatomical
// phrase side by side ("Lê Hạ Bộ") is accepted but HELD for review on client and server,
// never refused; ordinary names, including ones with the same syllables apart, stay shown.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {parseName,parseGiven,compileNamePolicy}=await import('../../js/shared/person_name.js');
const {checkBoardText}=await import('../../js/shared/board_text.js');
const server=await import('../../server/src/api/nq_id_rules.js');
const read=path=>JSON.parse(fs.readFileSync(new URL(path,import.meta.url),'utf8'));
const json=read('../../content/nq/name_policy.json'),board=read('../../content/nq/board_templates.json');
const policy=compileNamePolicy(json);
const moderate=s=>checkBoardText(s,{freeSay:true,schoolNames:board.schoolNames});
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D');
const verdict=input=>{
  const r=parseName(input,{policy,moderate});
  if(!r.ok)return 'refused:'+r.code+':'+(r.reason??'');
  const local=r.review===true?'held':'shown';
  assert.equal(server.needsReview({name:r.name}),r.review===true,'client/server split on '+input);
  return local;
};
const title=s=>s.replace(/(^| )(\p{L})/gu,(_m,a,b)=>a+b.toUpperCase());
const PHRASES=['hạ bộ','hạ thể','hạ đẳng','hạ lưu','cường dương','tiểu nhân','sinh lý','thất tiết','thất đức','thất học',
  'trinh tiết','trinh nữ','thanh lâu','lầu xanh','sở khanh','lỗ hậu','ân ái','giao hợp','giao phối','nguyệt san',
  'hiếu sắc','hảo sắc','thi thể','di hài','đồng tính','ngụy quyền'];

test('NQV3M the reported name "Lê Hạ Bộ" is held, in every casing / spacing / mark variant',()=>{
  for(const input of ['Lê Hạ Bộ','lê hạ bộ','LÊ HẠ BỘ','  Lê   Hạ  Bộ ','Lê Hạ Bộ'.normalize('NFD'),'Le Ha Bo','le ha bo','Nguyễn Văn Hạ Bộ','Hạ Bộ An'])
    assert.equal(verdict(input),'held',input);
  // A single given name is one word; the phrase cannot form there, the syllable stays valid.
  for(const g of ['Hạ','Bộ'])assert.equal(parseGiven(g,{policy,moderate}).ok,true,g);
});

test('NQV3M every hold phrase is held (never refused) with and without marks, any casing',()=>{
  assert.deepEqual(json.holdPhrases,PHRASES,'policy list and this test move together');
  for(const p of PHRASES){
    const name='Lê '+title(p);
    for(const input of [name,name.toLowerCase(),name.toUpperCase(),fold(name),' '+name.replace(/ /g,'  ')+' ','Trần Văn '+title(p)])
      assert.equal(verdict(input),'held',input);
  }
});

test('NQV3M ordinary names stay shown at once, the same syllables apart or reversed included',()=>{
  const ordinary=['Trần Thu Hạ','Nguyễn Hạ Vy','Lê Văn Bộ','Phạm Minh Hạ','Hoàng Thị Thu Hạ','Đỗ Hạ Linh','Nguyễn Văn An',
    'Trần Thị Bích Ngọc','Lê Minh Đức','Phạm Thanh Hương','Vũ Đức Thắng','Ngô Thanh Lâm','Đặng Thị Lan','Bùi Quang Huy',
    'Hoàng Thanh Trinh','Trần Sinh Huy','Trần Văn Học','Lê Thị Hậu','Giang Thị Nữ','Dương Văn Cường'];
  assert.equal(ordinary.length,20);
  for(const input of ordinary)assert.equal(verdict(input),'shown',input);
});

test('NQV3M the policy refuses a malformed hold list (one-word entry) and keeps the syllables allowed',()=>{
  assert.throws(()=>compileNamePolicy({...json,holdPhrases:['bộ']}),TypeError);
  assert.ok(json.nameSyllables.includes('hạ')&&json.nameSyllables.includes('bộ'));
});
