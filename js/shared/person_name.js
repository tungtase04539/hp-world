// Shared name-context rules. No chat state, DOM, clock or pack imports.
export const VN_NAME_MARKS = Object.freeze([0x0300,0x0301,0x0303,0x0309,0x0323,0x0302,0x0306,0x031b].map(code=>String.fromCodePoint(code)));
export const VN_SYLLABLE = Object.freeze(/^(?:ngh|ng|gh|gi|kh|ch|nh|ph|th|tr|qu|[bcdghklmnpqrstvx])?[aeiouy]{1,3}(?:ch|nh|ng|[cmnpt])?$/i);
const fold = s => s.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
const canonical = s => s.normalize('NFC').toLowerCase().replace(/[\u2019\u02bc]/gu,"'");
const fail = (code, reason) => ({ok:false,code,...(reason ? {reason} : {})});
// FB-NQID: loose identity of one word. Tone and vowel marks, case, punctuation and
// doubled letters never distinguish a protected name from its imitation.
const key = s => fold(canonical(String(s))).replace(/[^a-z]/g,'').replace(/(.)\1+/g,'$1');
const squash = keys => keys.join('').replace(/(.)\1+/g,'$1');
const compiled = new WeakMap();

function matchForms(input) {
  const text=canonical(String(input)).trim().replace(/\s+/gu,' '),unaccented=text===fold(text);
  let evasion=false;
  const parts=text.split(/[ '-]/u).flatMap(part=>{
    if(!part)return ['']; // malformed double separators break a single-letter run
    const split=part.split(/[._*]+/u);
    if(split.length>1 && split.every(p=>/^\p{L}$/u.test(p))) {evasion=true;return [split.join('')];}
    return split.filter(Boolean);
  });
  const leet={'0':['o'],'1':['i','l'],'3':['e'],'4':['a'],'5':['s'],'7':['t'],'@':['a'],'$':['s']};
  const product=(left,right)=>left.flatMap(a=>right.map(b=>a+b)).slice(0,256);
  const variants=parts.map(part=>{
    if(!part)return [];
    let rows=[''];
    for(const ch of part){if(leet[ch])evasion=true;rows=product(rows,leet[ch]??[ch]);}
    return rows;
  });
  const single=rows=>rows.length>0&&rows.every(s=>/^\p{L}$/u.test(s));
  const joined=[];
  for(let i=0;i<variants.length;i++) {
    let row=variants[i],end=i+1;
    if(single(row)) {
      while(end<variants.length&&single(variants[end])){row=product(row,variants[end]);end++;}
      if(end-i>=2){evasion=true;i=end-1;}
    }
    joined.push(row);
  }
  const groups=joined.filter(row=>row.length).map(row=>
    [...new Set(row.map(v=>v.replace(/(\p{L})\1{2,}/gu,(_m,c)=>{evasion=true;return c;})))].map(marked=>({marked,folded:fold(marked)}))
  );
  return {tokens:groups.flat(),groups,evasion,unaccented};
}

export function nameMatchForms(s) {
  const {tokens,evasion,unaccented}=matchForms(s);
  return {tokens,evasion,unaccented};
}

