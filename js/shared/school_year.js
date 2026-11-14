// NQ founded: content/nq/history.json, m1920_opening (15/10/1920).
// Pack rules are injected; all calendar boundaries use fixed Vietnam UTC+7.
const fail=code=>({ok:false,code});
const vnDate=nowMs=>new Date(nowMs+7*3600000);
function boundary(nowMs,monthDay) {
  const date=vnDate(nowMs),year=date.getUTCFullYear();
  const [month,day]=monthDay.split('-').map(Number);
  return year-((date.getUTCMonth()+1<month||(date.getUTCMonth()+1===month&&date.getUTCDate()<day))?1:0);
}
export function schoolYearStart(nowMs,r) {return boundary(nowMs,r.yearStart);}
export function lastGradYear(nowMs,r) {return boundary(nowMs,r.gradFrom);}
export function gradeOf(khoa,nowMs,r) {
  const match=typeof khoa==='string'&&/^(\d{4})[–-](\d{4})$/.exec(khoa);
  return match?r.firstGrade+schoolYearStart(nowMs,r)-Number(match[1]):NaN;
}
export function parseKhoa(input,nowMs,role,r) {
  if(!['student','alumni','guest'].includes(role))return fail('role');
  if(role==='guest')return {ok:true};
  if(input===undefined||input==='')return fail('khoa_required');
  if(typeof input!=='string')return fail('format');
  const text=input.trim();if(!text)return fail('khoa_required');
  const match=/^(\d{4})\s*[–-]\s*(\d{4})$/.exec(text);if(!match)return fail('format');
  const year=vnDate(nowMs).getUTCFullYear();
  if(!Number.isFinite(nowMs)||!Number.isFinite(year))return fail('invalid_time');
  const start=Number(match[1]),end=Number(match[2]),span=end-start;
  if(start<r.founded)return fail('range');
  const legacy=r.legacySpan&&start<r.legacySpan.before;
  if(legacy?(span<r.legacySpan.min||span>r.legacySpan.max):span!==r.gradeSpan)return fail('length');
  if(role==='student') {
    const current=schoolYearStart(nowMs,r);
    if(start>current)return fail('not_started');
    if(end<=current)return fail('past');
  } else {
    if(start<year-r.maxAgeYears)return fail('too_old');
    if(end>lastGradYear(nowMs,r))return fail('future');
  }
  const khoa=match[1]+'–'+match[2];
  return {ok:true,khoa,...(role==='student'?{grade:gradeOf(khoa,nowMs,r)}:{})};
}
