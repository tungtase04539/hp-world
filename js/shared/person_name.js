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
// FB-NQID round 2: i/y spellings of one title ("quản lí") and drawn look-alikes of a
// Latin role word ("adrnin", "admln") compare equal.
const keyY = s => key(s).replace(/y/g,'i');
const confuse = s => key(s).replace(/rn/g,'m').replace(/l/g,'i').replace(/(.)\1+/g,'$1');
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
  const p=json.protected,strict=[];let marks=[],soft=[];
  if(p!==undefined) {
    if(!object(p)||p.status!=='provisional_conservative'||typeof p.note!=='string'||!object(p.people)||!Object.keys(p.people).length)bad();
    for(const names of Object.values(p.people))strict.push(...list(names));
    marks=list(p.marks);
    // Round 2: provisional people whose name is also a very common real name: as D1
    // (allow + review), and with hold-by-default never shown before an admin allows it.
    soft=list(p.commonProvisional??[]).map(canonical);
    if(soft.some(s=>!strict.map(canonical).includes(s)))bad();
    if(marks.some(s=>/\s/u.test(s)||key(s).length<4||VN_SYLLABLE.test(key(s))))bad();
  }
  // FB-NQID: ambiguous words with no bare-spelled real name (e.g. "lon"): the bare
  // spelling is refused, every accented real syllable ("Lớn", "Bưởi") still passes.
  const bare=list(json.profanityBare??[]).map(canonical);
  if(bare.some(s=>!data.ambiguousFolded.includes(s)))bad();
  const reserved=[...list(r.historical),...list(r.leaders_former_deceased),...list(r.leaders_current_REVIEW.names),...strict].map(canonical);
  if(new Set(reserved).size!==reserved.length)bad();
  const common=list(r.commonRealNames??[]).map(canonical);
  if(common.some(s=>!reserved.includes(s))||soft.some(s=>common.includes(s)))bad();
  common.push(...soft);
  const exceptions=list(json.moderatorSyllables??[]).map(canonical);
  if(exceptions.some(s=>!VN_SYLLABLE.test(fold(s))||/\s/u.test(s)))bad();
  // FB-NQID round 2: the allow-list of ordinary Vietnamese name syllables (exact marks).
  // A name made only of these is shown at once; any other accepted name waits for an
  // admin (result.review). Absent list (14/11 schema) = no hold-by-default.
  const syllables=list(json.nameSyllables??[]).map(canonical);
  const singles=new Set(['profanity','titles','titlePrefix','honorifics','nonsense'].flatMap(k=>data[k]).map(canonical).filter(s=>!/\s/u.test(s)));
  if(syllables.some(s=>/[\s'-]/u.test(s)||!VN_SYLLABLE.test(fold(s))||singles.has(s)||bare.includes(s)||exceptions.includes(s)))bad();
  const family=list(json.familyNames??[]).map(canonical);
  if(family.some(s=>!syllables.includes(s)))bad();
  const stems=list(json.obsceneStems??[]).map(key);
  if(stems.some(s=>s.length<4||VN_SYLLABLE.test(s)))bad();
  const numbers=list(json.numberSyllables??[]).map(canonical);
  if(numbers.some(s=>!syllables.includes(s)))bad();
  // NQV3M: phrases of valid name syllables that read as vulgar/anatomical side by side
  // ("hạ bộ"). Held for review, never refused; the syllables alone stay valid.
  const hold=list(json.holdPhrases??[]).map(s=>canonical(s).split(/\s+/u));
  if(hold.some(words=>words.length<2))bad();
  const strictTone=list(p?.toneStrict??[]).map(canonical);
  if(strictTone.some(s=>!reserved.includes(s)))bad();
  // Round 3: protected two-word names matched by their own spelling only (see protectedHit).
  const spelledOnly=list(p?.spelledOnly??[]).map(canonical);
  if(spelledOnly.some(s=>!reserved.includes(s)||s.split(/\s+/u).length!==2||strictTone.includes(s)))bad();
  const entries=key=>data[key].map(s=>canonical(s).split(/\s+/u));
  const roleWords=[...new Set(data.titles.map(canonical).filter(s=>!/\s/u.test(s)&&key(s).length>=3&&!VN_SYLLABLE.test(key(s))).map(confuse))];
  const matcher=Object.freeze({schema:json.schema,version:json.version});
  compiled.set(matcher,Object.freeze({
    profanity:Object.freeze(entries('profanity').map(Object.freeze)),titles:Object.freeze(entries('titles').map(Object.freeze)),
    titlePrefix:Object.freeze(entries('titlePrefix').map(Object.freeze)),nonsense:Object.freeze(entries('nonsense').map(Object.freeze)),
    honorifics:Object.freeze(entries('honorifics').sort((a,b)=>b.length-a.length).map(Object.freeze)),
    ambiguous:Object.freeze([...data.ambiguousFolded]),reserved:Object.freeze(reserved),common:Object.freeze(common),exceptions:Object.freeze(exceptions),
    people:Object.freeze(reserved.map(name=>{const keys=name.split(/[\s'-]+/u).map(key).filter(Boolean);return Object.freeze({keys:Object.freeze(keys),squash:squash(keys),common:common.includes(name),
      words:Object.freeze(name.split(/\s+/u).sort()),ordered:Object.freeze(name.split(/\s+/u)),stripped:Object.freeze(name.split(/\s+/u).filter(word=>word!==fold(word)).map(fold)),strict:strictTone.includes(name),spelledOnly:spelledOnly.includes(name)});})),
    plain:syllables.length?new Set(syllables):null,plainKeys:new Set(syllables.map(key)),familyKeys:new Set(family.map(key)),
    numbers:new Set(numbers),stems:Object.freeze(stems),roleWords:Object.freeze(roleWords),
    honorificKeys:Object.freeze(entries('honorifics').sort((a,b)=>b.length-a.length).map(parts=>Object.freeze(parts.map(key)))),
    marks:Object.freeze([...new Set(marks.map(key))]),bare:Object.freeze(bare),
    hold:Object.freeze(hold.map(Object.freeze))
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
// `words` is the typed name word by word when every word is an allow-listed syllable
// (else null). Round 2: such a name that only collides with a protected person after
// tone marks are dropped (other marks typed: "Lê Minh Hùng", "Tô Lam") is a different
// real name: it is held for review, never refused, unless the person is toneStrict
// or a word is merely the person's own spelling with its marks left off ("Tô Lam").
// Round 3: every typed word is one of the person's own words, marks intact or merely left off.
const spelled=(person,typed)=>{
  const left=[...person.ordered];
  return typed.every(word=>{const at=left.findIndex(mine=>mine===word||fold(mine)===word);if(at<0)return false;left.splice(at,1);return true;});
};
function protectedHit(groups,data,words) {
  const G=groups.map(group=>[...new Set(group.map(t=>key(t.folded)))]);
  if(!G.length)return null;
  const first=G.map(keys=>keys[0]);
  for(const keys of G)for(const k of keys)if(data.marks.some(mark=>k===mark||(mark.length>=5&&k.includes(mark))))return 'block';
  for(let i=0;i<first.length;i++)for(let j=i+1,run=first[i];j<first.length;j++){run+=first[j];if(data.marks.includes(run))return 'block';}
  const at=(keys,from)=>from+keys.length<=G.length&&keys.every((k,i)=>G[from+i].includes(k));
  let like=false;
  const refuse=(person,start,n)=>{
    const typed=words?.slice(start,start+n);
    if(typed&&person.spelledOnly&&!spelled(person,typed)){like=true;return false;}
    if(typed&&!person.strict&&n===person.words.length&&typed.toSorted().join(' ')!==person.words.join(' ')&&!typed.some(word=>!person.words.includes(word)&&person.stripped.includes(word))){like=true;return false;}
    return true;
  };
  const full=from=>{
    const hits=data.people.filter(person=>person.keys.length===G.length-from&&at(person.keys,from));
    return hits.find(person=>!person.common)??hits[0];
  };
  let from=0,person=full(0);
  while(!person) {
    const honorific=data.honorificKeys.find(keys=>keys.length<G.length-from&&at(keys,from));
    if(!honorific)break;from+=honorific.length;person=full(from);
  }
  if(person) {
    if(person.common&&from===0)return 'like';
    if(from>0||refuse(person,0,G.length))return 'block';
    return 'like';
  }
  const rest=G.slice(from),restFirst=first.slice(from);
  const permutedIn=(slots,keys,used=new Set(),i=0)=>i===keys.length||slots.some((slot,n)=>!used.has(n)&&slot.includes(keys[i])&&permutedIn(slots,keys,new Set(used).add(n),i+1));
  for(const candidate of data.people) {
    if(candidate.common)continue;
    const n=candidate.keys.length;
    if(n===rest.length&&permutedIn(rest,candidate.keys)&&(from>0||refuse(candidate,0,n)))return 'block';
    if(n>=3)for(let i=0;i+n<=rest.length;i++)if(at(candidate.keys,from+i)&&(from>0||refuse(candidate,i,n)))return 'block';
    for(let i=0;i<restFirst.length;i++)for(let j=i,run='';j<restFirst.length&&run.length<candidate.squash.length+2;j++) {
      run+=restFirst[j];
      if(run.replace(/(.)\1+/g,'$1')!==candidate.squash)continue;
      if((n>=3||j===i||(i===0&&j===restFirst.length-1))&&(from>0||refuse(candidate,i,j-i+1)))return 'block';
    }
  }
  // Round 2: a protected name (the D1 names and two-word names included) sitting as a
  // run, in any order, inside a longer name. Next to a word that is no name syllable
  // ("Tbt …", "… Vua", "… Fc") it is refused; among ordinary name syllables a full
  // family+given identity ("Tô Lâm An", "Lê Lợi Anh") is held for review.
  // The whole name is searched: a leading word that merely sounds like an honorific
  // ("Tưởng", "Bá") hides nothing.
  const ordinary=slot=>slot.some(k=>data.plainKeys.has(k));
  for(const candidate of data.people) {
    const n=candidate.keys.length;
    if(n<2||n>G.length)continue;
    for(let i=0;i+n<=G.length;i++) {
      if(!permutedIn(G.slice(i,i+n),candidate.keys))continue;
      if(G.some((slot,at)=>(at<i||at>=i+n)&&!ordinary(slot)))return 'block';
      if(n>=3&&!candidate.common&&at(candidate.keys,i)&&refuse(candidate,i,n))return 'block';
      // Round 3. `own`: the typed words are the person's own words, in any order, marks intact
      // or merely left off (always true for a name outside the allow-list: that one waits anyway).
      // A person whose loose key is also an everyday family+middle pair (spelledOnly: "Trấn Thành"
      // against every "Trần Thanh …", "Phạm Tuân" against every "Phạm Tuấn …") holds only
      // the person's own spelling.
      const own=!words||spelled(candidate,words.slice(i,i+n));
      if(n>=3||(data.familyKeys.has(candidate.keys[0])&&(own||!candidate.spelledOnly)))like=true;
      // A two-word protected name (a stage name, a king) is an ordinary given name only inside
      // a name that opens with a family name ("Nguyễn Sơn Tùng", "Lê Sơn Tùng Lâm"). Leading
      // the name, or behind a word that is no family name ("Sơn Tùng Anh", "Em Mỹ Tâm",
      // "Hùng Vương Anh"), it is held.
      else if(own&&(i===0||!G[0].some(k=>data.familyKeys.has(k))))like=true;
    }
  }
  return like?'like':null;
}
// Round 2, names made only of allow-listed syllables: nothing here is an imitation by
// spelling, so a rank or office is refused only when it leads the name in its own
// spelling; elsewhere, or one tone away with part of it intact, it waits for review.
function scanPlain(words,data,prefix) {
  // Three or more number words can spell a phone number or an age.
  let review=words.filter(word=>data.numbers.has(word)).length>=3;
  for(const list of [data.profanity,data.titles,...(prefix?[data.titlePrefix]:[])])for(const entry of list)for(let at=0;at+entry.length<=words.length;at++) {
    const window=words.slice(at,at+entry.length);
    if(entry.every((word,i)=>window[i]===word)){if(at===0)return {reason:list===data.profanity?'profanity':'title'};review=true;continue;}
    if(entry.length<2||!entry.every((word,i)=>keyY(window[i])===keyY(word)))continue;
    if(entry.some((word,i)=>window[i]===word&&word!==fold(word)))review=true;
  }
  return {review};
}
// Round 2, every other name: Latin obscenity by stem, role words by look-alike, and
// multi-word ranks/offices/insults one wrong mark away, in every position.
function scanLoose(text,groups,data) {
  for(const word of canonical(text).split(' ')) {
    const k=key(word);
    if(!k||data.plainKeys.has(k))continue;
    if(data.stems.some(stem=>stem.length>=5?k.includes(stem):k.startsWith(stem)))return 'profanity';
    const c=confuse(word);
    if(data.roleWords.some(role=>c===role||(role.length>=5&&c.includes(role))))return 'title';
  }
  for(const [list,reason]of [[data.profanity,'profanity'],[data.titles,'title'],[data.titlePrefix,'title']])for(const entry of list) {
    if(entry.length<2)continue;
    for(let at=0;at+entry.length<=groups.length;at++) {
      if(!entry.every((word,i)=>groups[at+i].some(t=>keyY(t.folded)===keyY(word))))continue;
      if(entry.every((word,i)=>groups[at+i].some(t=>t.marked===word)))return reason;
      if(entry.some((word,i)=>groups[at+i].some(t=>t.marked!==t.folded&&t.marked!==word&&!data.plain.has(t.marked))))return reason;
    }
  }
  return null;
}
function scan(text,policy,prefix) {
  if(!policy)return {};
  const data=compiled.get(policy);if(!data)throw TypeError('name_policy');
  const form=matchForms(text),groups=form.groups;
  const typed=canonical(text).split(' ');
  const words=data.plain&&typed.length===groups.length&&typed.every(word=>data.plain.has(word))?typed:null;
  let review=!!data.plain&&!words;
  if(words) {
    const plain=scanPlain(words,data,prefix);
    if(plain.reason)return plain;
    review=plain.review;
  } else {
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
    if(data.plain){const reason=scanLoose(text,groups,data);if(reason)return {reason};}
  }
  // NQV3M: a hold phrase in its own spelling, or typed without marks, in that order.
  if(data.hold.some(entry=>{for(let at=0;at+entry.length<=groups.length;at++)if(entry.every((word,i)=>groups[at+i].some(t=>t.marked===word||(t.marked===t.folded&&t.folded===fold(word)))))return true;return false;}))review=true;
  const hit=protectedHit(groups,data,words);
  if(hit==='block')return {reason:'reserved'};
  const reservedLike=hit==='like';
  const raw=canonical(text).split(/[\s'-]+/u);
  if(raw.some(word=>/(\p{L})\1{2,}/u.test(word)||/^(.{1,3})\1{2,}$/u.test(word))||(raw.length>1&&raw.every(word=>word===raw[0])))return {reason:'nonsense'};
  for(const entry of data.nonsense)for(let at=0;at<groups.length;at++)if(windowHit(groups,entry,at,form,data))return {reason:'nonsense'};
  return {reservedLike,review:review||reservedLike};
}

function validChars(text) {
  // Round 2: Vietnamese marks sit on vowels only ("Ǹ", "Ñ", "Ẁ" are not letters of a name).
  const part=/(?:[aeiouyAEIOUY][\u0300\u0301\u0303\u0309\u0323\u0302\u0306\u031b]{0,2}|[a-zA-ZđĐ])/u.source;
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
  // Round 2: initials alone are not a name ("A B", "L"); the one-letter names Y and Ý are.
  if(!words.some(word=>[...word].length>=2)&&!(words.length===1&&compiled.get(policy)?.plain?.has(canonical(words[0]))))return fail('name_length');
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
  return {ok:true,name,given:givenName(name),...(result.reservedLike?{reservedLike:true}:{}),...(result.review?{review:true}:{})};
}
export function parseName(input,options) {return parse(input,options);}
export function parseGiven(input,{policy,moderate}={}) {return parse(input,{min:1,max:48,minWords:1,maxWords:1,policy,moderate},false);}
export function givenName(name) {return typeof name==='string'?name.trim().split(/\s+/u).at(-1):'';}
for(const fn of [compileNamePolicy,nameMatchForms,parseName,parseGiven,givenName])Object.freeze(fn);