export function compileNamePolicy(json) {
  const bad=()=>{throw TypeError('name_policy');};
  const object=v=>v && typeof v==='object' && !Array.isArray(v) && Object.getPrototypeOf(v)===Object.prototype;
  const list=value=>{
    if(!Array.isArray(value)||value.some(s=>typeof s!=='string'||!s.trim()||s!==s.normalize('NFC'))||new Set(value.map(canonical)).size!==value.length)bad();
    return Object.freeze([...value]);
  };
  if(!object(json)||json.schema!=='nq-name-policy/1'||typeof json.version!=='string'||!json.version.trim()||typeof json.note!=='string')bad();
  const data={};
  for(const key of ['profanity','ambiguousFolded','titles','titlePrefix','honorifics','nonsense'])data[key]=list(json[key]);
  if(data.ambiguousFolded.some(s=>s!==fold(canonical(s))))bad();
  const r=json.reserved;
  if(!object(r)||!object(r.leaders_current_REVIEW)||r.leaders_current_REVIEW.status!=='owner_review_required')bad();
  // FB-NQID: `protected` is the provisional, conservative block list (schema-checked
  // when present). It never replaces the owner-reviewed current-leader list above.
  const p=json.protected,strict=[];let marks=[];
  if(p!==undefined) {
    if(!object(p)||p.status!=='provisional_conservative'||typeof p.note!=='string'||!object(p.people)||!Object.keys(p.people).length)bad();
    for(const names of Object.values(p.people))strict.push(...list(names));
    marks=list(p.marks);
    if(marks.some(s=>/\s/u.test(s)||key(s).length<4||VN_SYLLABLE.test(key(s))))bad();
  }
  // FB-NQID: ambiguous words with no bare-spelled real name (e.g. "lon"): the bare
  // spelling is refused, every accented real syllable ("Lớn", "Bưởi") still passes.
  const bare=list(json.profanityBare??[]).map(canonical);
  if(bare.some(s=>!data.ambiguousFolded.includes(s)))bad();
  const reserved=[...list(r.historical),...list(r.leaders_former_deceased),...list(r.leaders_current_REVIEW.names),...strict].map(canonical);
  if(new Set(reserved).size!==reserved.length)bad();
  const common=list(r.commonRealNames??[]).map(canonical);
  if(common.some(s=>!reserved.includes(s)))bad();
  const exceptions=list(json.moderatorSyllables??[]).map(canonical);
  if(exceptions.some(s=>!VN_SYLLABLE.test(fold(s))||/\s/u.test(s)))bad();
  const entries=key=>data[key].map(s=>canonical(s).split(/\s+/u));
  const matcher=Object.freeze({schema:json.schema,version:json.version});
  compiled.set(matcher,Object.freeze({
    profanity:Object.freeze(entries('profanity').map(Object.freeze)),titles:Object.freeze(entries('titles').map(Object.freeze)),
    titlePrefix:Object.freeze(entries('titlePrefix').map(Object.freeze)),nonsense:Object.freeze(entries('nonsense').map(Object.freeze)),
    honorifics:Object.freeze(entries('honorifics').sort((a,b)=>b.length-a.length).map(Object.freeze)),
    ambiguous:Object.freeze([...data.ambiguousFolded]),reserved:Object.freeze(reserved),common:Object.freeze(common),exceptions:Object.freeze(exceptions),
    people:Object.freeze(reserved.map(name=>{const keys=name.split(/[\s'-]+/u).map(key).filter(Boolean);return Object.freeze({keys:Object.freeze(keys),squash:squash(keys),common:common.includes(name)});})),
    honorificKeys:Object.freeze(entries('honorifics').sort((a,b)=>b.length-a.length).map(parts=>Object.freeze(parts.map(key)))),
    marks:Object.freeze([...new Set(marks.map(key))]),bare:Object.freeze(bare)
  }));
  return matcher;
}

function windowHit(groups,entry,at,form,data) {
  if(at+entry.length>groups.length)return false;
  const marked=entry.every((word,i)=>groups[at+i].some(t=>t.marked===word));
  if(marked)return true;
  const folded=entry.map(fold);
  if(form.evasion||!data.ambiguous.includes(folded.join(' ')))return folded.every((word,i)=>groups[at+i].some(t=>t.folded===word));
  // FB-NQID: an ambiguous multi-word entry (a rank or office whose unaccented form is
  // also a real name) still matches when every word is the entry's own spelling with
  // marks merely dropped: partly stripped anywhere, fully stripped when it leads the name.
  if(entry.length<2)return false;
  let kept=0;
  for(let i=0;i<entry.length;i++) {
    const exact=groups[at+i].some(t=>t.marked===entry[i]),bare=groups[at+i].some(t=>t.marked===folded[i]);
    if(!exact&&!bare)return false;
    if(exact&&entry[i]!==folded[i])kept++;
  }
  return kept>0||at===0;
}
// FB-NQID: protected people and marks, on loose keys. Returns 'block', 'like' or null.
function protectedHit(groups,data) {
  const G=groups.map(group=>[...new Set(group.map(t=>key(t.folded)))]);
  if(!G.length)return null;
  const first=G.map(keys=>keys[0]);
  for(const keys of G)for(const k of keys)if(data.marks.some(mark=>k===mark||(mark.length>=5&&k.includes(mark))))return 'block';
  for(let i=0;i<first.length;i++)for(let j=i+1,run=first[i];j<first.length;j++){run+=first[j];if(data.marks.includes(run))return 'block';}
  const at=(keys,from)=>from+keys.length<=G.length&&keys.every((k,i)=>G[from+i].includes(k));
  const full=from=>{
    const hits=data.people.filter(person=>person.keys.length===G.length-from&&at(person.keys,from));
    return hits.find(person=>!person.common)??hits[0];
  };
  let from=0,person=full(0);
  while(!person) {
    const honorific=data.honorificKeys.find(keys=>keys.length<G.length-from&&at(keys,from));
    if(!honorific)break;from+=honorific.length;person=full(from);
  }
  if(person)return from>0||!person.common?'block':'like';
  const rest=G.slice(from),restFirst=first.slice(from);
  const permuted=(keys,used=new Set(),i=0)=>i===keys.length||rest.some((slot,n)=>!used.has(n)&&slot.includes(keys[i])&&permuted(keys,new Set(used).add(n),i+1));
  for(const candidate of data.people) {
    if(candidate.common)continue;
    const n=candidate.keys.length;
    if(n===rest.length&&permuted(candidate.keys))return 'block';
    if(n>=3)for(let i=0;i+n<=rest.length;i++)if(at(candidate.keys,from+i))return 'block';
    for(let i=0;i<restFirst.length;i++)for(let j=i,run='';j<restFirst.length&&run.length<candidate.squash.length+2;j++) {
      run+=restFirst[j];
      if(run.replace(/(.)\1+/g,'$1')!==candidate.squash)continue;
      if(n>=3||j===i||(i===0&&j===restFirst.length-1))return 'block';
    }
  }
  return null;
}
function scan(text,policy,prefix) {
  if(!policy)return {};
  const data=compiled.get(policy);if(!data)throw TypeError('name_policy');
  const form=matchForms(text),groups=form.groups;
  if(groups.some(group=>group.some(t=>data.bare.includes(t.marked))))return {reason:'profanity'};
  for(const [key,reason]of [['profanity','profanity'],['titles','title'],...(prefix?[['titlePrefix','title']]:[])]) {
    for(const entry of data[key])for(let at=0;at<groups.length;at++) {
      if(key==='titlePrefix'&&at!==0)break;
      // D2: reviewed real syllables only, with no evasion. All other policy
      // words and multi-word windows retain the shared whole-window rule.
      if(key==='profanity'&&!form.evasion&&entry.length===1&&data.exceptions.includes(entry[0])&&groups[at].some(t=>data.exceptions.includes(t.marked)))continue;
      if(windowHit(groups,entry,at,form,data))return {reason};
    }
  }
  const hit=protectedHit(groups,data);
  if(hit==='block')return {reason:'reserved'};
  const reservedLike=hit==='like';
  const raw=canonical(text).split(/[\s'-]+/u);
  if(raw.some(word=>/(\p{L})\1{2,}/u.test(word)||/^(.{1,3})\1{2,}$/u.test(word))||(raw.length>1&&raw.every(word=>word===raw[0])))return {reason:'nonsense'};
  for(const entry of data.nonsense)for(let at=0;at<groups.length;at++)if(windowHit(groups,entry,at,form,data))return {reason:'nonsense'};
  return {reservedLike};
}

function validChars(text) {
  const part=/[a-zA-ZđĐ][\u0300\u0301\u0303\u0309\u0323\u0302\u0306\u031b]{0,2}/u.source;
  const word='(?:'+part+')+(?:[-\'](?:'+part+')+)*';
  return new RegExp('^'+word+'(?: '+word+')*$','u').test(text.normalize('NFD')) && text.split(' ').every(s=>(s.match(/'/g)??[]).length<=1);
}
const titleCase=text=>text.toLowerCase().replace(/(^|[ '-])([a-zđ\u00c0-\u024f\u1e00-\u1eff])/gu,(_m,sep,c)=>sep+c.toUpperCase());
function parse(input,{min=2,max=50,minWords=2,maxWords=6,policy,moderate}={},prefix=true) {
  if(typeof input!=='string'||!input.trim())return fail('name_required');
  const text=input.normalize('NFC').replace(/[\u2019\u02bc]/gu,"'").trim().replace(/\s+/gu,' ');
  if([...text].length<min||[...text].length>max)return fail('name_length');
  const result=scan(text,policy,prefix);if(result.reason)return fail('name_blocked',result.reason);
  if(!validChars(text))return fail('name_chars');
  const words=text.split(' ');if(words.length<minWords||words.length>maxWords)return fail('name_words');
  const name=titleCase(text);
  if(moderate) {
    let verdict;try{verdict=moderate(name);}catch{return fail('name_blocked','moderator');}
    if(verdict?.ok!==true||verdict.text!==name) {
      const allSyllables=name.split(/[ '-]/u).every(w=>VN_SYLLABLE.test(fold(canonical(w))));
      const brand=verdict?.ok===false&&verdict.reasons?.length===1&&verdict.reasons[0]==='brand'&&allSyllables;
      let syllables=false;
      const data=compiled.get(policy);
      if(data&&verdict?.ok===false&&!matchForms(text).evasion&&verdict.reasons?.length&&verdict.reasons.every(r=>['profanity','sexual'].includes(r))) {
        try {
          const reviewed=word=>data.exceptions.some(s=>s===canonical(word)||fold(s)===canonical(word));
          const rejected=name.split(' ').filter(reviewed),rest=name.split(' ').filter(word=>!reviewed(word)).join(' ');
          const clean=rest?moderate(rest):{ok:true,text:rest};
          syllables=rejected.length>0&&clean?.ok===true&&clean.text===rest;
        } catch {syllables=false;}
      }
      if(!brand&&!syllables)return fail('name_blocked','moderator');
    }
  }
  return {ok:true,name,given:givenName(name),...(result.reservedLike?{reservedLike:true}:{})};
}
export function parseName(input,options) {return parse(input,options);}
export function parseGiven(input,{policy,moderate}={}) {return parse(input,{min:1,max:48,minWords:1,maxWords:1,policy,moderate},false);}
export function givenName(name) {return typeof name==='string'?name.trim().split(/\s+/u).at(-1):'';}
for(const fn of [compileNamePolicy,nameMatchForms,parseName,parseGiven,givenName])Object.freeze(fn);
