await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const api=()=>import('../../js/shared/school_year.js');
const R=Object.freeze({founded:1920,gradeSpan:3,firstGrade:10,yearStart:'09-05',gradFrom:'06-01',maxAgeYears:90,legacySpan:Object.freeze({before:1956,min:2,max:4})});
const NOW=Date.parse('2026-11-14T12:00:00+07:00'),at=s=>Date.parse(s+'+07:00');
test('NQNAME school years pin the complete November matrix and error order',async()=>{
  const {parseKhoa}=await api();
  const rows=[['2024–2027','student',{ok:true,khoa:'2024–2027',grade:12}],['2025–2028','student',{ok:true,khoa:'2025–2028',grade:11}],['2026–2029','student',{ok:true,khoa:'2026–2029',grade:10}],['2023–2026','student','past'],['2027–2030','student','not_started'],['2023–2026','alumni',{ok:true,khoa:'2023–2026'}],['2024–2027','alumni','future'],['1935–1938','alumni','too_old'],['1936–1939','alumni',{ok:true,khoa:'1936–1939'}],['1960–1962','alumni','length'],['','student','khoa_required'],[' ','alumni','khoa_required'],[null,'student','format'],['1990—1993','alumni','format'],['１９９０–１９９３','alumni','format'],['1990–1993x','alumni','format'],['1919–1922','alumni','range'],['1990–1994','alumni','length'],['1993–1990','alumni','length'],['1955–1957','alumni',{ok:true,khoa:'1955–1957'}],['1955–1959','alumni',{ok:true,khoa:'1955–1959'}],['1955–1960','alumni','length'],['1956–1958','alumni','length']];
  for(const [input,role,want]of rows)assert.deepEqual(parseKhoa(input,NOW,role,R),typeof want==='string'?{ok:false,code:want}:want,JSON.stringify([input,role]));
  assert.deepEqual(parseKhoa(' 1990 - 1993 ',NOW,'alumni',R),{ok:true,khoa:'1990–1993'});
  assert.deepEqual(parseKhoa('bad',NaN,'guest',R),{ok:true});assert.equal(parseKhoa('',NOW,'other',R).code,'role');
  assert.equal(parseKhoa('bad',NaN,'student',R).code,'format');assert.equal(parseKhoa('1919–1922',NaN,'student',R).code,'invalid_time');
});
test('NQNAME Vietnam boundaries are 5 September school start and 1 June graduation at midnight',async()=>{
  const {parseKhoa,schoolYearStart,lastGradYear,gradeOf}=await api();
  const before=at('2026-09-04T23:59:59.999'),after=before+1;
  assert.equal(schoolYearStart(before,R),2025);assert.equal(schoolYearStart(after,R),2026);
  assert.equal(parseKhoa('2026–2029',before,'student',R).code,'not_started');assert.equal(parseKhoa('2026–2029',after,'student',R).grade,10);
  assert.equal(parseKhoa('2023–2026',before,'student',R).grade,12);assert.equal(parseKhoa('2023–2026',after,'student',R).code,'past');
  const grad=at('2026-05-31T23:59:59.999');assert.equal(lastGradYear(grad,R),2025);assert.equal(lastGradYear(grad+1,R),2026);
  assert.equal(parseKhoa('2023–2026',grad,'alumni',R).code,'future');assert.ok(parseKhoa('2023–2026',grad+1,'alumni',R).ok);
  assert.equal(gradeOf('2024–2027',NOW,R),12);assert.ok(Number.isNaN(gradeOf('bad',NOW,R)));
});
test('NQNAME reusable four-grade rules, founding history and zero imports',async()=>{
  const {parseKhoa,gradeOf}=await api(),rules={...R,gradeSpan:4,firstGrade:6};
  for(const [start,grade]of [[2023,9],[2024,8],[2025,7],[2026,6]]) {
    assert.deepEqual(parseKhoa(start+'–'+(start+4),NOW,'student',rules),{ok:true,khoa:start+'–'+(start+4),grade});assert.equal(gradeOf(start+'–'+(start+4),NOW,rules),grade);
  }
  assert.equal(parseKhoa('2022–2026',NOW,'student',rules).code,'past');assert.equal(parseKhoa('2027–2031',NOW,'student',rules).code,'not_started');assert.equal(parseKhoa('2023–2026',NOW,'student',rules).code,'length');
  const history=JSON.parse(readFileSync(new URL('../../content/nq/history.json',import.meta.url),'utf8'));
  assert.equal(R.founded,Math.min(...history.milestones.map(r=>r.year)));
  assert.doesNotMatch(readFileSync(new URL('../../js/shared/school_year.js',import.meta.url),'utf8'),/^\s*import\b/m);
});
